import { randomUUID } from 'node:crypto';
import type { DapodikSyncResult } from './dapodik';

export type DapodikJobState = {
	status: 'running' | 'done' | 'failed';
	phase: string;
	current: number;
	total: number;
	message: string;
	result?: DapodikSyncResult;
	error?: string;
};

const jobs = new Map<string, DapodikJobState>();

export function createDapodikJob() {
	const id = randomUUID();
	jobs.set(id, {
		status: 'running',
		phase: 'Menyiapkan',
		current: 0,
		total: 0,
		message: 'Menyiapkan pengiriman'
	});
	return id;
}

export function getDapodikJob(id: string) {
	return jobs.get(id);
}
export function updateDapodikJob(id: string, update: Partial<DapodikJobState>) {
	const job = jobs.get(id);
	if (job) Object.assign(job, update);
}

export function discardDapodikJob(id: string) {
	jobs.delete(id);
}
