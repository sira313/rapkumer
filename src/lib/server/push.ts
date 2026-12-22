import * as webpush from 'web-push';
import db from '$lib/server/db';
import { tableAuthUser, tablePushSubscription, tableSekolah } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT ?? 'mailto:admin@example.com';
if (publicKey && privateKey) webpush.setVapidDetails(subject, publicKey, privateKey);

export async function sendMessagePush(
	userId: number,
	payload: { messageId: number; body: string; url: string }
) {
	if (!publicKey || !privateKey) {
		console.warn('[push] VAPID keys are not configured');
		return;
	}
	const school = await db
		.select({ email: tableSekolah.email })
		.from(tableAuthUser)
		.leftJoin(tableSekolah, eq(tableAuthUser.sekolahId, tableSekolah.id))
		.where(eq(tableAuthUser.id, userId))
		.limit(1);
	const schoolEmail = school[0]?.email?.trim();
	if (schoolEmail) webpush.setVapidDetails(`mailto:${schoolEmail}`, publicKey, privateKey);
	const subscriptions = await db
		.select()
		.from(tablePushSubscription)
		.where(eq(tablePushSubscription.userId, userId));
	if (!subscriptions.length) {
		console.warn(`[push] no subscriptions for user ${userId}`);
		return;
	}
	await Promise.allSettled(
		subscriptions.map(async (subscription) => {
			try {
				await webpush.sendNotification(
					{
						endpoint: subscription.endpoint,
						keys: { p256dh: subscription.p256dh, auth: subscription.auth }
					},
					JSON.stringify({ type: 'message', ...payload })
				);
			} catch (error) {
				console.error('[push] send failed', {
					userId,
					subscriptionId: subscription.id,
					statusCode: (error as { statusCode?: number }).statusCode,
					error: String(error)
				});
				if (
					(error as { statusCode?: number }).statusCode === 404 ||
					(error as { statusCode?: number }).statusCode === 410
				)
					await db
						.delete(tablePushSubscription)
						.where(eq(tablePushSubscription.id, subscription.id));
			}
		})
	);
}
