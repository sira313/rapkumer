import fs from 'node:fs/promises';
import { uploadsDir } from '$lib/server/data-dirs';
import { loginBackgroundFilePath, loginBackgroundTypePath } from '$lib/server/login-background';

export async function GET() {
	try {
		const [image, mime] = await Promise.all([
			fs.readFile(loginBackgroundFilePath()),
			fs.readFile(loginBackgroundTypePath(), 'utf8')
		]);
		if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime.trim()))
			throw new Error('invalid mime');
		return new Response(image, {
			headers: {
				'Content-Type': mime.trim(),
				'Cache-Control': 'public, max-age=31536000, immutable'
			}
		});
	} catch {
		return new Response('Not found', { status: 404 });
	}
}

export async function POST({ request, locals }: { request: Request; locals: App.Locals }) {
	if (locals.user?.type !== 'admin' && locals.user?.type !== 'kepala_sekolah')
		return new Response('Forbidden', { status: 403 });
	const file = (await request.formData()).get('background') as File | null;
	const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
	if (!file || !file.size || !allowed.has(file.type) || file.size > 5 * 1024 * 1024)
		return new Response('Format atau ukuran file tidak valid.', { status: 400 });
	await fs.mkdir(uploadsDir(), { recursive: true });
	await fs.writeFile(loginBackgroundFilePath(), Buffer.from(await file.arrayBuffer()), {
		mode: 0o644
	});
	await fs.writeFile(loginBackgroundTypePath(), file.type, { mode: 0o644 });
	return new Response('OK');
}

export async function DELETE({ locals }: { locals: App.Locals }) {
	if (locals.user?.type !== 'admin' && locals.user?.type !== 'kepala_sekolah')
		return new Response('Forbidden', { status: 403 });
	await Promise.all([
		fs.rm(loginBackgroundFilePath(), { force: true }),
		fs.rm(loginBackgroundTypePath(), { force: true })
	]);
	return new Response('OK');
}
