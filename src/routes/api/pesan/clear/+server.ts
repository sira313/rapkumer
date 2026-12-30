import { json } from '@sveltejs/kit';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { and, eq, or } from 'drizzle-orm';
import db from '$lib/server/db';
import { tablePesan } from '$lib/server/db/schema';
import { dataRoot } from '$lib/server/data-dirs';

export async function POST({ locals, request }) {
	if (!locals.user) return json({ error: 'Sesi Anda berakhir.' }, { status: 401 });
	const body = await request.json().catch(() => null);
	const userId = Number(body?.userId);
	if (!Number.isInteger(userId) || userId <= 0 || userId === locals.user.id)
		return json({ error: 'Percakapan tidak valid.' }, { status: 400 });

	const messages = await db
		.select({ id: tablePesan.id, mediaPath: tablePesan.mediaPath })
		.from(tablePesan)
		.where(
			or(
				and(eq(tablePesan.pengirimId, locals.user.id), eq(tablePesan.penerimaId, userId)),
				and(eq(tablePesan.pengirimId, userId), eq(tablePesan.penerimaId, locals.user.id))
			)
		);
	if (!messages.length) return json({ success: true });

	const ids = messages.map((message) => message.id);
	for (const id of ids)
		await db.update(tablePesan).set({ replyToId: null }).where(eq(tablePesan.replyToId, id));
	await db.delete(tablePesan).where(or(...ids.map((id) => eq(tablePesan.id, id))));

	const root = path.resolve(dataRoot(), 'chat');
	await Promise.all(
		messages
			.filter((message) => message.mediaPath)
			.map((message) => {
				const file = path.resolve(root, message.mediaPath!);
				const relative = path.relative(root, file);
				if (!relative || relative.startsWith('..') || path.isAbsolute(relative))
					return Promise.resolve();
				return rm(file, { force: true });
			})
	);
	return json({ success: true });
}
