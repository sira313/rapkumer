<script lang="ts">
	import FormEnhance from '$lib/components/form-enhance.svelte';
	import Icon from '$lib/components/icon.svelte';

	let showPassword = $state(false);

	let { data } = $props();

	// Brute-force lockout countdown (epoch ms when the submitted account unlocks).
	let lockoutEndsAt = $state<number | null>(null);
	let now = $state(Date.now());

	const remainingSeconds = $derived(
		lockoutEndsAt === null ? 0 : Math.max(0, Math.ceil((lockoutEndsAt - now) / 1000))
	);
	const countdownLabel = $derived(
		`${Math.floor(remainingSeconds / 60)
			.toString()
			.padStart(2, '0')}:${(remainingSeconds % 60).toString().padStart(2, '0')}`
	);
	const isLocked = $derived(remainingSeconds > 0);

	$effect(() => {
		if (!isLocked) return;
		const id = setInterval(() => {
			now = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});

	function handleLoginFailure({ data: failData }: { data?: Record<string, unknown> }) {
		const retry = failData?.retryAfterSeconds;
		if (typeof retry === 'number' && retry > 0) {
			const endAt = Date.now() + retry * 1000;
			lockoutEndsAt = endAt;
		}
	}
</script>

<section class="card bg-base-100 w-full max-w-md shadow-xl">
	<div class="card-body space-y-6">
		<header class="mb-2 space-y-2 text-center">
			<h1 class="text-2xl font-bold">Selamat Datang</h1>
			<p class="text-base-content/70 text-sm">Masukkan nama pengguna dan kata sandi.</p>
		</header>

		{#if isLocked}
			<div class="alert alert-error" role="alert">
				<Icon name="lock" />
				<span>
					Terlalu banyak percobaan gagal. Coba lagi dalam
					<span class="font-mono tabular-nums font-bold">{countdownLabel}</span>.
				</span>
			</div>
		{/if}

		<FormEnhance action="?/login" onfailure={handleLoginFailure}>
			{#snippet children({ submitting, invalid })}
				<div class="fieldset">
					<label class="fieldset-legend" for="username"> Nama Pengguna </label>
					<input
						type="text"
						id="username"
						name="username"
						required
						autocomplete="username"
						placeholder="Contoh: Admin"
						class="input input-bordered dark:bg-base-200 w-full dark:border-none"
					/>
				</div>

				<div class="fieldset">
					<label class="fieldset-legend" for="password"> Kata Sandi </label>
					<label class="input input-bordered dark:bg-base-200 w-full dark:border-none">
						<input
							type={showPassword ? 'text' : 'password'}
							id="password"
							name="password"
							required
							autocomplete="current-password"
							placeholder="••••••••"
						/>
						<button
							type="button"
							class="cursor-pointer"
							onclick={() => (showPassword = !showPassword)}
							aria-label="Lihat atau sembunyikan kata sandi"
						>
							<Icon name={showPassword ? 'eye-off' : 'eye'} />
						</button>
					</label>
				</div>

				<button
					class="btn btn-primary mt-6 w-full shadow-none"
					type="submit"
					disabled={submitting || invalid || isLocked}
				>
					{submitting ? 'Masuk…' : 'Masuk'}
				</button>
			{/snippet}
		</FormEnhance>

		<p class="text-base-content/50 text-center text-xs">Rapkumer v{data.appVersion}</p>
	</div>
</section>
