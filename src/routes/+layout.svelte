<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	/* eslint-disable svelte/no-navigation-without-resolve -- layout contains many intentional href links for navigation */
	import { page } from '$app/state';
	import { dev } from '$app/environment';
	import { invalidate, onNavigate } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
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
	import ConversationPanel from '$lib/components/pesan/conversation-panel.svelte';
	import PresensiGuruModal from '$lib/components/presensi-guru/presensi-guru-modal.svelte';
	import '../app.css';

	let { data, children } = $props();

	const appName = 'Rapkumer';
	// Shared between the desktop drawer menu and the mobile dock sheet so their
	// expand/collapse toggle always agree.
	const menuExpanded = new StorageState<boolean>('menu-expanded');
	let stoppingServer = $state(false);
	let loggingOut = $state(false);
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
			if (event.data?.type === 'message:open-conversation') {
				const userId = event.data.userId;
				if (window.matchMedia('(max-width: 1023px)').matches) {
					window.dispatchEvent(
						new CustomEvent('rapkumer:open-mobile-conversation', { detail: { userId } })
					);
					return;
				}
				setPanel('messages');
				requestAnimationFrame(() =>
					window.dispatchEvent(
						new CustomEvent('rapkumer:open-conversation', {
							detail: { userId }
						})
					)
				);
			}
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
		const sendPresence = async () => {
			if (!data.user || document.visibilityState !== 'visible') return;
			try {
				await fetch('/api/presence', { method: 'POST', keepalive: true });
				await invalidate('app:pesan');
			} catch {
				// A transient presence failure should not affect the rest of the layout.
			}
		};
		void sendPresence();
		const presence = window.setInterval(sendPresence, 20_000);
		let refreshingNotifications = false;
		const refreshNotifications = async () => {
			if (!data.user || document.visibilityState !== 'visible' || refreshingNotifications) return;
			refreshingNotifications = true;
			try {
				const response = await fetch('/api/pesan/notifications', { cache: 'no-store' });
				if (!response.ok) return;
				const notifications = await response.json();
				const latest = notifications.latestIncomingMessage;
				const previousLatest = messageNotifications.latestIncomingMessage;
				if (
					latest?.id &&
					latest.id !== previousLatest?.id &&
					typeof Notification !== 'undefined' &&
					Notification.permission !== 'granted'
				) {
					const sender = latest.namaLengkap || latest.username || 'Pengguna';
					const content = String(latest.isi || 'Media baru')
						.split(/\r?\n/)
						.filter(Boolean)
						.slice(0, 2)
						.join('\n');
					toast({
						id: `pesan-${latest.id}`,
						message: `${sender}\n${content}`,
						type: 'info',
						iconUrl: latest.fotoUrl
					});
				}
				updateMessageNotifications(notifications);
				// Invalidate after comparing the API snapshot so the layout loader cannot
				// replace the previous message ID before the fallback toast is shown.
				await invalidate('app:pesan');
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

	onNavigate(() => {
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

	let scrollTopVisible = $state(false);
	const panels = [
		{ id: 'tasks', icon: 'check', label: 'Daftar Tugas' },
		{ id: 'favorites', icon: 'star', label: 'Menu Favorit' },
		{ id: 'messages', icon: 'message-square', label: 'Daftar Pesan' },
		{ id: 'codes', icon: 'calendar', label: 'Kode Kegiatan' }
	] as const;
	const unreadChatCount = $derived(messageNotifications.unreadChatCount);
	const hasCodes = $derived(isJadwalPage && !!page.data.daftarKodeMapel);
	let activePanel = $state<(typeof panels)[number]['id'] | null>(null);
	let openedMedia = $state<{ url: string; name: string; mime: string } | null>(null);
	let mediaDialog = $state<HTMLDialogElement>();
	let messageActionDialog = $state<HTMLDialogElement>();
	let messageAction = $state<{
		type: 'edit' | 'forward';
		message: any;
		users?: any[];
		action: string;
	} | null>(null);
	let forwardRecipient = $state('');
	const panelKey = 'rapkumer:right-panel';
	onMount(() => {
		const handleMediaPreview = (event: Event) => {
			openedMedia = (event as CustomEvent<typeof openedMedia>).detail;
			requestAnimationFrame(() => {
				if (mediaDialog && !mediaDialog.open) mediaDialog.showModal();
			});
		};
		window.addEventListener('rapkumer:media-preview', handleMediaPreview);
		return () => window.removeEventListener('rapkumer:media-preview', handleMediaPreview);
	});
	onMount(() => {
		const openEdit = (event: Event) => {
			messageAction = { ...(event as CustomEvent).detail, type: 'edit' };
			requestAnimationFrame(() => messageActionDialog?.showModal());
		};
		const openForward = (event: Event) => {
			messageAction = { ...(event as CustomEvent).detail, type: 'forward' };
			forwardRecipient = '';
			requestAnimationFrame(() => messageActionDialog?.showModal());
		};
		window.addEventListener('rapkumer:message-edit', openEdit);
		window.addEventListener('rapkumer:message-forward', openForward);
		return () => {
			window.removeEventListener('rapkumer:message-edit', openEdit);
			window.removeEventListener('rapkumer:message-forward', openForward);
		};
	});
	async function submitMessageAction(event: SubmitEvent) {
		event.preventDefault();
		if (!messageAction) return;
		const form = event.currentTarget as HTMLFormElement;
		await fetch(messageAction.action, { method: 'POST', body: new FormData(form) });
		await invalidate('app:pesan');
		messageActionDialog?.close();
		messageAction = null;
	}
	onMount(() => {
		const saved = document.documentElement.dataset.initialPanel;
		activePanel = panels.find(({ id }) => id === saved && (id !== 'codes' || hasCodes))?.id ?? null;
		delete document.documentElement.dataset.initialPanel;
	});

	function setPanel(panel: (typeof panels)[number]['id'] | null) {
		activePanel = panel;
		try {
			if (panel) localStorage.setItem(panelKey, panel);
			else localStorage.removeItem(panelKey);
		} catch {
			// Keep the drawer usable without persistent storage.
		}
	}

	function closePanel() {
		document.getElementById(`panel-trigger-${activePanel}`)?.focus();
		setPanel(null);
	}
	$effect(() => {
		if (!hasCodes || !$jadwalIsEditing) return;
		// Auto-opening the schedule reference must not overwrite the user's preference.
		const previous = untrack(() => activePanel);
		activePanel = 'codes';
		return () => {
			if (activePanel === 'codes') activePanel = previous;
		};
	});
	$effect(() => {
		if (!hasCodes && activePanel === 'codes') activePanel = null;
	});
	const isReadonlyPage = $derived(
		readonlyRoutes.some((r) => page.url.pathname === r || page.url.pathname.startsWith(r + '/'))
	);

	const userIsGuruMapel = $derived(data.user?.type === 'user' && data.hasMataPelajaran);
	const isPresensiMuridPage = $derived(page.url.pathname.startsWith('/presensi-murid'));
	const isJurnalMengajarPage = $derived(page.url.pathname.startsWith('/jurnal-mengajar'));
	const isCetakPage = $derived(page.url.pathname.startsWith('/cetak'));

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
				var panel = localStorage.getItem('rapkumer:right-panel');
				if (panel) document.documentElement.dataset.initialPanel = panel;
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
	<div class="bg-base-100 flex h-dvh flex-col overflow-hidden">
		<Navbar {stopServer} {stoppingServer} {logout} {loggingOut} />
		<div class="relative flex min-h-0 flex-1">
			<nav
				id="left-panel"
				aria-label="Navigasi"
				class="hidden w-68 shrink-0 overflow-y-auto lg:block"
			>
				<div class="menu h-full w-full flex-nowrap p-4 lg:pt-1">
					<Menu expanded={menuExpanded} />

					<div class="mt-4 flex shrink-0 flex-col gap-3">
						<a href="/pengaturan" class="flex items-center gap-2">
							<Icon name="gear" />
							<h2 class="font-bold">Pengaturan</h2>
						</a>
					</div>
				</div>
			</nav>
			<div class="relative min-w-0 flex-1 lg:mx-2 lg:mb-2">
				<main
					data-scroll-container
					class="bg-base-200 h-full overflow-auto overscroll-contain p-4 lg:rounded-lg lg:p-6"
				>
					<ScrollToTop bind:isVisible={scrollTopVisible} />
					<div data-page-content class:is-readonly={disableInteraction} class="pb-20 lg:pb-0">
						{@render children()}
					</div>
				</main>
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-0 z-20 hidden rounded-lg inset-shadow-sm lg:block"
				></div>
			</div>
			<aside aria-label="Info kelas" class="relative z-[60] hidden shrink-0 lg:flex">
				<div id="right-panel" class="relative z-30 w-74 pl-2 pb-2" class:hidden={!activePanel}>
					{#if hasCodes}
						<div
							data-panel="codes"
							class:hidden={activePanel !== 'codes'}
							class="card bg-base-100 rounded-box max-h-full w-70 overflow-y-auto shadow-md"
						>
							<div class="p-4">
								<div class="flex flex-row items-center gap-2">
									<h2 class="text-sm font-bold">Kode Kegiatan</h2>
									<div class="flex-1"></div>
									<div class="join">
										<button
											type="button"
											class="btn btn-sm join-item px-2 shadow-none"
											onclick={closePanel}
											title="Tutup daftar kode"
										>
											<Icon name="close" />
										</button>
									</div>
								</div>
							</div>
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
						</div>
					{/if}
					<div
						data-panel="tasks"
						class:hidden={activePanel !== 'tasks'}
						class="bg-base-100 h-full rounded-lg p-2 border border-base-300 dark:bg-base-200 dark:inset-shadow-sm dark:border-none"
					>
						<Task variant="sidebar" />
					</div>
					<div
						data-panel="favorites"
						class:hidden={activePanel !== 'favorites'}
						class="bg-base-100 h-full rounded-lg p-2 border border-base-300 dark:bg-base-200 dark:inset-shadow-sm dark:border-none"
					>
						<FavoriteMenusSidebar />
					</div>
					<div
						data-panel="messages"
						class:hidden={activePanel !== 'messages'}
						class="bg-base-100 h-full rounded-lg border border-base-300 p-2 dark:bg-base-200 dark:inset-shadow-sm dark:border-none"
					>
						<ConversationPanel
							users={data.conversationUsers}
							messages={data.conversationMessages}
							currentUserId={data.user?.id}
						/>
					</div>
				</div>
				<div class="relative z-20 flex flex-col gap-3 px-2">
					{#each panels as panel (panel.id)}
						{#if panel.id !== 'codes' || hasCodes}
							<button
								type="button"
								class="btn btn-circle tooltip tooltip-left relative z-20 text-xl shadow-none"
								class:btn-ghost={activePanel !== panel.id}
								class:btn-primary={activePanel === panel.id}
								data-tip={panel.label}
								aria-label={panel.label}
								id="panel-trigger-{panel.id}"
								aria-expanded={activePanel === panel.id}
								aria-controls="right-panel"
								onclick={() => setPanel(activePanel === panel.id ? null : panel.id)}
							>
								<span class="relative">
									<Icon name={panel.icon} />
									{#if panel.id === 'messages' && unreadChatCount > 0}
										<span class="badge badge-primary badge-xs absolute -right-3 -top-2"
											>{unreadChatCount}</span
										>
									{/if}
								</span>
							</button>
						{/if}
					{/each}
					<a
						href="/tentang"
						class="btn btn-circle tooltip tooltip-left mt-auto mb-2 text-xl shadow-none"
						class:btn-ghost={page.url.pathname !== '/tentang'}
						class:btn-primary={page.url.pathname === '/tentang'}
						aria-current={page.url.pathname === '/tentang' ? 'page' : undefined}
						aria-label="Tentang Aplikasi"
						data-tip="Tentang Aplikasi"
					>
						<Icon name="info" />
					</a>
				</div>
			</aside>
		</div>
		<FavoriteMenusFab {scrollTopVisible} />
	</div>

	<MobileDock {menuExpanded} />
{/if}

<Toast />
{#if messageAction}
	<dialog bind:this={messageActionDialog} class="modal" onclose={() => (messageAction = null)}>
		<div class="modal-box">
			{#if messageAction.type === 'edit'}
				<h3 class="text-lg font-bold">Edit pesan</h3>
				<form class="mt-4" onsubmit={submitMessageAction}>
					<input type="hidden" name="messageId" value={messageAction.message.id} />
					<textarea name="isi" class="textarea h-28 w-full" required
						>{messageAction.message.isi}</textarea
					>
					<div class="modal-action">
						<button type="button" class="btn" onclick={() => messageActionDialog?.close()}
							>Batal</button
						><button class="btn btn-primary">Simpan</button>
					</div>
				</form>
			{:else}
				<h3 class="text-lg font-bold">Forward pesan</h3>
				<p class="my-3 rounded-box bg-base-200 p-3 text-sm whitespace-pre-wrap">
					{messageAction.message.isi}
				</p>
				<form onsubmit={submitMessageAction}>
					<input type="hidden" name="isi" value={messageAction.message.isi} />
					<select name="penerimaId" class="select w-full" bind:value={forwardRecipient} required
						><option value="">Pilih penerima</option
						>{#each (messageAction.users ?? []).filter((user) => user.id !== data.user?.id) as user (user.id)}<option
								value={user.id}>{user.namaLengkap || user.username}</option
							>{/each}</select
					>
					<div class="modal-action">
						<button type="button" class="btn" onclick={() => messageActionDialog?.close()}
							>Batal</button
						><button class="btn btn-primary" disabled={!forwardRecipient}>Teruskan</button>
					</div>
				</form>
			{/if}
		</div>
		<form method="dialog" class="modal-backdrop"><button>Tutup</button></form>
	</dialog>
{/if}
{#if openedMedia}
	<dialog
		bind:this={mediaDialog}
		class="m-auto max-h-[calc(100dvh-1rem)] max-w-[95vw] overflow-y-auto rounded-box bg-base-100 p-3 shadow-xl backdrop:bg-black/50"
		oncancel={(event) => {
			event.preventDefault();
			mediaDialog?.close();
			openedMedia = null;
		}}
		onclose={() => (openedMedia = null)}
		aria-label="Pratinjau media"
	>
		<div class="flex flex-col gap-4">
			{#if openedMedia.mime.startsWith('image/')}
				<img
					src={openedMedia.url}
					alt={openedMedia.name}
					class="max-h-[calc(100dvh-9rem)] w-auto max-w-[90vw] object-contain rounded-sm"
				/>
			{:else}
				<video class="max-h-[calc(100dvh-9rem)] max-w-[90vw] rounded-sm" controls autoplay>
					<source src={openedMedia.url} type={openedMedia.mime} />
					Browser Anda tidak mendukung pemutaran video.
				</video>
			{/if}
			<div class="flex justify-end gap-2">
				<button type="button" class="btn btn-ghost btn-sm" onclick={() => (openedMedia = null)}
					>Tutup</button
				>
				<a
					class="btn btn-primary btn-sm shadow-none"
					href={openedMedia.url}
					download={openedMedia.name}>Unduh</a
				>
			</div>
		</div>
		<button
			type="button"
			class="absolute inset-0 -z-10 cursor-default"
			aria-label="Tutup pratinjau"
			onclick={() => mediaDialog?.close()}
		></button>
	</dialog>
{/if}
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
	/* Match the saved panel before hydration, including only available panels. */
	:global(html[data-initial-panel='tasks']) #right-panel,
	:global(html[data-initial-panel='favorites']) #right-panel,
	:global(html[data-initial-panel='messages']) #right-panel,
	:global(html[data-initial-panel='codes']) #right-panel:has([data-panel='codes']),
	:global(html[data-initial-panel='tasks']) [data-panel='tasks'],
	:global(html[data-initial-panel='favorites']) [data-panel='favorites'] {
		display: block;
	}
	:global(html[data-initial-panel='messages']) [data-panel='messages'] {
		display: block;
	}
	:global(html[data-initial-panel='codes']) [data-panel='codes'] {
		display: flex;
	}
	:global(html[data-initial-panel='tasks']) :global(#panel-trigger-tasks),
	:global(html[data-initial-panel='favorites']) :global(#panel-trigger-favorites),
	:global(html[data-initial-panel='messages']) :global(#panel-trigger-messages),
	:global(html[data-initial-panel='codes']) :global(#panel-trigger-codes) {
		background-color: var(--color-primary);
		color: var(--color-primary-content);
	}
	:global(
		.is-readonly :is(button, input, select, textarea, a, [role='button']):not(.pointer-events-auto)
	) {
		opacity: var(--btn-disabled-opacity, 0.5) !important;
		cursor: not-allowed !important;
		pointer-events: none !important;
	}
</style>
