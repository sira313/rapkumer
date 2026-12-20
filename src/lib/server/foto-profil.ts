import fs from 'node:fs/promises';
import path from 'node:path';
import { dataRoot } from '$lib/server/data-dirs';

const DIR = path.join(dataRoot(), 'foto-profil');
const SAFE = /^[A-Za-z0-9._-]+$/;
const MAX_SIZE = 500 * 1024;

export const MAX_PROFILE_PHOTO_SIZE = MAX_SIZE;

export async function saveProfilePhoto(userId: number, file: File) {
	const mimeTypes = new Map([
		['image/jpeg', 'jpg'],
		['image/jpg', 'jpg'],
		['image/webp', 'webp']
	]);
	const extension = mimeTypes.get(file.type);
	if (!extension) throw new Error('Foto profil harus berformat JPG, JPEG, atau WEBP.');
	if (file.size > MAX_SIZE) throw new Error('Ukuran foto profil maksimal 500 KB.');
	const filename = `${userId}_${Date.now()}.${extension}`;
	if (!SAFE.test(filename)) throw new Error('Nama foto profil tidak valid.');
	await fs.mkdir(DIR, { recursive: true });
	await fs.writeFile(path.join(DIR, filename), Buffer.from(await file.arrayBuffer()));
	return {
		path: `foto-profil/${filename}`,
		mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type
	};
}

export async function readProfilePhoto(relPath: string) {
	if (!relPath.startsWith('foto-profil/') || relPath.includes('..') || relPath.includes('\\'))
		return null;
	try {
		return await fs.readFile(path.join(dataRoot(), relPath));
	} catch {
		return null;
	}
}

export async function deleteProfilePhoto(relPath: string | null | undefined) {
	if (!relPath) return;
	await fs.rm(path.join(dataRoot(), relPath), { force: true }).catch(() => {});
}
