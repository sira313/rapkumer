import { json } from '@sveltejs/kit';

export function GET({ locals }) {
	if (!locals.user) return json({ enabled: false });
	return json({
		enabled: !!process.env.VAPID_PUBLIC_KEY,
		publicKey: process.env.VAPID_PUBLIC_KEY ?? null
	});
}
