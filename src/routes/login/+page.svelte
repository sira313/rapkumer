<script lang="ts">
	import FormEnhance from '$lib/components/form-enhance.svelte';
	import Icon from '$lib/components/icon.svelte';
	import DarkMode from '$lib/components/dark-mode.svelte';

	let showPassword = $state(false);
	let resetDialog: HTMLDialogElement;
	let { data } = $props();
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
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});
	function handleLoginFailure({ data: failData }: { data?: Record<string, unknown> }) {
		const retry = failData?.retryAfterSeconds;
		if (typeof retry === 'number' && retry > 0) lockoutEndsAt = Date.now() + retry * 1000;
	}
</script>

<section
	class="card bg-base-100 w-full max-w-sm overflow-hidden shadow-xl lg:max-w-4xl lg:card-side"
>
	<section
		class="login-panel relative hidden flex-col justify-between gap-8 overflow-hidden bg-base-300 p-10 text-base-content lg:flex lg:w-1/2"
		class:login-panel-with-image={data.loginBackground}
	>
		{#if data.loginBackground}
			<img
				src={data.loginBackground}
				alt=""
				aria-hidden="true"
				class="pointer-events-none absolute inset-0 size-full object-cover"
			/>
			<div class="pointer-events-none absolute inset-0 bg-black/40" aria-hidden="true"></div>
		{/if}
		<svg
			class="login-hills"
			class:hidden={data.loginBackground}
			viewBox="0 0 400 200"
			preserveAspectRatio="none"
			aria-hidden="true"
		>
			<path class="hill-back" d="M0 98 C150 90 240 24 400 10 V200 H0 Z" />
			<path class="hill-middle" d="M0 132 C150 110 240 70 400 58 V200 H0 Z" />
			<path class="hill-front" d="M0 164 C150 158 240 120 400 98 V200 H0 Z" />
		</svg>
		<div class="login-copy-with-shadow relative z-10 flex items-center gap-3">
			<div class="rounded-box border-base-content/10 bg-base-100 border p-2 shadow-sm">
				<img src="/logo.png" alt="Logo Rapkumer" class="size-10 object-contain" />
			</div>
			<span class="login-brand text-xl font-bold tracking-tight">Rapkumer</span>
		</div>
		<div class="login-copy-with-shadow relative z-10 max-w-sm space-y-4">
			<h2 class="login-copy-title text-3xl font-bold leading-tight">
				Satu ruang kerja untuk administrasi guru.
			</h2>
			<p class="login-copy-description text-base-content/70 text-sm leading-relaxed">
				Rapikan data kelas, nilai, presensi, dan rapor dalam satu alur kerja.
			</p>
		</div>
		<p class="login-copy-with-shadow login-copy-footer relative z-10 text-base-content/60 text-sm">
			Rapor Kurikulum Merdeka
		</p>
	</section>

	<section
		class="card-body relative justify-center gap-4 p-6 sm:p-8 lg:p-10 [@media(max-height:620px)]:p-4"
	>
		<div class="absolute top-3 right-3 z-20 sm:top-4 sm:right-4">
			<DarkMode />
		</div>
		<header class="relative flex flex-col items-center text-center lg:items-start lg:text-left">
			<img
				src="/logo.png"
				alt="Logo Rapkumer"
				class="mb-3 size-16 object-contain lg:hidden [@media(max-height:620px)]:mb-1 [@media(max-height:620px)]:size-10 [@media(max-height:480px)]:hidden"
			/>
			<h1 class="text-2xl font-bold tracking-tight">Masuk ke Rapkumer</h1>
			<p class="text-base-content/60 text-sm [@media(max-height:480px)]:hidden">
				Rapor Kurikulum Merdeka
			</p>
		</header>
		{#if isLocked}<div class="alert alert-error items-start text-sm" role="alert">
				<Icon name="lock" /><span
					>Terlalu banyak percobaan gagal. Coba lagi dalam <b class="font-mono">{countdownLabel}</b
					>.</span
				>
			</div>{/if}
		<FormEnhance action="?/login" onfailure={handleLoginFailure}>
			{#snippet children({ submitting, invalid })}
				<div class="fieldset">
					<label class="fieldset-legend" for="username">Nama pengguna</label><label
						class="input w-full bg-base-100 dark:bg-base-300 dark:border-none"
						><Icon name="user" /><input
							id="username"
							name="username"
							type="text"
							placeholder="Contoh: Admin"
							autocomplete="username"
							required
						/></label
					>
				</div>
				<div class="fieldset">
					<label class="fieldset-legend" for="password">Kata sandi</label><label
						class="input w-full bg-base-100 dark:bg-base-300 dark:border-none"
						><Icon name="lock" /><input
							id="password"
							name="password"
							type={showPassword ? 'text' : 'password'}
							placeholder="Masukkan kata sandi"
							autocomplete="current-password"
							required
						/><button
							type="button"
							class="btn btn-ghost btn-square btn-sm shadow-none"
							onclick={() => (showPassword = !showPassword)}
							aria-label="Lihat atau sembunyikan kata sandi"
							>{#if showPassword}<Icon name="eye-off" />{:else}<Icon name="eye" />{/if}</button
						></label
					>
				</div>
				<button
					class="btn btn-primary mt-2 w-full shadow-none"
					type="submit"
					disabled={submitting || invalid || isLocked}
					><Icon name="key" />{submitting ? 'Masuk…' : 'Masuk'}</button
				>
			{/snippet}
		</FormEnhance>
		<button
			type="button"
			class="link link-primary self-start text-sm font-medium no-underline hover:underline"
			onclick={() => resetDialog?.showModal()}>Lupa kata sandi?</button
		>
		<footer class="text-base-content/50 mt-1 text-left text-xs [@media(max-height:620px)]:hidden">
			<p>Belum punya akun? Hubungi admin sekolah.</p>
			<p class="mt-1">Rapkumer v{data.appVersion}</p>
		</footer>
	</section>
</section>

<dialog class="modal" bind:this={resetDialog}>
	<div class="modal-box max-w-md">
		<div class="mb-5">
			<div>
				<h2 class="text-xl font-semibold">Permohonan reset kata sandi</h2>
				<p class="text-base-content/60 mt-1 text-sm">
					Masukkan nama pengguna untuk mengajukan reset kepada admin sekolah.
				</p>
			</div>
		</div>
		<FormEnhance action="?/requestReset" onsuccess={() => resetDialog?.close()}
			>{#snippet children({ submitting })}<div class="space-y-4">
					<label class="input bg-base-200 dark:bg-base-300 w-full dark:border-none"
						><Icon name="user" /><input
							type="text"
							name="resetUsername"
							placeholder="Nama pengguna"
							required
						/></label
					><input
						type="hidden"
						name="resetReason"
						value={isLocked ? 'account_locked' : 'forgot_password'}
					/><button class="btn btn-primary w-full shadow-none" type="submit" disabled={submitting}
						><Icon name="telegram" />{submitting ? 'Mengirim…' : 'Kirim permohonan reset'}</button
					>
				</div>{/snippet}</FormEnhance
		>
	</div>
	<form method="dialog" class="modal-backdrop"><button>Tutup</button></form>
</dialog>

<style>
	.login-hills {
		position: absolute;
		inset: auto 0 -1.25rem;
		height: 50%;
		width: 100%;
		pointer-events: none;
	}

	.login-panel-with-image .login-brand,
	.login-panel-with-image .login-copy-title,
	.login-panel-with-image .login-copy-description,
	.login-panel-with-image .login-copy-footer {
		color: white;
	}

	.login-panel-with-image .login-copy-with-shadow {
		text-shadow: 0 2px 4px rgb(0 0 0 / 75%);
	}

	.hill-back {
		fill: color-mix(in srgb, var(--color-base-300) 92%, black);
	}

	.hill-middle {
		fill: color-mix(in srgb, var(--color-base-300) 84%, black);
	}

	.hill-front {
		fill: color-mix(in srgb, var(--color-base-300) 74%, black);
	}
</style>
