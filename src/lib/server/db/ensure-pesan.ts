import db from '$lib/server/db';
import { ensureSchema } from './ensure-helper';

export async function ensurePesanSchema() {
	await ensureSchema('pesan-reply', [
		`ALTER TABLE pesan ADD COLUMN reply_to_id INTEGER REFERENCES pesan(id)`
	]);
}
