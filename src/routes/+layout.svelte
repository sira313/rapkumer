<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- layout contains many intentional href links for navigation */
	import { page } from '$app/state';
	import { dev } from '$app/environment';
	import { invalidate, onNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import GlobalModal, { showModal } from '$lib/components/global-modal.svelte';
	import Icon from '$lib/components/icon.svelte';
	import Menu from '$lib/components/menu.svelte';
	import Navbar from '$lib/components/navbar.svelte';
	import MobileDock from '$lib/components/mobile-dock.svelte';
	import Task from '$lib/components/tasks.svelte';
	import FavoriteMenusSidebar from '$lib/components/dashboard/favorite-menus-sidebar.svelte';
	import KodeKegiatan from '$lib/components/jadwal-bell/kode-kegiatan.svelte';
	import TambahKegiatanModal from '$lib/components/jadwal-bell/tambah-kegiatan-modal.svelte';
	import Toast, { toast } from '$lib/components/toast.svelte';
	import { jadwalIsEditing } from '$lib/stores/jadwal-edit';
	import { StorageState } from '$lib/state.svelte';
	import { get } from 'svelte/store';
	import {
		messageNotifications,
		updateMessageNotifications
	} from '$lib/stores/message-notifications.svelte';

	import NavIndicator from '$lib/components/nav-indicator.svelte';
	import ScrollToTop from '$lib/components/scroll-to-top.svelte';
	import FavoriteMenusFab from '$lib/components/dashboard/favorite-menus-fab.svelte';
	import PresensiGuruModal from '$lib/components/presensi-guru/presensi-guru-modal.svelte';
	import '../app.css';

	let { data, children } = $props();

	const appName = 'Rapkumer';
	// Shared between the desktop drawer menu and the mobile dock sheet so their
	// expand/collapse toggle always agree.
	const menuExpanded = new StorageState<boolean>('menu-expanded');
	let stoppingServer = $state(false);
	let loggingOut = $state(false);
	let lastNotifiedMessageId = $state(0);
	$effect(() => {
		updateMessageNotifications({
			unreadChatCount: data.unreadChatCount,
			latestIncomingMessage: data.latestIncomingMessage
		});
	});

	onMount(() => {
		let eventSource: EventSource | undefined;
		let serviceWorker: ServiceWorkerContainer | undefined;
		const handleWorkerMessage = (event: MessageEvent) => {
			if (event.data?.type === 'message:new') void refreshNotifications();
		};
		const registerPush = async () => {
			if (!data.user || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
			const config = await fetch('/api/pesan/push-config', { cache: 'no-store' }).then((response) =>
				response.json()
			);
			if (!config.enabled) return;
			serviceWorker = navigator.serviceWorker;
			const registration = await serviceWorker.register('/service-worker.js');
			serviceWorker.addEventListener('message', handleWorkerMessage);
			if (Notification.permission !== 'granted') return;
			const keyString = config.publicKey.replace(/-/g, '+').replace(/_/g, '/');
			const applicationServerKey = Uint8Array.from(
				atob(keyString.padEnd(Math.ceil(keyString.length / 4) * 4, '=')),
				(char) => char.charCodeAt(0)
			);
			let subscription = await registration.pushManager.getSubscription();
			if (!subscription)
				subscription = await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey
				});
			const response = await fetch('/api/pesan/push-subscription', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(subscription)
			});
			if (!response.ok) console.error('[push] subscription registration failed', response.status);
		};
		void registerPush().catch(() => undefined);
		const sendPresence = () => {
			if (data.user && document.visibilityState === 'visible')
				void fetch('/api/presence', { method: 'POST', keepalive: true });
		};
		sendPresence();
		const presence = window.setInterval(sendPresence, 20_000);
		let refreshingNotifications = false;
		const refreshNotifications = async () => {
			if (!data.user || document.visibilityState !== 'visible' || refreshingNotifications) return;
			refreshingNotifications = true;
			try {
				const response = await fetch('/api/pesan/notifications', { cache: 'no-store' });
				if (!response.ok) return;
				const notifications = await response.json();
				updateMessageNotifications(notifications);
				if (page.url.pathname === '/pesan' || page.url.pathname.startsWith('/pesan/')) {
					await invalidate('app:pesan');
				}
			} finally {
				refreshingNotifications = false;
			}
		};
		if (data.user && 'EventSource' in window) {
			eventSource = new EventSource('/api/pesan/events');
			eventSource.addEventListener('message:new', () => void refreshNotifications());
		}
		const notifications =
			data.user && !eventSource ? window.setInterval(refreshNotifications, 60_000) : undefined;
		document.addEventListener('visibilitychange', sendPresence);
		document.addEventListener('visibilitychange', refreshNotifications);
		return () => {
			window.clearInterval(presence);
			if (notifications) window.clearInterval(notifications);
			eventSource?.close();
			serviceWorker?.removeEventListener('message', handleWorkerMessage);
			document.removeEventListener('visibilitychange', sendPresence);
			document.removeEventListener('visibilitychange', refreshNotifications);
		};
	});

	$effect(() => {
		if (!data.user || page.url.pathname === '/pesan' || page.url.pathname.startsWith('/pesan/'))
			return;
		const message = messageNotifications.latestIncomingMessage;
		if (!message || message.id <= lastNotifiedMessageId) return;
		if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
		lastNotifiedMessageId = message.id;
		const notificationBody =
			message.isi.length > 120 ? `${message.isi.slice(0, 120).trimEnd()}…` : message.isi;
		const notification = new Notification('Pesan baru', { body: notificationBody });
		notification.onclick = async () => {
			window.focus();
			await fetch('/api/pesan/mark-read', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ id: message.id })
			});
			const username = (message as { username?: string }).username;
			if (username) {
				window.location.href = `/pesan/${username
					.toLowerCase()
					.replace(/[^a-z0-9]+/g, '-')
					.replace(/^-|-$/g, '')}`;
			} else {
				window.location.href = '/pesan';
			}
			notification.close();
		};
	});

	// Close the mobile drawer when a menu item triggers client-side navigation.
	// The toggle checkbox lives in the layout (survives soft navigation), so
	// without this the drawer + overlay stay open on the target page and block
	// all clicks until a manual reload.
	onNavigate(() => {
		const drawerToggle = document.getElementById('my-drawer-2') as HTMLInputElement | null;
		if (drawerToggle) drawerToggle.checked = false;

		// The navbar survives soft navigation. Blur the focused dropdown trigger
		// so a class/settings menu cannot remain open over the next page.
		(document.activeElement as HTMLElement | null)?.blur();
	});

	const isLoginPage = $derived(page.url.pathname === '/login');
	const isTamuPage = $derived(page.url.pathname === '/tamu');
	const isJadwalPublikPage = $derived(page.url.pathname === '/jadwal-pelajaran');
	// When not authenticated, never render the drawer/navbar shell — not even for
	// error pages (e.g. 404 on an unknown URL). This avoids exposing the app menu
	// structure to anonymous visitors.
	const isUnauthenticatedError = $derived(!!page.error && !data.user);
	let isJadwalPage = $derived(page.url.pathname === '/akademik/jadwal-pelajaran');

	const skipPresensiGuruPrompt = $derived(
		isLoginPage ||
			isTamuPage ||
			isJadwalPublikPage ||
			page.url.pathname.startsWith('/logout') ||
			data.presensiGuruEnabled === false
	);
	let presensiGuruPromptChecked = $state(false);
	let presensiGuruShown = $state(false);

	const SIMULASI_STORAGE_KEY = 'rapkumer-simulasi-tanggal-jam';
	let simulasiTanggalJam = $state<string | null>(null);

	$effect(() => {
		if (!dev) return;
		const fromUrl = page.url.searchParams.get('tanggal-jam');
		if (fromUrl) {
			sessionStorage.setItem(SIMULASI_STORAGE_KEY, fromUrl);
		}
		simulasiTanggalJam = fromUrl ?? sessionStorage.getItem(SIMULASI_STORAGE_KEY) ?? null;
	});

	function resetSimulasi() {
		sessionStorage.removeItem(SIMULASI_STORAGE_KEY);
		simulasiTanggalJam = null;
	}

	$effect(() => {
		const user = data.user;
		if (!user || skipPresensiGuruPrompt || presensiGuruPromptChecked || presensiGuruShown) return;

		const override =
			page.url.searchParams.get('tanggal-jam') ??
			(dev ? sessionStorage.getItem(SIMULASI_STORAGE_KEY) : null);
		if (override) {
			sessionStorage.setItem(SIMULASI_STORAGE_KEY, override);
		}

		presensiGuruPromptChecked = true;

		const today = new Date().toISOString().slice(0, 10);
		const simulatedDate = override ? override.slice(0, 10) : null;
		const effectiveDate =
			simulatedDate && /^\d{4}-\d{2}-\d{2}$/.test(simulatedDate) ? simulatedDate : today;
		const storageKey = `rapkumer-presensi-guru-prompted-${user.id}-${effectiveDate}`;
		if (sessionStorage.getItem(storageKey)) return;

		const apiUrl = `/api/presensi-guru${override ? `?tanggal-jam=${encodeURIComponent(override)}` : ''}`;

		fetch(apiUrl)
			.then((res) => (res.ok ? res.json() : null))
			.then((status) => {
				if (!status?.shouldPrompt) return;
				presensiGuruShown = true;
				sessionStorage.setItem(storageKey, '1');
				showModal({
					title: 'Presensi Guru',
					body: PresensiGuruModal,
					bodyProps: {
						jamMasuk: status.jamMasuk ?? null,
						jamPulang: status.jamPulang ?? null,
						tanggalJam: override
					},
					dismissible: false
				});
			})
			.catch(() => {
				presensiGuruPromptChecked = false;
			});
	});
	const jadwalCanManage = $derived(
		((page.data.user as { permissions?: string[] })?.permissions ?? []).includes(
			'informasi_umum_akademik'
		)
	);

	async function handleHapusKegiatan(kode: string) {
		if (!jadwalCanManage || !get(jadwalIsEditing)) return;
		const formData = new FormData();
		formData.append('kode', kode);

		try {
			const res = await fetch('?/hapusKegiatan', {
				method: 'POST',
				body: formData,
				redirect: 'error'
			});

			if (!res.ok) {
				const err = await res.json().catch(() => ({ fail: 'Gagal menghapus kegiatan' }));
				throw new Error(err.fail ?? `Error ${res.status}`);
			}

			toast('Kegiatan berhasil dihapus', 'success');
			await invalidate('app:jadwal-bell');
		} catch (e) {
			toast(e instanceof Error ? e.message : 'Gagal menghapus kegiatan', 'error');
		}
	}

	function openEditKegiatan(kegiatan: { kode: string; nama: string; durasi: number | null }) {
		let actions: { submit: () => Promise<void>; cancel: () => void };
		showModal({
			title: 'Edit Kegiatan',
			body: TambahKegiatanModal,
			bodyProps: {
				onAction: (a: typeof actions) => {
					actions = a;
				},
				existingKegiatan: kegiatan
			},
			onPositive: {
				label: 'Simpan',
				action: () => actions!.submit()
			},
			onNegative: { label: 'Batal' },
			dismissible: false
		});
	}

	const readonlyRoutes = [
		'/murid',
		'/kokurikuler',
		'/ekstrakurikuler',
		'/keasramaan',
		'/asesmen-kokurikuler',
		'/nilai-ekstrakurikuler',
		'/asesmen-keasramaan',
		'/presensi-murid',
		'/jurnal-mengajar',
		'/catatan-wali-kelas',
		'/keputusan',
		'/cetak'
	];

	let kodeKegiatanOpen = $state(true);
	const isReadonlyPage = $derived(
		readonlyRoutes.some((r) => page.url.pathname === r || page.url.pathname.startsWith(r + '/'))
	);

	const userIsGuruMapel = $derived(data.user?.type === 'user' && data.hasMataPelajaran);
	const isPresensiMuridPage = $derived(page.url.pathname.startsWith('/presensi-murid'));
	const isJurnalMengajarPage = $derived(page.url.pathname.startsWith('/jurnal-mengajar'));
	const isCetakPage = $derived(page.url.pathname.startsWith('/cetak'));
	const isPesanPage = $derived(
		page.url.pathname === '/pesan' || page.url.pathname.startsWith('/pesan/')
	);

	const disableInteraction = $derived(
		data.user?.type === 'user' &&
			isReadonlyPage &&
			!((isPresensiMuridPage || isJurnalMengajarPage || isCetakPage) && userIsGuruMapel)
	);

	async function stopServer() {
		if (stoppingServer) return;
		stoppingServer = true;

		const showSuccess = () =>
			toast({
				message:
					'Server dihentikan. Tutup jendela Rapkumer ini lalu jalankan ulang bila diperlukan.',
				type: 'info',
				persist: true
			});

		try {
			const response = await fetch('/api/runtime/stop', { method: 'POST', keepalive: true });
			if (response.ok) {
				showSuccess();
			} else {
				const details = await response.text().catch(() => '');
				console.error('Gagal menghentikan server', response.status, details);
				toast({ message: 'Gagal menghentikan server. Coba lagi.', type: 'error' });
			}
		} catch (error) {
			console.warn(
				'Permintaan stop server berakhir sebelum respons diterima. Diasumsikan berhasil.',
				error
			);
			showSuccess();
		} finally {
			stoppingServer = false;
		}
	}

	async function logout() {
		if (loggingOut) return;
		loggingOut = true;

		try {
			const response = await fetch('/logout', { method: 'POST' });
			if (response.redirected) {
				window.location.href = response.url;
				return;
			}

			if (response.ok) {
				window.location.href = '/login';
				return;
			}

			console.error('Gagal logout', response.status, await response.text().catch(() => ''));
			toast({ message: 'Gagal keluar. Coba lagi.', type: 'error' });
		} catch (error) {
			console.error('Gagal logout', error);
			toast({ message: 'Gagal keluar. Coba lagi.', type: 'error' });
		} finally {
			loggingOut = false;
		}
	}
</script>

<svelte:head>
	<script>
		(function () {
			try {
				var stored = localStorage.getItem('dark-mode');
				var theme;
				if (stored === 'dark' || stored === 'light') {
					theme = stored;
				} else if (stored === 'true' || stored === 'false') {
					theme = stored === 'true' ? 'dark' : 'light';
				} else if (stored) {
					try {
						var parsed = JSON.parse(stored);
						theme = parsed ? 'dark' : 'light';
					} catch (err) {
						theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
					}
				} else {
					theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
				}
				document.documentElement.setAttribute('data-theme', theme);
			} catch (e) {
				console.error('failed initialize dark mode:', e);
			}
		})();
	</script>
	<title>{appName}{page.data.meta.title ? ' - ' + page.data.meta.title : ''}</title>
</svelte:head>

{#if isLoginPage || isTamuPage || isUnauthenticatedError}
	<div class="bg-base-200 flex min-h-dvh flex-col items-center justify-center p-4 sm:p-6">
		{#if isUnauthenticatedError}
			<div class="w-full max-w-lg">
				{@render children()}
			</div>
		{:else}
			{@render children()}
		{/if}
	</div>
{:else if isJadwalPublikPage}
	<div class="bg-base-200 flex min-h-screen flex-col p-6">
		{@render children()}
	</div>
{:else}
	<main class="drawer lg:drawer-open">
		<input id="my-drawer-2" type="checkbox" class="drawer-toggle" />
		<div class="drawer-content flex min-h-dvh flex-col">
			<Navbar {stopServer} {stoppingServer} {logout} {loggingOut} />

			<div
				class="bg-base-300 dark:bg-base-200 dark:border-base-200 border-base-300 flex flex-1 flex-col border lg:mr-2 lg:mb-2 lg:rounded-xl"
			>
				<div
					data-scroll-container
					class="max-h-[calc(100dvh-4.2rem)] min-h-[calc(100dvh-4.2rem)] max-w-none overflow-y-auto overscroll-contain md:max-h-[calc(100dvh-4.6rem)] md:min-h-[calc(100dvh-4.6rem)]"
				>
					<div
						class={isPesanPage
							? 'm-4 flex flex-row pb-0 xl:gap-4'
							: 'm-4 flex flex-row pb-20 md:pb-0 xl:gap-4'}
					>
						<div class="w-full max-w-7xl min-w-0 flex-1">
							<ScrollToTop />
							<FavoriteMenusFab />
							<div class={disableInteraction ? 'is-readonly' : ''}>
								{@render children()}
							</div>
						</div>
						<div class="sticky top-4 self-start">
							{#if isJadwalPage && page.data.daftarKodeMapel}
								<div class="hidden xl:block">
									<div class="card bg-base-100 rounded-box mb-4 max-w-70 min-w-70 shadow-md">
										<div class="p-4">
											<div class="flex flex-row items-center gap-2">
												<h2 class="text-sm font-bold">Kode Kegiatan</h2>
												<div class="flex-1"></div>
												<div class="join">
													<button
														type="button"
														class="btn btn-sm join-item px-2 shadow-none"
														onclick={() => (kodeKegiatanOpen = !kodeKegiatanOpen)}
														title={kodeKegiatanOpen ? 'Tutup daftar kode' : 'Buka daftar kode'}
													>
														<Icon name={kodeKegiatanOpen ? 'up' : 'down'} />
													</button>
												</div>
											</div>
										</div>
										{#if kodeKegiatanOpen}
											<div class="p-4 pt-0">
												<KodeKegiatan
													kodeMapelPerKelas={(page.data.kodeMapelPerKelas as Array<{
														kelasId: number;
														namaKelas: string;
														kodeMapel: string[];
													}>) ?? []}
													kodeTambahan={['UPB', 'IST', 'PLG']}
													kodeKokurikuler={(page.data.daftarKodeKokurikuler as string[]) ?? []}
													kegiatanCustom={(page.data.kegiatanCustom as Array<{
														kode: string;
														nama: string;
														durasi: number | null;
													}>) ?? []}
													canManage={jadwalCanManage && $jadwalIsEditing}
													onHapusKegiatan={handleHapusKegiatan}
													onEditKegiatan={openEditKegiatan}
												/>
											</div>
										{/if}
									</div>
								</div>
							{/if}
							<Task variant="sidebar" />
							<FavoriteMenusSidebar />
						</div>
					</div>
				</div>
			</div>
		</div>
		<div class="drawer-side">
			<label for="my-drawer-2" aria-label="close sidebar" class="drawer-overlay"></label>
			<ul class="menu bg-base-100 text-base-content min-h-full w-70 p-4">
				<div class="mt-16 flex items-center gap-2 pb-4 lg:mt-1">
					{#if data.meta?.logoUrl}
						<img class="h-8 rounded" src={data.meta.logoUrl} alt="Brand logo" />
					{/if}
					<a href="/"><h2 class="mb-2 text-xl font-bold">Dashboard</h2></a>
				</div>

				<Menu expanded={menuExpanded} />

				<div class="mt-4 flex flex-col gap-3">
					<a href="/pengaturan" class="flex items-center gap-2">
						<Icon name="gear" />
						<h2 class="font-bold">Pengaturan</h2>
					</a>
					<a href="/tentang" class="flex items-center gap-2">
						<Icon name="info" />
						<h2 class="font-bold">Tentang Aplikasi</h2>
					</a>
				</div>
			</ul>
		</div>
	</main>

	<MobileDock {menuExpanded} />
{/if}

<Toast />
<GlobalModal />
<NavIndicator />
{#if dev && simulasiTanggalJam && data.user}
	<div class="fixed right-4 bottom-4 z-40 flex items-center gap-2">
		<div class="alert alert-soft alert-warning shadow-lg">
			<Icon name="calendar" class="h-5 w-5 shrink-0" />
			<div class="text-xs leading-tight">
				<div class="font-bold">Mode simulasi presensi aktif</div>
				<div>{simulasiTanggalJam}</div>
			</div>
			<button
				type="button"
				class="btn btn-soft btn-warning btn-sm shadow-none"
				onclick={resetSimulasi}
			>
				Reset
			</button>
		</div>
	</div>
{/if}

<style>
	:global(
		.is-readonly :is(button, input, select, textarea, a, [role='button']):not(.pointer-events-auto)
	) {
		opacity: var(--btn-disabled-opacity, 0.5) !important;
		cursor: not-allowed !important;
		pointer-events: none !important;
	}
</style>
