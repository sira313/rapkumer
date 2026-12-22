import { ensureSchema } from './ensure-helper';

export async function ensurePesanSchema() {
	const columns = [
		['pesan-reply', 'ALTER TABLE pesan ADD COLUMN reply_to_id INTEGER REFERENCES pesan(id)'],
		['pesan-media-path', 'ALTER TABLE pesan ADD COLUMN media_path TEXT'],
		['pesan-media-mime', 'ALTER TABLE pesan ADD COLUMN media_mime TEXT'],
		['pesan-media-name', 'ALTER TABLE pesan ADD COLUMN media_name TEXT']
	] as const;
	await ensureSchema('push-subscription', [
		`CREATE TABLE IF NOT EXISTS push_subscription (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT)`,
		`CREATE INDEX IF NOT EXISTS push_subscription_user_idx ON push_subscription(user_id)`
	]);
	for (const [name, statement] of columns) {
		try {
			await ensureSchema(name, [statement]);
		} catch (error) {
			if (!String(error).toLowerCase().includes('duplicate column')) throw error;
		}
	}
}
