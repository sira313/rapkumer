import { json } from '@sveltejs/kit';
import { and, desc, eq, sql } from 'drizzle-orm';
import db from '$lib/server/db';
import { tableAuthUser, tablePesan } from '$lib/server/db/schema';

export async function GET({ locals }) {
	const user = locals.user;
	if (!user) return json({ unreadChatCount: 0, latestIncomingMessage: null });

	const [countResult, latestResult] = await Promise.all([
		db
			.select({ count: sql<number>`count(distinct ${tablePesan.pengirimId})` })
			.from(tablePesan)
			.where(and(eq(tablePesan.penerimaId, user.id), eq(tablePesan.dibaca, false))),
		db
			.select({
				id: tablePesan.id,
				isi: tablePesan.isi,
				createdAt: tablePesan.createdAt,
				username: tableAuthUser.username,
				namaLengkap: tableAuthUser.namaLengkap,
				fotoProfil: tableAuthUser.fotoProfil
			})
			.from(tablePesan)
			.innerJoin(tableAuthUser, eq(tableAuthUser.id, tablePesan.pengirimId))
			.where(and(eq(tablePesan.penerimaId, user.id), eq(tablePesan.dibaca, false)))
			.orderBy(desc(tablePesan.createdAt))
			.limit(1)
	]);

	return json(
		{
			unreadChatCount: Number(countResult[0]?.count ?? 0),
			latestIncomingMessage: latestResult[0]
				? {
						...latestResult[0],
						fotoUrl: latestResult[0].fotoProfil
							? `/api/foto-profil/${latestResult[0].fotoProfil.split('/').at(-1)}`
							: null
					}
				: null
		},
		{ headers: { 'cache-control': 'no-store, no-cache, must-revalidate' } }
	);
}
