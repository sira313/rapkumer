import { loadConversationUsers } from '$lib/server/conversation-users';
import db from '$lib/server/db';
import { tableAuthSession, tableAuthUser, tablePesan } from '$lib/server/db/schema';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { emitMessageEvent } from '$lib/server/message-events';
import { sendMessagePush } from '$lib/server/push';

export async function load({ locals, depends }) {
	depends('app:pesan');
	if (!locals.user) return { users: [], messages: [] };
	const users = await loadConversationUsers(locals.user.id);
	const messages = (
		await db
			.select()
			.from(tablePesan)
			.where(
				or(eq(tablePesan.pengirimId, locals.user.id), eq(tablePesan.penerimaId, locals.user.id))
			)
			.orderBy(desc(tablePesan.createdAt))
			.limit(100)
	).reverse();
	const activeSessions = await db
		.select({ userId: tableAuthSession.userId })
		.from(tableAuthSession)
		.where(
			and(
				sql`${tableAuthSession.expiresAt} > ${new Date().toISOString()}`,
				sql`${tableAuthSession.updatedAt} > ${new Date(Date.now() - 45000).toISOString()}`
			)
		);
	return {
		users: users.map((u) => ({
			...u,
			online: activeSessions.some((s) => s.userId === u.id),
			fotoUrl: u.fotoProfil ? `/api/foto-profil/${u.fotoProfil.split('/').at(-1)}` : null
		})),
		messages,
		currentUserId: locals.user.id,
		isAdmin: locals.user.type === 'admin'
	};
}

export const actions = {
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
			const inserted = await db
				.insert(tablePesan)
				.values({ pengirimId: locals.user.id, penerimaId, isi, replyToId })
				.returning({ id: tablePesan.id });
			if (inserted[0]) {
				emitMessageEvent(penerimaId, inserted[0].id);
				void sendMessagePush(penerimaId, {
					messageId: inserted[0].id,
					body: isi.slice(0, 120),
					senderName: locals.user.username,
					senderId: locals.user.id,
					url: '/'
				});
			}
		}
		return { success: true };
	}
};
