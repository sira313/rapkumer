// @ts-check
import { spawn } from 'child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function loadWindowsUserEnv() {
	if (process.platform !== 'win32') return;
	const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
	const envPath = path.join(localAppData, 'Rapkumer-data', '.env');
	if (!fs.existsSync(envPath)) return;
	for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const match = trimmed.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
		if (!match || process.env[match[1]] !== undefined) continue;
		let value = match[2] ?? '';
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}
		process.env[match[1]] = value;
	}
}

loadWindowsUserEnv();

const args = process.argv.slice(2);
const vite_args = ['dev', ...args];

const icon_process = spawn('node', ['scripts/icon.js'], { stdio: 'inherit' });
const vite_process = spawn('npx', ['vite', ...vite_args], { stdio: 'inherit', shell: true });

/** @param {string} name */
const on_exit = (name) => {
	return /** @param {number} code */ (code) => {
		if (code !== 0) {
			console.error(`Process "${name}" exited with code ${code}`);
			process.exit(code);
		}
	};
};

icon_process.on('exit', on_exit('icon'));
vite_process.on('exit', on_exit('vite'));
