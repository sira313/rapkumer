import { error } from '@sveltejs/kit';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { dataRoot } from '$lib/server/data-dirs';
import db from '$lib/server/db';
import { tablePesan } from '$lib/server/db/schema';
import { and, eq, or } from 'drizzle-orm';

export async function GET({ locals, params }) {
	if (!locals.user) throw error(401, 'Tidak terautentikasi');
	const relative = `${params.username}/${params.path}`;
	const message = await db
		.select({ mediaPath: tablePesan.mediaPath, mediaMime: tablePesan.mediaMime })
		.from(tablePesan)
		.where(
			and(
				eq(tablePesan.mediaPath, relative),
				or(eq(tablePesan.pengirimId, locals.user.id), eq(tablePesan.penerimaId, locals.user.id))
			)
		)
		.limit(1);
	if (!message[0]) throw error(404, 'Media tidak ditemukan');
	const root = path.resolve(dataRoot(), 'chat');
	const filename = path.resolve(root, params.username, params.path);
	if (!filename.startsWith(`${root}${path.sep}`)) throw error(400, 'Path tidak valid');
	try {
		return new Response(await readFile(filename), {
			headers: {
				'Content-Type': message[0].mediaMime ?? 'application/octet-stream',
				'Cache-Control': 'private, max-age=3600'
			}
		});
	} catch {
		throw error(404, 'Media tidak ditemukan');
	}
}
