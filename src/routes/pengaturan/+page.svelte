<script lang="ts">
	import { browser } from '$app/environment';
	import Icon from '$lib/components/icon.svelte';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import AppInfoCard from '$lib/components/settings/app-info-card.svelte';
	import ChangeUsernameCard from '$lib/components/settings/change-username-card.svelte';
	import ChangePasswordCard from '$lib/components/settings/change-password-card.svelte';
	import StorageLocationCard from '$lib/components/settings/storage-location-card.svelte';
	import KopSuratCard from '$lib/components/settings/kop-surat-card.svelte';
	import TandaTanganCard from '$lib/components/settings/tanda-tangan-card.svelte';
	import TandaTanganGuruCard from '$lib/components/settings/tanda-tangan-guru-card.svelte';
	import DatabaseCard from '$lib/components/settings/database-card.svelte';
	import BukuTamuPasskeyCard from '$lib/components/settings/buku-tamu-passkey-card.svelte';
	import AiKeyCard from '$lib/components/settings/ai-key-card.svelte';
	import LoginBackgroundCard from '$lib/components/settings/login-background-card.svelte';
	import FormEnhance from '$lib/components/form-enhance.svelte';
	import type { PageData } from './$types';

	const { data } = $props<{ data: PageData }>();

	let user = $derived(page.data.user);
	const isAdminOnly = $derived(user?.type === 'admin');
	const isAdmin = $derived(user?.type === 'admin' || user?.type === 'kepala_sekolah');
	const isGuru = $derived(
		user?.type === 'user' || user?.type === 'wali_kelas' || user?.type === 'wali_asuh'
	);

	// svelte-ignore state_referenced_locally
	let wasForcePasswordChange = $state(data.forcePasswordChange);
	let passwordChanged = $state(false);

	onMount(() => {
		if (data.forcePasswordChange && browser) {
			document.getElementById('default-password-warning')?.scrollIntoView({ behavior: 'smooth' });
		}
	});

	function handlePasswordSuccess() {
		passwordChanged = true;
	}
</script>

<AppInfoCard
	currentVersion={data.appVersion ?? '0.0.0'}
	addresses={data.appAddresses ?? []}
	protocol={data.protocol ?? 'http:'}
	{isAdmin}
/>

{#if wasForcePasswordChange && passwordChanged}
	<div class="alert alert-success mt-4" role="status">
		<Icon name="success" />
		<span>Kata sandi berhasil diubah. Silakan gunakan aplikasi.</span>
	</div>
{/if}

<div class="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
	<ChangeUsernameCard />
	{#if wasForcePasswordChange && !passwordChanged}
		<div
			id="default-password-warning"
			class="alert alert-warning scroll-mt-20 lg:order-first lg:col-span-2"
			role="alert"
		>
			<Icon name="lock" />
			<span>
				Jangan gunakan sandi bawaan! Perbarui kata sandi di bagian
				<strong>Ganti Kata Sandi</strong> di bawah sebelum menggunakan aplikasi.
			</span>
		</div>
	{/if}
	<ChangePasswordCard onsuccess={handlePasswordSuccess} />
</div>

{#if user?.type === 'admin' && data.storage}
	<div class="mt-4">
		<StorageLocationCard storage={data.storage} />
	</div>
{/if}

{#if isAdmin}
	<div class="mt-4">
		<LoginBackgroundCard />
	</div>
	<div class="mt-4">
		<div class="card bg-base-100 shadow-sm">
			<div class="card-body">
				<h2 class="card-title">Alamat IP Cloudflare</h2>
				<p class="text-sm text-base-content/70">
					Aktifkan jika aplikasi diakses melalui Cloudflare Tunnel. Server akan memakai alamat IP
					pengunjung dari header Cloudflare untuk limiter login. Perubahan berlaku setelah server
					dijalankan ulang.
				</p>
				<FormEnhance action="?/toggle-cloudflare-client-ip" class="mt-2" updateAfterSuccess={false}>
					<label class="label cursor-pointer justify-start gap-3">
						<input
							type="checkbox"
							name="enabled"
							class="toggle toggle-primary"
							checked={data.cloudflareClientIp}
							onchange={(event) => (event.currentTarget as HTMLInputElement).form?.requestSubmit()}
						/>
						<span>Gunakan CF-Connecting-IP</span>
					</label>
				</FormEnhance>
			</div>
		</div>
	</div>
{/if}

{#if isAdmin}
	<div class="mt-4">
		<KopSuratCard />
	</div>

	<div class="mt-4">
		<TandaTanganCard />
	</div>
{/if}

{#if user?.type === 'wali_kelas' || user?.type === 'wali_asuh' || user?.type === 'wali_asrama'}
	<div class="mt-4">
		<TandaTanganGuruCard />
	</div>
{/if}

{#if isAdmin}
	<div class="mt-4">
		<BukuTamuPasskeyCard
			passkeySet={data.bukuTamuPasskeySet}
			activePasskey={data.bukuTamuPasskey}
		/>
	</div>
{/if}

{#if isAdmin}
	<div class="mt-4">
		<AiKeyCard
			variant="sekolah"
			title="Kunci API"
			description="Kunci API sekolah untuk fitur &quot;Generate&quot; Tujuan Pembelajaran di halaman Intrakurikuler. Dipakai oleh admin/kepala sekolah; guru memakai kunci API pribadi masing-masing. Mendukung Google Gemini langsung (native API) dan semua penyedia yang kompatibel dengan OpenAI chat completions (OpenRouter, DeepSeek, Groq, dsb)."
			idPrefix="gemini"
			data={data.gemini}
		/>
	</div>
{/if}

{#if isGuru}
	<div class="mt-4">
		<AiKeyCard
			variant="pribadi"
			title="Kunci API Pribadi"
			description="Kunci API milik Anda sendiri untuk fitur &quot;Generate&quot; Tujuan Pembelajaran. Kunci sekolah tidak dapat dipakai guru, jadi setel kunci pribadi agar fitur aktif. Kuota terpisah dari pengguna lain."
			idPrefix="personal-ai"
			data={data.personalAi}
		/>
	</div>
{/if}

<!-- Hidden during forced password change: the auth guard redirects the database
	API calls in that state, so the buttons would silently fail. -->
{#if isAdmin && !wasForcePasswordChange}
	<div class="mt-4">
		<DatabaseCard />
	</div>
{/if}
