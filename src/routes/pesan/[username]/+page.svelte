<script lang="ts">
	import { tick } from 'svelte';
	import { onMount } from 'svelte';
	import { goto, invalidate, preloadData } from '$app/navigation';
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/icon.svelte';
	import { showModal } from '$lib/components/global-modal.svelte';

	let { data, form } = $props();
	let selected = $derived<number | 'all' | null>(data.selectedUserId ?? null);
	let messageList: HTMLDivElement;
	let chatCard: HTMLElement;
	let messageCount = $state(0);
	let isInitialMessageLoad = $state(true);
	let contextMenu = $state<{
		x: number;
		y: number;
		message: (typeof data.messages)[number];
	} | null>(null);
	let forwardMessage = $state<(typeof data.messages)[number] | null>(null);
	let forwardRecipient = $state('');
	let editingMessage = $state<(typeof data.messages)[number] | null>(null);
	let replyToId = $state<number | null>(null);
	let mediaPreview = $state<File | null>(null);
	let sendingMessage = $state<{ text: string; mediaName: string | null } | null>(null);
	let openedImage = $state<{ url: string; name: string } | null>(null);
	let swipeStartX = $state<number | null>(null);
	let swipeOffset = $state(0);
	let swipingMessageId = $state<number | null>(null);

	onMount(() => {
		const focusComposer = () => {
			if (window.matchMedia('(max-width: 1023px)').matches) return;
			window.setTimeout(() => {
				document.querySelector<HTMLTextAreaElement>('textarea[name="isi"]')?.focus();
			}, 0);
		};
		focusComposer();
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
		void selected;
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
		if (contextMenu?.message.id === message.id) {
			contextMenu = null;
			return;
		}
		const card = messageList.getBoundingClientRect();
		const target = event.currentTarget as HTMLElement;
		const bubble = (target.querySelector('.chat-bubble') ?? target).getBoundingClientRect();
		const menuWidth = 112;
		// Five compact menu items plus the container padding. Keep this close to
		// the bubble while reserving enough room inside the message list.
		const menuHeight = 176;
		const gap = 8;
		const x = Math.max(card.left + 8, Math.min(bubble.left, card.right - menuWidth - 8));
		const y = Math.max(card.top + 8, Math.min(bubble.bottom + gap, card.bottom - menuHeight - 8));
		contextMenu = {
			x,
			y,
			message
		};
	}
	function bukaMenuMobile(event: MouseEvent, message: (typeof data.messages)[number]) {
		if (window.matchMedia('(pointer: coarse)').matches) bukaMenu(event, message);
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
	function editPesan(message: (typeof data.messages)[number]) {
		editingMessage = message;
		contextMenu = null;
	}
	function hapusPesan(message: (typeof data.messages)[number]) {
		contextMenu = null;
		showModal({
			title: 'Hapus pesan',
			body: 'Pesan ini akan dihapus dan tidak dapat dikembalikan.',
			onPositive: {
				label: 'Hapus',
				icon: 'del',
				action: async ({ close }) => {
					const body = new FormData();
					body.set('messageId', String(message.id));
					await fetch('?/hapus', { method: 'POST', body });
					await invalidate('app:pesan');
					close();
				}
			},
			onNegative: { label: 'Batal', icon: 'close' }
		});
	}
	function messageParts(message: (typeof data.messages)[number]) {
		const quotedMessage = message.replyToId
			? messages.find((item) => item.id === message.replyToId)
			: null;
		return { quote: quotedMessage?.isi ?? null, text: message.isi };
	}
	function mediaUrl(message: (typeof data.messages)[number]) {
		return message.mediaPath ? `/api/pesan/media/${message.mediaPath}` : '';
	}
	function formatTanggal(value: string | null) {
		if (!value) return '';
		return new Date(value).toLocaleString('id-ID', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
	}
	function fokusInputPesan() {
		if (window.matchMedia('(max-width: 1023px)').matches) return;
		window.setTimeout(() => {
			document.querySelector<HTMLTextAreaElement>('textarea[name="isi"]')?.focus();
		}, 0);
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
				{#if sendingMessage}
					<div class="chat chat-end">
						<div class="chat-bubble flex flex-col gap-2 p-2 opacity-75">
							{#if sendingMessage.mediaName}<div class="rounded-sm bg-black/10 px-2 py-1 text-sm">
									{sendingMessage.mediaName}
								</div>{/if}
							{#if sendingMessage.text}<div class="px-2 whitespace-pre-wrap break-words text-sm">
									{sendingMessage.text}
								</div>{/if}
							<div class="px-2 text-[10px] italic opacity-70">Mengirim...</div>
						</div>
					</div>
				{/if}
			</div>
		</div>
	</aside>
	<main
		bind:this={chatCard}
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
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<div
						role="button"
						tabindex="0"
						data-message-id={message.id}
						class={message.pengirimId === data.currentUserId ? 'chat chat-end' : 'chat chat-start'}
						onclick={(event) => bukaMenuMobile(event, message)}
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
							{#if message.mediaPath}
								{#if message.mediaMime?.startsWith('image/')}
									<button
										type="button"
										class="block max-w-sm cursor-pointer overflow-hidden rounded-sm"
										onclick={(event) => {
											event.stopPropagation();
											openedImage = { url: mediaUrl(message), name: message.mediaName ?? 'gambar' };
										}}
										aria-label="Buka gambar"
									>
										<img
											src={mediaUrl(message)}
											alt={message.mediaName ?? 'Media'}
											class="max-h-96 w-full object-contain"
											loading="lazy"
										/>
									</button>
								{:else if message.mediaMime?.startsWith('video/')}
									<video
										class="max-h-96 w-full max-w-sm rounded-sm"
										controls
										preload="metadata"
										onclick={(event) => event.stopPropagation()}
									>
										<source src={mediaUrl(message)} type={message.mediaMime} />
										Browser Anda tidak mendukung pemutaran video.
									</video>
								{:else}<a
										class="rounded-sm bg-black/10 p-2 text-left text-sm opacity-80 dark:bg-black/30"
										href={mediaUrl(message)}
										target="_blank"
										rel="noreferrer">{message.mediaName ?? 'Buka media'}</a
									>{/if}
							{/if}
							{#if parts.quote}
								<button
									type="button"
									class="w-full cursor-pointer overflow-hidden rounded-sm border-l-4 border-current/40 bg-black/10 dark:bg-black/30 p-2 text-left text-sm opacity-80"
									onclick={(event) => {
										event.stopPropagation();
										jumpToQuote(message.replyToId);
									}}
									><span
										class="block overflow-hidden leading-5"
										style="display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; max-height: 2.5rem;"
										>{parts.quote}</span
									></button
								>
							{/if}
							<div class="px-2 whitespace-pre-wrap break-words text-sm">{parts.text}</div>
							<div
								class={`flex items-center gap-2 px-2 text-[10px] leading-none opacity-60 ${
									message.pengirimId === data.currentUserId ? 'justify-end' : 'justify-start'
								}`}
							>
								{#if message.updatedAt && message.pengirimId === data.currentUserId}
									<span class="italic">edited</span>
								{/if}
								{formatTanggal(message.updatedAt ?? message.createdAt)}
								{#if message.updatedAt && message.pengirimId !== data.currentUserId}
									<span class="italic">edited</span>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
			<form
				method="POST"
				action="?/kirim"
				enctype="multipart/form-data"
				onsubmit={(event) => {
					if (sendingMessage) event.preventDefault();
				}}
				use:enhance={({ formData }) => {
					if (sendingMessage) return;
					sendingMessage = {
						text: String(formData.get('isi') ?? '').trim(),
						mediaName:
							formData.get('media') instanceof File && (formData.get('media') as File).size > 0
								? (formData.get('media') as File).name
								: null
					};
					return async ({ result, update }) => {
						const success = result.type === 'success';
						await update({ reset: success, invalidateAll: false });
						if (!success) {
							sendingMessage = null;
							return;
						}
						sendingMessage = null;
						await invalidate('app:pesan');
						replyToId = null;
						mediaPreview = null;
						await tick();
						if (messageList) messageList.scrollTop = 0;
						fokusInputPesan();
					};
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
					{#if mediaPreview}
						<div
							class="flex items-center gap-2 rounded-box border border-primary bg-base-200 px-3 py-2 text-sm"
						>
							<span class="min-w-0 flex-1 truncate">{mediaPreview.name}</span>
							<button
								type="button"
								class="btn btn-ghost btn-square btn-xs"
								aria-label="Hapus media"
								onclick={() => (mediaPreview = null)}><Icon name="close" /></button
							>
						</div>
					{/if}
					<div class="flex items-center gap-2">
						<label class="btn btn-ghost btn-square" title="Tambah media">
							<input
								class="hidden"
								type="file"
								name="media"
								accept="image/*,video/mp4,audio/mpeg,application/pdf"
								onchange={(event) =>
									(mediaPreview = (event.currentTarget as HTMLInputElement).files?.[0] ?? null)}
							/>
							<Icon name="paperclip" />
						</label>
						<textarea
							name="isi"
							onkeydown={kirimDenganEnter}
							class="textarea bg-base-200 dark:bg-base-300 h-12 min-h-12 max-h-32 w-full resize-y dark:border-none"
							placeholder={selected ? 'Tulis pesan...' : 'Pilih percakapan terlebih dahulu'}
							disabled={selected === null}
							rows="1"></textarea>
						<button
							class="btn btn-primary btn-square shadow-none shrink-0"
							disabled={selected === null || sendingMessage !== null}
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
{#if openedImage}
	<div class="modal modal-open" role="dialog" aria-modal="true" aria-label="Pratinjau gambar">
		<div class="modal-box flex w-fit max-w-[95vw] flex-col gap-4 p-3">
			<img
				src={openedImage.url}
				alt={openedImage.name}
				class="max-h-[75vh] max-w-[90vw] object-contain rounded-sm"
			/>
			<div class="flex justify-end gap-2">
				<button type="button" class="btn btn-ghost btn-sm" onclick={() => (openedImage = null)}
					>Tutup</button
				>
				<a
					class="btn btn-primary btn-sm shadow-none"
					href={openedImage.url}
					download={openedImage.name}>Unduh</a
				>
			</div>
		</div>
		<button
			type="button"
			class="modal-backdrop"
			aria-label="Tutup pratinjau"
			onclick={() => (openedImage = null)}
		></button>
	</div>
{/if}
{#if contextMenu}
	<!-- svelte-ignore a11y_no_static_element_interactions a11y_click_events_have_key_events a11y_interactive_supports_focus a11y_click_events_have_key_events -->
	<div
		class="fixed z-50 flex w-max flex-col rounded-box border border-base-300 bg-base-100 p-1 shadow-xl"
		style={`left:${contextMenu.x}px;top:${contextMenu.y}px`}
		role="menu"
		tabindex="-1"
		onclick={(event) => event.stopPropagation()}
		onkeydown={() => {}}
		oncontextmenu={(event) => event.stopPropagation()}
	>
		<button
			class="btn btn-ghost btn-sm justify-start whitespace-nowrap text-left"
			onclick={() => balasPesan(contextMenu!.message)}>Balas</button
		>
		<button
			class="btn btn-ghost btn-sm justify-start whitespace-nowrap text-left"
			onclick={() => salinPesan(contextMenu!.message)}>Copy</button
		>
		{#if Number(contextMenu.message.pengirimId) === Number(data.currentUserId)}
			<button
				class="btn btn-ghost btn-sm justify-start whitespace-nowrap text-left"
				onclick={() => editPesan(contextMenu!.message)}>Edit</button
			>
		{/if}
		<button
			class="btn btn-ghost btn-sm justify-start whitespace-nowrap text-left"
			onclick={() => teruskanPesan(contextMenu!.message)}>Forward</button
		>
		{#if Number(contextMenu.message.pengirimId) === Number(data.currentUserId)}
			<button
				class="btn btn-ghost btn-sm justify-start whitespace-nowrap text-left text-error"
				onclick={() => hapusPesan(contextMenu!.message)}>Hapus</button
			>
		{/if}
	</div>
{/if}
{#if editingMessage}
	<div class="modal modal-open" role="dialog">
		<div class="modal-box">
			<h3 class="text-lg font-bold">Edit pesan</h3>
			<form
				method="POST"
				action="?/edit"
				use:enhance={() =>
					async ({ update }) => {
						await update({ reset: false, invalidateAll: false });
						await invalidate('app:pesan');
						editingMessage = null;
					}}
			>
				<input type="hidden" name="messageId" value={editingMessage.id} />
				<textarea
					name="isi"
					class="textarea mt-4 h-28 w-full dark:bg-base-300 dark:border-none"
					required>{editingMessage.isi}</textarea
				>
				<div class="modal-action">
					<button type="button" class="btn shadow-none" onclick={() => (editingMessage = null)}
						>Batal</button
					>
					<button class="btn btn-primary shadow-none">Simpan</button>
				</div>
			</form>
		</div>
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
