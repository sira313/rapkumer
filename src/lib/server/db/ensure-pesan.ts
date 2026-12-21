import { ensureSchema } from './ensure-helper';

export async function ensurePesanSchema() {
	const columns = [
		['pesan-reply', 'ALTER TABLE pesan ADD COLUMN reply_to_id INTEGER REFERENCES pesan(id)'],
		['pesan-media-path', 'ALTER TABLE pesan ADD COLUMN media_path TEXT'],
		['pesan-media-mime', 'ALTER TABLE pesan ADD COLUMN media_mime TEXT'],
		['pesan-media-name', 'ALTER TABLE pesan ADD COLUMN media_name TEXT']
	] as const;
	for (const [name, statement] of columns) {
		try {
			await ensureSchema(name, [statement]);
		} catch (error) {
			if (!String(error).toLowerCase().includes('duplicate column')) throw error;
		}
	}
}
