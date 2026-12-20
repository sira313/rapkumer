import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readProfilePhoto } from '$lib/server/foto-profil';
import db from '$lib/server/db';
import { tableAuthUser } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) throw error(401, 'Unauthorized');
	const photo = await readProfilePhoto(`foto-profil/${params.path ?? ''}`);
	if (!photo) throw error(404, 'Not found');
	const owner = await db.query.tableAuthUser.findFirst({
		columns: { fotoProfilType: true },
		where: eq(tableAuthUser.fotoProfil, `foto-profil/${params.path ?? ''}`)
	});
	return new Response(new Uint8Array(photo), {
		headers: {
			'Content-Type':
				owner?.fotoProfilType ?? (params.path?.endsWith('.webp') ? 'image/webp' : 'image/jpeg'),
			'Cache-Control': 'private, max-age=31536000, immutable',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
