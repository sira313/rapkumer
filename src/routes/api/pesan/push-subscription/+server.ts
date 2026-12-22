import { json } from '@sveltejs/kit';
import db from '$lib/server/db';
import { tablePushSubscription } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export async function POST({ locals, request }) {
	if (!locals.user) return json({ ok: false }, { status: 401 });
	const body = await request.json().catch(() => null);
	const endpoint = body?.endpoint;
	const keys = body?.keys;
	if (typeof endpoint !== 'string' || !keys?.p256dh || !keys?.auth)
		return json({ ok: false }, { status: 400 });
	await db
		.insert(tablePushSubscription)
		.values({
			userId: locals.user.id,
			endpoint,
			p256dh: keys.p256dh,
			auth: keys.auth,
			updatedAt: new Date().toISOString()
		})
		.onConflictDoUpdate({
			target: tablePushSubscription.endpoint,
			set: {
				userId: locals.user.id,
				p256dh: keys.p256dh,
				auth: keys.auth,
				updatedAt: new Date().toISOString()
			}
		});
	return json({ ok: true });
}

export async function DELETE({ locals, request }) {
	if (!locals.user) return json({ ok: false }, { status: 401 });
	const { endpoint } = await request.json().catch(() => ({ endpoint: '' }));
	await db.delete(tablePushSubscription).where(eq(tablePushSubscription.endpoint, endpoint));
	return json({ ok: true });
}
