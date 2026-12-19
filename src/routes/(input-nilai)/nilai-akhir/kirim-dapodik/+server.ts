import { getDapodikJob } from '$lib/server/dapodik-job';
import { adminOnly } from '../../../pengguna/utils.server';

export function GET({ url }) {
	adminOnly();
	const id = url.searchParams.get('job');
	const job = id ? getDapodikJob(id) : undefined;
	return Response.json(job ?? { status: 'failed', error: 'Job tidak ditemukan.' }, {
		status: job ? 200 : 404
	});
}
