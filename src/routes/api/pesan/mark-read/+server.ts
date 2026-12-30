import { json } from '@sveltejs/kit';
import db from '$lib/server/db';
import { tablePesan } from '$lib/server/db/schema';
import { and, eq } from 'drizzle-orm';

export async function POST({ locals, request }) {
	if (!locals.user) return json({ ok: false }, { status: 401 });
	const payload = await request.json().catch(() => ({}));
	const userId = Number(payload.userId ?? payload.id ?? 0);
	if (!userId) return json({ ok: false }, { status: 400 });
	await db
		.update(tablePesan)
		.set({ dibaca: true })
		.where(
			and(
				eq(tablePesan.pengirimId, userId),
				eq(tablePesan.penerimaId, locals.user.id),
				eq(tablePesan.dibaca, false)
			)
		);
	return json({ ok: true });
}
