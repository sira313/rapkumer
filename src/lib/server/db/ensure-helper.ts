import db from '$lib/server/db';

const ensured = new Map<string, boolean>();

export async function ensureSchema(name: string, statements: string[]) {
	if (ensured.get(name)) return;
	for (const statement of statements) {
		try {
			await db.$client.execute(statement);
		} catch (error) {
			// Migrations may repeat an idempotent column addition on an existing DB.
			if (!/duplicate column name/i.test(String(error))) throw error;
		}
	}
	ensured.set(name, true);
}

// Force every ensure-* schema helper to re-run against the current database.
// Called after a database import/restore so tables/columns added by newer
// versions are re-created (the helpers are idempotent).
export function resetEnsuredSchemas() {
	ensured.clear();
}
