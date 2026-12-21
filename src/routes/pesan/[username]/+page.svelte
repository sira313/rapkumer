<script lang="ts">
	import { tick } from 'svelte';
	import { onMount } from 'svelte';
	import { goto, invalidate, preloadData, onNavigate } from '$app/navigation';
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/icon.svelte';

	let { data, form } = $props();
	let selected = $derived<number | 'all' | null>(data.selectedUserId ?? null);
	let messageList: HTMLDivElement;
	let messageCount = $state(0);
	let isInitialMessageLoad = $state(true);
	let contextMenu = $state<{
		x: number;
		y: number;
		message: (typeof data.messages)[number];
	} | null>(null);
	let forwardMessage = $state<(typeof data.messages)[number] | null>(null);
	let forwardRecipient = $state('');
	let replyToId = $state<number | null>(null);
	let swipeStartX = $state<number | null>(null);
	let swipeOffset = $state(0);
	let swipingMessageId = $state<number | null>(null);

	onMount(() => {
		let navigating = false;
		onNavigate(() => {
			navigating = true;
		});
		const refreshChat = window.setInterval(() => {
			if (navigating) return;
			void invalidate('app:pesan');
		}, 3000);
		return () => {
			window.clearInterval(refreshChat);
		};
	});
	let messages = $derived(data.messages ?? []);
	const replyMessage = $derived(
		replyToId ? (messages.find((message) => message.id === replyToId) ?? null) : null
	);
	let users = $derived(data.users ?? []);
	const nameOf = (id: number) =>
		users.find((u) => u.id === id)?.namaLengkap ||
		users.find((u) => u.id === id)?.username ||
		'Pengguna';
	const lastMessage = (userId: number) =>
		messages
			.filter((message) => message.pengirimId === userId || message.penerimaId === userId)
			.at(-1)?.isi ?? 'Kirim pesan baru';
	const selectedName = $derived(
		selected === 'all' ? 'Semua pengguna' : selected ? nameOf(selected) : null
	);
	const roomMessages = $derived(
		messages
			.filter(
				(message) =>
					selected === 'all' ||
					(message.pengirimId === data.currentUserId && message.penerimaId === selected) ||
					(message.penerimaId === data.currentUserId && message.pengirimId === selected)
			)
			.reverse()
	);
	$effect(() => {
		selected;
		const hasNewMessage = roomMessages.length > messageCount;
		messageCount = roomMessages.length;
		if (!isInitialMessageLoad && !hasNewMessage) return;
		isInitialMessageLoad = false;
		void tick().then(() => {
			if (messageList) messageList.scrollTop = 0;
		});
	});
	function aktifkanNotifikasi() {
		if (typeof Notification !== 'undefined') Notification.requestPermission();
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
		const target = `/pesan/${slugUsername(username)}`;
		void goto(target, { noScroll: true, keepFocus: false });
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
	function bukaMenu(event: MouseEvent, message: (typeof data.messages)[number]) {
		event.preventDefault();
		event.stopPropagation();
		contextMenu = {
			x: Math.min(event.clientX, window.innerWidth - 190),
			y: Math.min(event.clientY, window.innerHeight - 150),
			message
		};
	}
	function balasPesan(message: (typeof data.messages)[number]) {
		const textarea = document.querySelector<HTMLTextAreaElement>('textarea[name="isi"]');
		if (textarea) {
			textarea.focus();
		}
		replyToId = message.id;
		window.dispatchEvent(new CustomEvent('rapkumer:reply-state', { detail: true }));
		contextMenu = null;
	}
	function batalBalas() {
		replyToId = null;
		window.dispatchEvent(new CustomEvent('rapkumer:reply-state', { detail: false }));
	}
	function mulaiGeser(event: TouchEvent) {
		const messageId = Number((event.currentTarget as HTMLElement).dataset.messageId);
		swipingMessageId = messageId || null;
		swipeStartX = event.touches[0]?.clientX ?? null;
		swipeOffset = 0;
	}
	function geserBubble(event: TouchEvent) {
		if (swipeStartX === null) return;
		const distance = (event.touches[0]?.clientX ?? swipeStartX) - swipeStartX;
		if (distance > 0) swipeOffset = Math.min(distance, 72);
	}
	function selesaiGeser(message: (typeof data.messages)[number]) {
		if (swipeOffset >= 48) balasPesan(message);
		swipeStartX = null;
		swipeOffset = 0;
		swipingMessageId = null;
	}
	async function salinPesan(message: (typeof data.messages)[number]) {
		await navigator.clipboard.writeText(message.isi);
		contextMenu = null;
	}
	function teruskanPesan(message: (typeof data.messages)[number]) {
		forwardMessage = message;
		forwardRecipient = '';
		contextMenu = null;
	}
	function messageParts(message: (typeof data.messages)[number]) {
		const quotedMessage = message.replyToId
			? messages.find((item) => item.id === message.replyToId)
			: null;
		return { quote: quotedMessage?.isi ?? null, text: message.isi };
	}
	function jumpToQuote(replyId: number | null) {
		const targetId = replyId;
		if (!targetId) return;
		const target = document.querySelector<HTMLElement>(`[data-message-id="${targetId}"]`);
		if (!target) return;
		target.scrollIntoView({ behavior: 'smooth', block: 'center' });
		target.classList.add(
			'rounded-box',
			'bg-primary/15',
			'ring-2',
			'ring-primary',
			'transition-colors'
		);
		window.setTimeout(
			() => target.classList.remove('rounded-box', 'bg-primary/15', 'ring-2', 'ring-primary'),
			1200
		);
	}
</script>

<svelte:window onclick={() => (contextMenu = null)} oncontextmenu={() => (contextMenu = null)} />

<svelte:head><title>Pesan dan Notifikasi</title></svelte:head>
<div
	class="flex h-[calc(100dvh-10.2rem)] min-h-0 flex-col gap-4 lg:h-[calc(100dvh-6.6rem)] lg:flex-row"
>
	<aside
		class="card bg-base-100 hidden h-full overflow-hidden rounded-lg border border-none p-4 shadow-md lg:block lg:w-72"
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
							class:btn-active={selected === user.id}
							onclick={(event) => bukaPercakapan(event, user.username)}
							onpointerdown={() => siapkanPercakapan(user.username)}
							href={`/pesan/${user.username
								.toLowerCase()
								.replace(/[^a-z0-9]+/g, '-')
								.replace(/^-|-$/g, '')}`}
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
							{#if messages.filter((message) => message.pengirimId === user.id && message.penerimaId === data.currentUserId && !message.dibaca).length > 0}<span
									class="badge badge-primary badge-sm shrink-0"
									>{messages.filter(
										(message) =>
											message.pengirimId === user.id &&
											message.penerimaId === data.currentUserId &&
											!message.dibaca
									).length}</span
								>{/if}
						</a>
					{/if}
				{/each}
			</div>
		</div>
	</aside>
	<main
		class="card bg-base-100 h-full min-h-0 overflow-hidden rounded-lg border border-none p-4 shadow-md flex-1"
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
			<div
				bind:this={messageList}
				class="flex flex-1 flex-col-reverse space-y-3 overflow-y-auto rounded-box p-4"
			>
				{#if !selected}<div class="flex h-full items-center justify-center text-center opacity-60">
						Pilih percakapan untuk mulai berkirim pesan.
					</div>
				{:else if roomMessages.length === 0}<div
						class="flex h-full items-center justify-center text-center opacity-60"
					>
						Belum ada pesan. Mulai percakapan ini.
					</div>{/if}
				{#each roomMessages as message (message.id)}
					{@const parts = messageParts(message)}
					<div
						role="button"
						tabindex="0"
						data-message-id={message.id}
						class={message.pengirimId === data.currentUserId ? 'chat chat-end' : 'chat chat-start'}
						oncontextmenu={(event) => bukaMenu(event, message)}
						ontouchstart={mulaiGeser}
						ontouchmove={geserBubble}
						ontouchend={() => selesaiGeser(message)}
					>
						<div
							class="chat-bubble flex flex-col gap-2 p-2 transition-transform"
							style:transform={swipingMessageId === message.id
								? `translateX(${swipeOffset}px)`
								: undefined}
						>
							{#if parts.quote}
								<button
									type="button"
									class="w-full cursor-pointer overflow-hidden rounded-sm border-l-4 border-current/40 bg-black/10 dark:bg-black/30 p-2 text-left text-sm opacity-80"
									onclick={() => jumpToQuote(message.replyToId)}
									><span
										class="block overflow-hidden leading-5"
										style="display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; max-height: 2.5rem;"
										>{parts.quote}</span
									></button
								>
							{/if}
							<div class="px-2 whitespace-pre-wrap break-words text-sm">{parts.text}</div>
							<div
								class:text-right={message.pengirimId === data.currentUserId}
								class="px-2 text-left text-[10px] leading-none opacity-60"
							>
								{new Date(message.createdAt).toLocaleString('id-ID')}
							</div>
						</div>
					</div>
				{/each}
			</div>
			<form
				method="POST"
				action="?/kirim"
				use:enhance={() =>
					async ({ update }) => {
						await update({ reset: true, invalidateAll: false });
						await invalidate('app:pesan');
						replyToId = null;
						await tick();
						if (messageList) messageList.scrollTop = 0;
					}}
				class="mt-4 flex w-full flex-col items-end gap-2 sm:flex-row sm:items-center"
			>
				<input type="hidden" name="penerimaId" value={selected ?? ''} />
				<input type="hidden" name="replyToId" value={replyToId ?? ''} />
				<div class="flex w-full min-w-0 flex-1 flex-col gap-2">
					{#if replyMessage}
						<div
							class="flex items-start gap-2 rounded-box border-l-4 border-primary bg-base-200 px-3 py-2 text-sm dark:bg-base-300"
						>
							<div class="min-w-0 flex-1">
								<div class="font-semibold text-primary">Membalas pesan</div>
								<div
									class="line-clamp-2 max-h-10 overflow-hidden whitespace-pre-wrap text-base-content/70"
								>
									{replyMessage.isi}
								</div>
							</div>
							<button
								type="button"
								class="btn btn-ghost btn-xs btn-square shrink-0"
								aria-label="Batalkan balasan"
								onclick={batalBalas}><Icon name="close" /></button
							>
						</div>
					{/if}
					<div class="flex items-center gap-2">
						<textarea
							name="isi"
							onkeydown={kirimDenganEnter}
							class="textarea bg-base-200 dark:bg-base-300 h-12 min-h-12 max-h-32 w-full resize-y dark:border-none"
							placeholder={selected ? 'Tulis pesan...' : 'Pilih percakapan terlebih dahulu'}
							required
							disabled={selected === null}
							rows="1"></textarea>
						<button
							class="btn btn-primary btn-square shadow-none shrink-0"
							disabled={selected === null}
							aria-label="Kirim pesan"
							title="Kirim pesan"><Icon name="telegram" /></button
						>
					</div>
				</div>
			</form>
			{#if form?.error}<p class="text-error">{form.error}</p>{/if}
		</div>
	</main>
</div>
{#if contextMenu}
	<!-- svelte-ignore a11y_no_static_element_interactions a11y_click_events_have_key_events a11y_interactive_supports_focus a11y_click_events_have_key_events -->
	<div
		class="fixed z-50 min-w-44 rounded-box border border-base-300 bg-base-100 p-1 shadow-xl"
		style={`left:${contextMenu.x}px;top:${contextMenu.y}px`}
		role="menu"
		tabindex="-1"
		onclick={(event) => event.stopPropagation()}
		onkeydown={() => {}}
		oncontextmenu={(event) => event.stopPropagation()}
	>
		<button
			class="btn btn-ghost btn-sm w-full justify-start"
			onclick={() => balasPesan(contextMenu!.message)}>Balas</button
		>
		<button
			class="btn btn-ghost btn-sm w-full justify-start"
			onclick={() => salinPesan(contextMenu!.message)}>Copy</button
		>
		<button
			class="btn btn-ghost btn-sm w-full justify-start"
			onclick={() => teruskanPesan(contextMenu!.message)}>Forward</button
		>
	</div>
{/if}
{#if forwardMessage}
	<div class="modal modal-open" role="dialog">
		<div class="modal-box">
			<h3 class="text-lg font-bold">Forward pesan</h3>
			<p class="my-3 rounded-box bg-base-200 p-3 text-sm whitespace-pre-wrap">
				{forwardMessage.isi}
			</p>
			<select
				class="select bg-base-200 dark:bg-base-300 w-full dark:border-none"
				bind:value={forwardRecipient}
			>
				<option value="">Pilih penerima</option>
				{#each users.filter((user) => user.id !== data.currentUserId) as user (user.id)}
					<option value={user.id}>{user.namaLengkap || user.username}</option>
				{/each}
			</select>
			<form
				method="POST"
				action="?/kirim"
				class="modal-action"
				use:enhance={() =>
					async ({ update }) => {
						await update({ reset: true, invalidateAll: false });
						await invalidate('app:pesan');
						forwardMessage = null;
						await tick();
						if (messageList) messageList.scrollTop = 0;
					}}
			>
				<input type="hidden" name="penerimaId" value={forwardRecipient} />
				<input type="hidden" name="isi" value={forwardMessage.isi} />
				<button type="button" class="btn" onclick={() => (forwardMessage = null)}>Batal</button
				><button class="btn btn-primary" disabled={!forwardRecipient}>Teruskan</button>
			</form>
		</div>
	</div>
{/if}
