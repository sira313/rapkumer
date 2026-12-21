import { loadConversationUsers } from '$lib/server/conversation-users';
import db from '$lib/server/db';
import { tableAuthSession, tableAuthUser, tablePesan } from '$lib/server/db/schema';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';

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
		const result = await db
			.update(tablePesan)
			.set({ isi, updatedAt: new Date().toISOString() })
			.where(and(eq(tablePesan.id, id), eq(tablePesan.pengirimId, locals.user.id)));
		return { success: true };
	},
	hapus: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'Sesi Anda berakhir.' });
		const id = Number((await request.formData()).get('messageId'));
		const result = await db
			.delete(tablePesan)
			.where(and(eq(tablePesan.id, id), eq(tablePesan.pengirimId, locals.user.id)));
		return { success: true };
	},
	kirim: async ({ request, locals }) => {
		if (!locals.user)
			return fail(401, { error: 'Sesi Anda berakhir. Masuk kembali untuk mengirim pesan.' });
		const data = await request.formData();
		const isi = String(data.get('isi') ?? '')
			.replace(/\r\n/g, '\n')
			.trim();
		const penerima = String(data.get('penerimaId') ?? '');
		const replyToId = Number(data.get('replyToId') ?? 0) || null;
		if (!isi) return fail(400, { error: 'Pesan masih kosong. Tulis pesan terlebih dahulu.' });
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
			await db
				.insert(tablePesan)
				.values({ pengirimId: locals.user.id, penerimaId, isi, replyToId });
		}
		return { success: true };
	}
};
