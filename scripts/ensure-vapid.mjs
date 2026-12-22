import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import * as webpush from 'web-push';

function parse(content) {
	return Object.fromEntries(
		content
			.split(/\r?\n/)
			.map((line) => line.trim().match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/))
			.filter(Boolean)
			.map((m) => [m[1], m[2]])
	);
}
function set(content, key, value) {
	const pattern = new RegExp(`^${key}\\s*=.*$`, 'm');
	return pattern.test(content)
		? content.replace(pattern, `${key}=${value}`)
		: `${content.trimEnd()}\n${key}=${value}\n`;
}
export async function ensureVapidEnv(envPath = path.resolve(process.cwd(), '.env')) {
	let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
	const env = parse(content);
	if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT) return false;
	let email = '';
	try {
		const client = createClient({ url: env.DB_URL || 'file:./data/database.sqlite3' });
		const result = await client.execute(
			"SELECT email FROM sekolah WHERE email IS NOT NULL AND trim(email) <> '' LIMIT 1"
		);
		client.close();
		email = String(result.rows[0]?.email ?? '').trim();
	} catch (error) {
		console.warn('[vapid] school email unavailable:', error.message);
	}
	if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
		const keys = webpush.generateVAPIDKeys();
		content = set(content, 'VAPID_PUBLIC_KEY', keys.publicKey);
		content = set(content, 'VAPID_PRIVATE_KEY', keys.privateKey);
	}
	if (!env.VAPID_SUBJECT)
		content = set(content, 'VAPID_SUBJECT', `mailto:${email || 'admin@example.com'}`);
	fs.writeFileSync(envPath, content);
	console.info(`[vapid] ensured VAPID configuration in ${envPath}`);
	return true;
}
if (import.meta.url === `file://${process.argv[1]}`) await ensureVapidEnv();
