<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import FormEnhance from '$lib/components/form-enhance.svelte';
	import Icon from '$lib/components/icon.svelte';

	let { data } = $props();

	type SectionLog = { label: string; status: 'ok' | 'gagal' | 'dilewati'; detail: string };

	const modes = [
		{ value: 'tes-koneksi', label: 'Tes Koneksi Dapodik' },
		{ value: 'kirim-matev', label: 'Kirim Matev' },
		{ value: 'kirim-nilai', label: 'Kirim Nilai' }
	] as const;

	type ModeValue = (typeof modes)[number]['value'];

	let selectedMode = $state<ModeValue>('tes-koneksi');
	let sections = $state<SectionLog[]>([]);
	let resultMessage = $state('');
	let notif = $state<{ type: 'success' | 'error'; message: string } | null>(null);
	let progress = $state({ phase: '', current: 0, total: 0, message: '' });

	function progressLabel(message: string) {
		return message.replace(/\s+\d+\/\d+$/, '');
	}
	let kelasScope = $state<'all' | 'current'>('current');

	const modeDescription: Record<ModeValue, string> = {
		'tes-koneksi': 'Berfungsi untuk melakukan tes koneksi dapodik melalui bearer token.',
		'kirim-matev':
			'Mengambil daftar mata evaluasi dari Dapodik lalu membuat/memperbarui mata evaluasi untuk setiap mata pelajaran pada kelas aktif. Hanya mapel yang memiliki kode Dapodik yang dapat dikirim.',
		'kirim-nilai':
			'Mengirim mata evaluasi terlebih dahulu, lalu mengirim nilai akhir setiap murid ke Dapodik. Hanya murid dengan UUID Dapodik dan nilai akhir yang sudah terisi yang dapat terkirim.'
	};

	function statusIcon(status: SectionLog['status']): IconName {
		if (status === 'ok') return 'success';
		if (status === 'gagal') return 'error';
		return 'info';
	}

	function statusClass(status: SectionLog['status']): string {
		if (status === 'ok') return 'text-success';
		if (status === 'gagal') return 'text-error';
		return 'opacity-60';
	}

	async function handleSuccess({
		data: payload
	}: {
		form?: HTMLFormElement;
		data?: Record<string, unknown>;
	}) {
		if (typeof payload?.jobId === 'string') {
			await pollJob(payload.jobId);
			return;
		}
		resultMessage = typeof payload?.message === 'string' ? payload.message : 'Proses selesai.';
		sections = Array.isArray(payload?.sections) ? (payload.sections as SectionLog[]) : [];
		await refreshAll();
		notif = { type: 'success', message: resultMessage };
	}

	async function pollJob(jobId: string) {
		for (;;) {
			const response = await fetch(`${window.location.pathname}?job=${encodeURIComponent(jobId)}`);
			const job = (await response.json()) as {
				status: string;
				phase: string;
				current: number;
				total: number;
				message: string;
				result?: { message?: string; sections?: SectionLog[] };
				error?: string;
			};
			progress = job;
			if (job.status === 'done') {
				resultMessage = job.result?.message ?? job.message;
				sections = job.result?.sections ?? [];
				notif = { type: 'success', message: resultMessage };
				await refreshAll();
				return;
			}
			if (job.status === 'failed') {
				notif = { type: 'error', message: job.error ?? 'Pengiriman gagal.' };
				return;
			}
			await new Promise((resolve) => setTimeout(resolve, 500));
		}
	}

	function handleFailure({ data }: { data?: Record<string, unknown> }) {
		const message =
			typeof data?.fail === 'string'
				? data.fail
				: typeof data?.message === 'string'
					? data.message
					: 'Kirim nilai ke Dapodik gagal.';
		resultMessage = '';
		sections = [];
		notif = { type: 'error', message };
	}
</script>

<FormEnhance
	action="?/kirim"
	class="flex min-h-0 flex-1 flex-col"
	init={{ ...(data.settings ?? {}), npsn: data.npsn ?? '' }}
	showToast={false}
	updateAfterSuccess={false}
	onsuccess={handleSuccess}
	onfailure={handleFailure}
>
	{#snippet children({ submitting, cancel })}
		<h3 class="mb-3 text-lg font-bold">Kirim Nilai ke Dapodik</h3>
		<div class="min-h-0 flex-1 space-y-3 overflow-y-auto px-1">
			<p class="text-sm opacity-70">
				{#if kelasScope === 'all'}
					Mengirim nilai akhir semua kelas ke aplikasi Dapodik melalui Web Service (Bearer token).
				{:else}
					Mengirim nilai akhir {data.kelasNama ?? '-'} ke aplikasi Dapodik melalui Web Service (Bearer
					token).
				{/if}
			</p>

			<div class="grid grid-cols-1 gap-2">
				<input type="hidden" name="kelas_id" value={data.kelasId ?? ''} />
				<div class="fieldset">
					<legend class="fieldset-legend">Cakupan Kelas</legend>
					<select
						bind:value={kelasScope}
						name="kelas_scope"
						class="select w-full bg-base-200 dark:bg-base-300 dark:border-none"
					>
						<option value="current">Kelas Ini Saja ({data.kelasNama ?? '-'})</option>
						<option value="all">Semua Kelas ({data.kelasList?.length ?? 0})</option>
					</select>
					<p class="label text-wrap">
						Semua Kelas mengirim matev dan nilai secara berurutan untuk setiap kelas.
					</p>
				</div>

				<div class="fieldset">
					<legend class="fieldset-legend">Token</legend>
					<input
						required
						type="text"
						name="token"
						placeholder="Masukkan token web service dapodik"
						class="input bg-base-200 dark:bg-base-300 validator w-full dark:border-none"
					/>
					<p class="label text-wrap">Token didapat dari menu Web Service pada aplikasi Dapodik.</p>
				</div>

				<div class="fieldset">
					<legend class="fieldset-legend">URL Dapodik</legend>
					<input
						required
						type="text"
						name="url"
						placeholder="Contoh: 192.168.8.114:5774"
						class="input bg-base-200 dark:bg-base-300 validator w-full dark:border-none"
					/>
				</div>

				<div class="fieldset">
					<legend class="fieldset-legend">NPSN</legend>
					<input
						required
						type="text"
						name="npsn"
						placeholder="Contoh: 69856875"
						class="input bg-base-200 dark:bg-base-300 validator w-full dark:border-none"
					/>
				</div>

				<div class="fieldset">
					<legend class="fieldset-legend">Mode Pengiriman</legend>
					<select
						bind:value={selectedMode}
						name="mode"
						class="select w-full truncate bg-base-200 dark:bg-base-300 validator dark:border-none"
					>
						{#each modes as item (item.value)}
							<option value={item.value}>{item.label}</option>
						{/each}
					</select>
					<p class="label text-wrap">{modeDescription[selectedMode]}</p>
				</div>
			</div>

			{#if sections.length > 0}
				<div class="bg-base-200 dark:bg-base-300 rounded-md p-3">
					{#if resultMessage}
						<p class="mb-2 font-semibold">{resultMessage}</p>
					{/if}
					<ul class="flex flex-col gap-1">
						{#each sections as section (section.label)}
							<li class="flex items-start gap-2 text-sm">
								<span class="{statusClass(section.status)} mt-0.5 shrink-0">
									<Icon name={statusIcon(section.status)} />
								</span>
								<span>
									<b>{section.label}:</b>
									{section.detail}
								</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
		{#if submitting}
			<div class="mt-3 shrink-0 space-y-1" role="status" aria-live="polite">
				<div class="flex items-center justify-between text-sm">
					<span class="text-wrap"
						>{progressLabel(progress.message) || 'Pengiriman sedang berjalan...'}</span
					>
					<span class="shrink-0 opacity-70">
						{progress.current > 0 ? `${progress.current}/${progress.total}` : 'Menyiapkan'}
					</span>
				</div>
				<progress
					class="progress progress-primary w-full"
					max={progress.total || undefined}
					value={progress.current || undefined}
				></progress>
			</div>
		{/if}
		{#if notif}
			<div
				role="alert"
				class="alert {notif.type === 'success'
					? 'alert-success'
					: 'alert-error'} alert-soft mt-3 shrink-0"
			>
				<Icon name={notif.type === 'success' ? 'success' : 'error'} />
				<span class="text-wrap">{notif.message}</span>
			</div>
		{/if}
		<div class="modal-action grid grid-cols-2 gap-2 md:flex md:items-center">
			<button
				type="button"
				class="btn btn-soft shadow-none md:w-auto md:mr-auto"
				onclick={() => (submitting ? cancel() : history.back())}
			>
				<Icon name="close" />
				{submitting ? 'Batalkan pengiriman' : 'Batal'}
			</button>
			<button class="btn btn-primary shadow-none md:w-auto" disabled={submitting}>
				{#if submitting}
					<span class="loading loading-spinner"></span>
				{:else}
					<Icon name="play" />
				{/if}
				Proses
			</button>
		</div>
	{/snippet}
</FormEnhance>
