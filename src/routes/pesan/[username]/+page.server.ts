import { loadConversationUsers } from '$lib/server/conversation-users';
import db from '$lib/server/db';
import { tableAuthSession, tableAuthUser, tablePesan } from '$lib/server/db/schema';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import path from 'node:path';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dataRoot } from '$lib/server/data-dirs';
import { emitMessageEvent } from '$lib/server/message-events';
import { sendMessagePush } from '$lib/server/push';

export async function load({ locals, params, depends }) {
	depends('app:pesan');
	if (!locals.user) return { users: [], messages: [] };
	const users = await loadConversationUsers(locals.user.id);
	const selectedUser = users.find(
		(user) =>
			user.username
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-|-$/g, '') === params.username
	);
	const [messagesDesc, activeSessions] = await Promise.all([
		db
			.select()
			.from(tablePesan)
			.where(
				or(eq(tablePesan.pengirimId, locals.user.id), eq(tablePesan.penerimaId, locals.user.id))
			)
			.orderBy(desc(tablePesan.createdAt))
			.limit(100),
		db
			.select({ userId: tableAuthSession.userId })
			.from(tableAuthSession)
			.where(
				and(
					sql`${tableAuthSession.expiresAt} > ${new Date().toISOString()}`,
					sql`${tableAuthSession.updatedAt} > ${new Date(Date.now() - 45000).toISOString()}`
				)
			)
	]);
	if (selectedUser) {
		await db
			.update(tablePesan)
			.set({ dibaca: true })
			.where(
				and(
					eq(tablePesan.pengirimId, selectedUser.id),
					eq(tablePesan.penerimaId, locals.user.id),
					eq(tablePesan.dibaca, false)
				)
			);
	}
	const messages = messagesDesc.reverse();
	return {
		users: users.map((u) => ({
			...u,
			online: activeSessions.some((s) => s.userId === u.id),
			fotoUrl: u.fotoProfil ? `/api/foto-profil/${u.fotoProfil.split('/').at(-1)}` : null
		})),
		messages,
		currentUserId: locals.user.id,
		isAdmin: locals.user.type === 'admin',
		selectedUserId: selectedUser?.id ?? null
	};
}

export const actions = {
	edit: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Sesi Anda berakhir.' });
		const data = await request.formData();
		const id = Number(data.get('messageId'));
		const isi = String(data.get('isi') ?? '')
			.replace(/\r\n/g, '\n')
			.trim();
		if (!id || !isi) return fail(400, { error: 'Pesan tidak boleh kosong.' });
		await db
			.update(tablePesan)
			.set({ isi, updatedAt: new Date().toISOString() })
			.where(and(eq(tablePesan.id, id), eq(tablePesan.pengirimId, locals.user.id)));
		return { success: true };
	},
	hapus: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Sesi Anda berakhir.' });
		const id = Number((await request.formData()).get('messageId'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Pesan tidak valid.' });

		const messages = await db
			.select({ mediaPath: tablePesan.mediaPath })
			.from(tablePesan)
			.where(and(eq(tablePesan.id, id), eq(tablePesan.pengirimId, locals.user.id)))
			.limit(1);
		if (!messages.length) return fail(404, { error: 'Pesan tidak ditemukan.' });

		// Balasan menyimpan foreign key ke pesan ini. Lepaskan referensi tersebut
		// agar pesan asal dapat dihapus tanpa menghapus pesan balasannya.
		await db.update(tablePesan).set({ replyToId: null }).where(eq(tablePesan.replyToId, id));

		await db
			.delete(tablePesan)
			.where(and(eq(tablePesan.id, id), eq(tablePesan.pengirimId, locals.user.id)));

		const mediaPath = messages[0].mediaPath;
		if (mediaPath) {
			const chatRoot = path.resolve(dataRoot(), 'chat');
			const mediaFile = path.resolve(chatRoot, mediaPath);
			const relativePath = path.relative(chatRoot, mediaFile);
			if (relativePath && !relativePath.startsWith('..') && !path.isAbsolute(relativePath)) {
				await rm(mediaFile, { force: true }).catch((error) => {
					// Pesan sudah terhapus; kegagalan filesystem tidak menggagalkan respons chat.
					console.error('[pesan] gagal menghapus lampiran:', error);
				});
			}
		}
		return { success: true };
	},
	kirim: async ({ request, locals, params }) => {
		if (!locals.user)
			return fail(401, { error: 'Sesi Anda berakhir. Masuk kembali untuk mengirim pesan.' });
		const data = await request.formData();
		const isi = String(data.get('isi') ?? '')
			.replace(/\r\n/g, '\n')
			.trim();
		const penerima = String(data.get('penerimaId') ?? '');
		const replyToId = Number(data.get('replyToId') ?? 0) || null;
		if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.username))
			return fail(400, { error: 'Nama percakapan tidak valid.' });
		const media = data.get('media');
		const file = media instanceof File && media.size > 0 ? media : null;
		if (!isi && !file) return fail(400, { error: 'Isi pesan atau media wajib diisi.' });
		if (file && file.size > 10 * 1024 * 1024)
			return fail(400, { error: 'Ukuran media maksimal 10 MB.' });
		if (
			file &&
			![
				'image/jpeg',
				'image/png',
				'image/gif',
				'image/webp',
				'video/mp4',
				'audio/mpeg',
				'application/pdf'
			].includes(file.type)
		)
			return fail(400, { error: 'Jenis media tidak didukung.' });
		if (penerima === 'all' && locals.user.type !== 'admin')
			return fail(403, { error: 'Hanya admin yang dapat mengirim broadcast.' });
		if (penerima === 'all') {
			const users = await db.select({ id: tableAuthUser.id }).from(tableAuthUser);
			await db
				.insert(tablePesan)
				.values(
					users
						.filter((u) => u.id !== locals.user!.id)
						.map((u) => ({ pengirimId: locals.user!.id, penerimaId: u.id, isi, replyToId }))
				);
		} else {
			const penerimaId = Number(penerima);
			if (!penerimaId) return fail(400, { error: 'Pilih penerima pesan.' });
			if (penerimaId === locals.user.id)
				return fail(400, { error: 'Pilih pengguna lain sebagai penerima.' });
			const recipient = await db
				.select({ id: tableAuthUser.id })
				.from(tableAuthUser)
				.where(eq(tableAuthUser.id, penerimaId))
				.limit(1);
			if (!recipient.length) return fail(400, { error: 'Penerima tidak ditemukan.' });
			let mediaPath: string | null = null;
			if (file) {
				const folder = path.join(dataRoot(), 'chat', params.username);
				await mkdir(folder, { recursive: true });
				const extension =
					path
						.extname(file.name)
						.toLowerCase()
						.replace(/[^a-z0-9.]/g, '') || '.bin';
				const filename = `${randomUUID()}${extension}`;
				await writeFile(path.join(folder, filename), Buffer.from(await file.arrayBuffer()));
				mediaPath = `${params.username}/${filename}`;
			}
			if (replyToId) {
				const reply = await db
					.select({ id: tablePesan.id })
					.from(tablePesan)
					.where(
						and(
							eq(tablePesan.id, replyToId),
							or(
								eq(tablePesan.pengirimId, locals.user.id),
								eq(tablePesan.penerimaId, locals.user.id)
							)
						)
					)
					.limit(1);
				if (!reply.length) return fail(400, { error: 'Pesan yang dibalas tidak valid.' });
			}
			const inserted = await db
				.insert(tablePesan)
				.values({
					pengirimId: locals.user.id,
					penerimaId,
					isi,
					replyToId,
					mediaPath,
					mediaMime: file?.type ?? null,
					mediaName: file?.name ?? null
				})
				.returning({ id: tablePesan.id });
			if (inserted[0]) {
				emitMessageEvent(penerimaId, inserted[0].id);
				void sendMessagePush(penerimaId, {
					messageId: inserted[0].id,
					body: isi || 'Media baru',
					senderName: locals.user.username,
					senderId: locals.user.id,
					url: '/'
				});
			}
		}
		return { success: true };
	}
};
