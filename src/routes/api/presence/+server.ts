import { json } from '@sveltejs/kit';
import db from '$lib/server/db';
import { tableAuthSession } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export async function POST({ locals }) {
	if (!locals.session) return json({ ok: false }, { status: 401 });
	await db
		.update(tableAuthSession)
		.set({ updatedAt: new Date().toISOString() })
		.where(eq(tableAuthSession.id, locals.session.id));
	return json({ ok: true });
}
