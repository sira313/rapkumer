<script lang="ts">
	import { tick } from 'svelte';
	import { goto, preloadData } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from '$lib/components/icon.svelte';

	let { data, form } = $props();
	let selected = $state<number | 'all' | null>(null);
	let messageList: HTMLDivElement;
	let messages = $derived(data.messages ?? []);
	let users = $derived(data.users ?? []);
	const nameOf = (id: number) =>
		users.find((u) => u.id === id)?.namaLengkap ||
		users.find((u) => u.id === id)?.username ||
		'Pengguna';
	const unreadCount = (userId: number) =>
		messages.filter(
			(message) =>
				message.pengirimId === userId &&
				message.penerimaId === data.currentUserId &&
				!message.dibaca
		).length;
	const lastMessage = (userId: number) =>
		messages
			.filter((message) => message.pengirimId === userId || message.penerimaId === userId)
			.at(-1)?.isi ?? 'Kirim pesan baru';
	const selectedName = $derived(
		selected === 'all' ? 'Semua pengguna' : selected ? nameOf(selected) : null
	);
	const roomMessages = $derived(
		messages.filter(
			(message) =>
				selected === 'all' ||
				(message.pengirimId === data.currentUserId && message.penerimaId === selected) ||
				(message.penerimaId === data.currentUserId && message.pengirimId === selected)
		)
	);
	$effect(() => {
		const scrollKey = `${selected}:${roomMessages.length}`;
		void scrollKey;
		void tick().then(() => {
			if (messageList) messageList.scrollTop = messageList.scrollHeight;
		});
	});
	function aktifkanNotifikasi() {
		if (typeof Notification === 'undefined') return;
		void Notification.requestPermission().then(async (permission) => {
			if (permission !== 'granted' || !('serviceWorker' in navigator)) return;
			const registration = await navigator.serviceWorker.register('/service-worker.js');
			const config = await fetch('/api/pesan/push-config').then((response) => response.json());
			if (!config.enabled) return;
			const keyString = config.publicKey.replace(/-/g, '+').replace(/_/g, '/');
			const key = Uint8Array.from(
				atob(keyString.padEnd(Math.ceil(keyString.length / 4) * 4, '=')),
				(char) => char.charCodeAt(0)
			);
			const subscription =
				(await registration.pushManager.getSubscription()) ??
				(await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: key
				}));
			await fetch('/api/pesan/push-subscription', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(subscription)
			});
		});
	}
	function tutupDropdownNavbar() {
		(document.activeElement as HTMLElement | null)?.blur();
	}
	function slugUsername(username: string) {
		return username
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
	}
	function bukaPercakapan(event: MouseEvent, username: string) {
		event.preventDefault();
		event.stopPropagation();
		tutupDropdownNavbar();
		void goto(resolve('/pesan/[username]', { username: slugUsername(username) }), {
			noScroll: true,
			keepFocus: false
		});
	}
	function siapkanPercakapan(username: string) {
		void preloadData(`/pesan/${slugUsername(username)}`);
	}
	function kirimDenganEnter(event: KeyboardEvent) {
		if (
			event.key !== 'Enter' ||
			event.shiftKey ||
			/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
		)
			return;
		event.preventDefault();
		(event.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
	}
</script>

<svelte:head><title>Pesan dan Notifikasi</title></svelte:head>
<div
	class="flex h-[calc(100dvh-10.2rem)] min-h-0 flex-col gap-4 lg:h-[calc(100dvh-6.6rem)] lg:flex-row"
>
	<aside
		class="card bg-base-100 h-full overflow-hidden rounded-lg border border-none p-4 shadow-md lg:w-72"
	>
		<div class="flex min-h-0 flex-col lg:h-full">
			<div class="mb-4 flex items-start justify-between gap-3">
				<div>
					<h1 class="text-xl font-bold">Pesan</h1>
					<p class="text-base-content/80 mt-1 text-sm">Percakapan Anda</p>
				</div>
				<button
					class="btn btn-ghost btn-square btn-sm shadow-none"
					onclick={aktifkanNotifikasi}
					aria-label="Aktifkan notifikasi"
					title="Aktifkan notifikasi"><Icon name="bell" class="h-5 w-5" /></button
				>
			</div>
			<div class="min-h-0 flex-1 space-y-1 overflow-y-auto">
				{#each users as user (user.id)}
					{#if user.id !== data.currentUserId}
						<a
							class="btn btn-ghost h-auto min-h-12 w-full justify-start px-2 py-2 text-left"
							onclick={(event) => bukaPercakapan(event, user.username)}
							onpointerdown={() => siapkanPercakapan(user.username)}
							href={resolve(
								// Dynamic username route; the generated route type cannot infer this value.
								'/pesan/[username]',
								{ username: slugUsername(user.username) }
							)}
						>
							<div class="avatar indicator mr-2">
								<span
									class="indicator-item status status-success -translate-x-1"
									class:hidden={!user.online}
								></span>
								<div class="w-10 rounded-full bg-base-300">
									{#if user.fotoUrl}<img src={user.fotoUrl} alt="" />{:else}<Icon
											name="user"
											class="m-2 text-2xl"
										/>{/if}
								</div>
							</div>
							<span class="min-w-0 flex-1"
								><strong class="block truncate">{user.namaLengkap || user.username}</strong><small
									class="block truncate text-base-content/60">{lastMessage(user.id)}</small
								></span
							>
							{#if unreadCount(user.id) > 0}<span class="badge badge-primary badge-sm shrink-0"
									>{unreadCount(user.id)}</span
								>{/if}
						</a>
					{/if}
				{/each}
			</div>
		</div>
	</aside>
	<main
		class="card bg-base-100 hidden h-full min-h-0 flex-1 overflow-hidden rounded-lg border border-none p-4 shadow-md lg:block"
	>
		<div class="flex min-h-0 flex-1 flex-col">
			<div class="mb-4 flex items-center">
				{#if selectedName}
					{@const selectedUser = users.find((user) => user.id === selected)}
					<div class="avatar indicator mr-3">
						<span
							class="indicator-item status status-success -translate-x-1"
							class:hidden={!selectedUser?.online}
						></span>
						<div class="w-10 rounded-full bg-base-300">
							{#if selectedUser?.fotoUrl}<img src={selectedUser.fotoUrl} alt="" />{:else}<Icon
									name="user"
									class="m-2 text-2xl"
								/>{/if}
						</div>
					</div>
					<h2 class="text-lg font-semibold">{selectedName}</h2>
				{:else}<h2 class="text-lg font-semibold">Pilih percakapan</h2>{/if}
			</div>
			<div bind:this={messageList} class="flex-1 space-y-3 overflow-y-auto rounded-box p-4">
				{#if !selected}<div
						class="flex h-full flex-1 items-center justify-center text-center opacity-60"
					>
						Pilih percakapan untuk mulai berkirim pesan.
					</div>
				{:else if roomMessages.length === 0}<div
						class="flex h-full items-center justify-center text-center opacity-60"
					>
						Belum ada pesan. Mulai percakapan ini.
					</div>{/if}
				{#each roomMessages as message (message.id)}
					<div
						class={message.pengirimId === data.currentUserId ? 'chat chat-end' : 'chat chat-start'}
					>
						<div class="chat-bubble">
							<div class="whitespace-pre-wrap break-words">{message.isi}</div>
							<div
								class:text-right={message.pengirimId === data.currentUserId}
								class="mt-1 text-left text-[10px] leading-none opacity-60"
							>
								{new Date(message.createdAt).toLocaleString('id-ID')}
							</div>
						</div>
					</div>
				{/each}
			</div>
			{#if selected}
				<form method="POST" action="?/kirim" class="mt-4 flex flex-col gap-2 sm:flex-row">
					<input type="hidden" name="penerimaId" value={selected} />
					<textarea
						name="isi"
						onkeydown={kirimDenganEnter}
						class="textarea bg-base-200 dark:bg-base-300 min-h-12 max-h-32 min-w-0 flex-1 resize-y dark:border-none"
						placeholder="Tulis pesan..."
						required
						rows="1"></textarea>
					<button class="btn btn-primary"><Icon name="telegram" />Kirim</button>
				</form>
			{/if}
			{#if form?.error}<p class="text-error">{form.error}</p>{/if}
		</div>
	</main>
</div>
