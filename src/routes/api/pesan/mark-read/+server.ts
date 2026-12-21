import { json } from '@sveltejs/kit';
import db from '$lib/server/db';
import { tablePesan } from '$lib/server/db/schema';
import { and, eq } from 'drizzle-orm';

export async function POST({ locals, request }) {
	if (!locals.user) return json({ ok: false }, { status: 401 });
	const { id } = await request.json().catch(() => ({ id: 0 }));
	if (!id) return json({ ok: false }, { status: 400 });
	await db
		.update(tablePesan)
		.set({ dibaca: true })
		.where(and(eq(tablePesan.id, Number(id)), eq(tablePesan.penerimaId, locals.user.id)));
	return json({ ok: true });
}
