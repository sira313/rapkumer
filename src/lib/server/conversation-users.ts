import { and, desc, eq, max, or } from 'drizzle-orm';
import db from '$lib/server/db';
import { tableAuthUser, tablePesan } from '$lib/server/db/schema';

export function loadConversationUsers(currentUserId: number) {
	return db
		.select({
			id: tableAuthUser.id,
			username: tableAuthUser.username,
			namaLengkap: tableAuthUser.namaLengkap,
			fotoProfil: tableAuthUser.fotoProfil
		})
		.from(tableAuthUser)
		.leftJoin(
			tablePesan,
			or(
				and(eq(tablePesan.pengirimId, currentUserId), eq(tablePesan.penerimaId, tableAuthUser.id)),
				and(eq(tablePesan.penerimaId, currentUserId), eq(tablePesan.pengirimId, tableAuthUser.id))
			)
		)
		.groupBy(tableAuthUser.id)
		.orderBy(desc(max(tablePesan.createdAt)), tableAuthUser.username);
}
