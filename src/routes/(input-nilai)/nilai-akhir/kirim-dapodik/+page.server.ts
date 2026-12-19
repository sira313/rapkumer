import { fail } from '@sveltejs/kit';
import { getDapodikSettings, runDapodikKirim, type DapodikKirimMode } from '$lib/server/dapodik';
import { adminOnly } from '../../../pengguna/utils.server';
import db from '$lib/server/db';
import { createDapodikJob, updateDapodikJob } from '$lib/server/dapodik-job';

export async function load({ locals, parent }) {
	adminOnly();

	const sekolahId = locals.sekolah?.id ?? null;
	const settings = sekolahId ? await getDapodikSettings(sekolahId) : null;
	const { kelasAktif } = await parent();
	const kelasList = sekolahId
		? await db.query.tableKelas.findMany({
				where: (kelas, { eq }) => eq(kelas.sekolahId, sekolahId),
				columns: { id: true, nama: true }
			})
		: [];

	return {
		meta: { title: 'Kirim Nilai ke Dapodik' },
		settings,
		npsn: settings?.npsn || locals.sekolah?.npsn || '',
		kelasId: kelasAktif?.id ?? null,
		kelasNama: kelasAktif?.nama ?? null,
		kelasList
	};
}

const MODES: DapodikKirimMode[] = ['tes-koneksi', 'kirim-matev', 'kirim-nilai'];

export const actions = {
	async kirim({ request, locals }) {
		adminOnly();

		const formData = await request.formData();
		const mode = ((formData.get('mode') as string | null) ?? '').trim();
		if (!MODES.includes(mode as DapodikKirimMode)) {
			return fail(400, { fail: 'Pilih salah satu mode pengiriman.' });
		}
		const kelasScope = ((formData.get('kelas_scope') as string | null) ?? 'current').trim();
		if (!['all', 'current'].includes(kelasScope)) {
			return fail(400, { fail: 'Cakupan kelas tidak valid.' });
		}
		if (mode !== 'tes-koneksi' && kelasScope === 'current' && !Number(formData.get('kelas_id'))) {
			return fail(400, { fail: 'Pilih kelas aktif terlebih dahulu.' });
		}

		try {
			const jobId = createDapodikJob();
			void runDapodikKirim({
				sekolahId: locals.sekolah?.id ?? null,
				mode: mode as DapodikKirimMode,
				urlInput: ((formData.get('url') as string | null) ?? '').trim() || null,
				tokenInput: ((formData.get('token') as string | null) ?? '').trim() || null,
				npsn:
					((formData.get('npsn') as string | null) ?? '').trim() ||
					locals.sekolah?.npsn?.trim() ||
					null,
				kelasId: Number(formData.get('kelas_id')) || null,
				kelasScope: kelasScope as 'all' | 'current',
				updaterCandidates: [locals.sekolah?.email ?? '', locals.user?.username ?? ''],
				onProgress: (current, total, message) =>
					updateDapodikJob(jobId, { phase: mode, current, total, message })
			})
				.then((result) =>
					updateDapodikJob(jobId, { status: 'done', message: result.message, result })
				)
				.catch((e) => updateDapodikJob(jobId, { status: 'failed', error: (e as Error).message }));
			return { jobId };
		} catch (e) {
			console.error('[dapodik] kirim nilai gagal:', e);
			return fail(502, { fail: (e as Error).message || 'Kirim nilai ke Dapodik gagal.' });
		}
	}
};
