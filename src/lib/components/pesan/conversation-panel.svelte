<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { browser } from '$app/environment';
	import { tick } from 'svelte';
	import { onMount } from 'svelte';
	import Icon from '$lib/components/icon.svelte';
	import { showModal } from '$lib/components/global-modal.svelte';
	import { updateMessageNotifications } from '$lib/stores/message-notifications.svelte';

	let {
		users = [],
		messages = [],
		currentUserId,
		mobileBack = false
	}: { users?: any[]; messages?: any[]; currentUserId?: number; mobileBack?: boolean } = $props();
	const selectedConversationKey = 'rapkumer:selected-conversation';
	const savedConversationId = browser ? Number(sessionStorage.getItem(selectedConversationKey)) : 0;
	let selectedId = $state<number | null>(savedConversationId || null);
	let draft = $state('');
	let sending = $state(false);
	let replyToId = $state<number | null>(null);
	let mediaFile = $state<File | null>(null);
	let contextMenu = $state<{ x: number; y: number; message: any } | null>(null);
	let editingMessage = $state<any | null>(null);
	let swipeStartX = $state<number | null>(null);
	let swipeStartY = $state<number | null>(null);
	let swipeOffset = $state(0);
	let swipingMessageId = $state<number | null>(null);
	let swipeCancelled = $state(false);
	let previousMessageCount = $state(0);
	let hydrated = $state(false);
	let messageListElement = $state<HTMLElement | null>(null);
	let composerElement = $state<HTMLElement | null>(null);
	let panelElement = $state<HTMLElement | null>(null);
	let floatingDate = $state('');
	let messagesCanScroll = $state(false);
	let floatingDateTimer: ReturnType<typeof setTimeout> | undefined;
	let selectingConversations = $state(false);
	let selectedConversationIds = $state<number[]>([]);

	const selectedUser = $derived(users.find((user) => user.id === selectedId) ?? null);
	const selectedMessages = $derived(
		messages
			.filter(
				(message) =>
					selectedId !== null &&
					((message.pengirimId === currentUserId && message.penerimaId === selectedId) ||
						(message.penerimaId === currentUserId && message.pengirimId === selectedId))
			)
			.slice()
			.reverse()
	);
	const slug = (value: string) =>
		value
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
	const lastMessage = (id: number) =>
		messages.filter((m) => m.pengirimId === id || m.penerimaId === id).at(-1)?.isi ??
		'Kirim pesan baru';
	const unread = (id: number) =>
		messages.filter((m) => m.pengirimId === id && m.penerimaId === currentUserId && !m.dibaca)
			.length;
	const replyMessage = $derived(
		replyToId ? (messages.find((message) => message.id === replyToId) ?? null) : null
	);

	onMount(() => {
		const handleOutsideComposerPointer = (event: PointerEvent) => {
			const target = event.target instanceof Element ? event.target : null;
			if (target?.closest('[data-conversation-composer]')) return;
		};
		document.addEventListener('pointerdown', handleOutsideComposerPointer, true);
		const handleMobileBack = (event: Event) => {
			const detail = (event as CustomEvent<{ handled: boolean }>).detail;
			if (selectedId === null) return;
			kembali();
			detail.handled = true;
		};
		const handleNotificationOpen = (event: Event) => {
			const id = Number((event as CustomEvent<{ userId: number }>).detail?.userId);
			if (id && users.some((user) => user.id === id)) bukaChat(id);
		};
		if (mobileBack) window.addEventListener('rapkumer:mobile-chat-back', handleMobileBack);
		window.addEventListener('rapkumer:open-conversation', handleNotificationOpen);
		const savedId = Number(sessionStorage.getItem(selectedConversationKey));
		const requestedId = Number(page.url.searchParams.get('openConversation'));
		const initialId = requestedId || savedId;
		if (initialId && users.some((user) => user.id === initialId)) {
			selectedId = initialId;
			sessionStorage.setItem(selectedConversationKey, String(initialId));
		} else if (savedId) {
			sessionStorage.removeItem(selectedConversationKey);
		}
		hydrated = true;
		if (!initialId || !users.some((user) => user.id === initialId)) return;
		void fetch('/api/pesan/mark-read', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ userId: initialId })
		})
			.then(() => invalidate('app:pesan'))
			.catch(() => undefined);
		return () => {
			document.removeEventListener('pointerdown', handleOutsideComposerPointer, true);
			if (mobileBack) window.removeEventListener('rapkumer:mobile-chat-back', handleMobileBack);
			window.removeEventListener('rapkumer:open-conversation', handleNotificationOpen);
		};
	});

	$effect(() => {
		const count = selectedMessages.length;
		refreshMessageScrollState();
		if (count > previousMessageCount) {
			previousMessageCount = count;
			requestAnimationFrame(() => {
				const list = messageListElement;
				if (list) list.scrollTop = 0;
			});
		} else {
			previousMessageCount = count;
		}
	});

	function bukaChat(id: number) {
		selectedId = id;
		sessionStorage.setItem(selectedConversationKey, String(id));
		void tandaiChatDibaca(id);
		fokusInputPesan();
	}

	async function tandaiChatDibaca(id: number) {
		const response = await fetch('/api/pesan/mark-read', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ userId: id })
		});
		if (!response.ok) return;
		const notifications = await fetch('/api/pesan/notifications', { cache: 'no-store' }).then(
			(result) => (result.ok ? result.json() : null)
		);
		if (notifications) updateMessageNotifications(notifications);
		await invalidate('app:pesan');
	}

	function saatComposerFokus() {
		if (selectedId !== null) void tandaiChatDibaca(selectedId);
	}

	function kirimDenganEnter(event: KeyboardEvent) {
		if (
			event.key !== 'Enter' ||
			event.shiftKey ||
			/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
		)
			return;
		event.preventDefault();
		(event.currentTarget as HTMLElement).closest('form')?.requestSubmit();
	}

	function fokusInputPesan() {
		window.setTimeout(() => {
			composerElement?.focus();
		}, 0);
	}
	function sesuaikanTinggiComposer(event: Event) {
		const element = event.currentTarget as HTMLElement;
		draft = element.innerText.replace(/\u00a0/g, '');
		element.style.height = 'auto';
		element.style.height = `${Math.min(element.scrollHeight, 120)}px`;
		element.style.overflowY = element.scrollHeight > 120 ? 'auto' : 'hidden';
	}

	function resetTinggiComposer() {
		if (!composerElement) return;
		// The composer is intentionally contenteditable; clear its browser-managed text node.
		// eslint-disable-next-line svelte/no-dom-manipulating
		composerElement.innerHTML = '';
		composerElement.style.height = 'auto';
		composerElement.style.height = `${composerElement.offsetHeight}px`;
		composerElement.style.overflowY = 'hidden';
	}
	function kembali() {
		selectedId = null;
		sessionStorage.removeItem(selectedConversationKey);
		draft = '';
	}
	function toggleConversationSelection(id: number) {
		selectedConversationIds = selectedConversationIds.includes(id)
			? selectedConversationIds.filter((item) => item !== id)
			: [...selectedConversationIds, id];
	}
	function toggleConversationPicker() {
		selectingConversations = !selectingConversations;
		if (!selectingConversations) selectedConversationIds = [];
	}
	function tandaiPercakapanDenganKlikKanan(event: MouseEvent, id: number) {
		event.preventDefault();
		selectingConversations = true;
		toggleConversationSelection(id);
	}
	function hapusPercakapanTerpilih() {
		if (!selectedConversationIds.length) return;
		showModal({
			title: 'Hapus riwayat pesan',
			body: 'Semua pesan dan lampiran dari percakapan terpilih akan dihapus.',
			onPositive: {
				label: 'Hapus',
				icon: 'del',
				action: async ({ close }) => {
					await Promise.all(
						selectedConversationIds.map((userId) =>
							fetch('/api/pesan/clear', {
								method: 'POST',
								headers: { 'content-type': 'application/json' },
								body: JSON.stringify({ userId })
							})
						)
					);
					selectedConversationIds = [];
					selectingConversations = false;
					await invalidate('app:pesan');
					close();
				}
			},
			onNegative: { label: 'Batal', icon: 'close' }
		});
	}

	function parts(message: any) {
		const quote = message.replyToId
			? messages.find((item) => item.id === message.replyToId)?.isi
			: null;
		return { quote, text: message.isi };
	}
	function renderMarkdown(value: string) {
		const escaped = value
			.replaceAll('&', '&amp;')
			.replaceAll('<', '&lt;')
			.replaceAll('>', '&gt;')
			.replaceAll('"', '&quot;')
			.replaceAll("'", '&#39;');
		const tokens: string[] = [];
		const tokenPrefix = '__RAPKUMER_TOKEN_';
		const protect = (html: string) => {
			const token = `${tokenPrefix}${tokens.length}__`;
			tokens.push(html);
			return token;
		};
		let result = escaped.replace(
			/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
			(_, label, url) =>
				protect(
					`<a href="${url}" target="_blank" rel="noreferrer noopener" class="link link-primary">${label}</a>`
				)
		);
		result = result
			.replace(
				/^&gt;\s?(.*)$/g,
				'<blockquote class="border-l-4 border-primary/60 pl-2 italic text-base-content/75">$1</blockquote>'
			)
			.replace(/`([^`\n]+)`/g, (_, text) =>
				protect(`<code class="rounded bg-base-300 px-1 py-0.5 text-xs">${text}</code>`)
			)
			.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
			.replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
			.replace(/\+\+([^+\n]+)\+\+/g, '<u>$1</u>')
			.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
		return result.replace(/__RAPKUMER_TOKEN_(\d+)__/g, (_, index) => tokens[Number(index)]);
	}
	function mediaUrl(message: any) {
		return message.mediaPath ? `/api/pesan/media/${message.mediaPath}` : '';
	}
	function setThumbnailRatio(event: Event) {
		const image = event.currentTarget as HTMLImageElement;
		const thumbnail = image.parentElement;
		if (!thumbnail || !image.naturalWidth || !image.naturalHeight) return;
		const isTallerThanMaximumRatio = image.naturalHeight / image.naturalWidth > 4 / 3;
		thumbnail.classList.toggle('aspect-[3/4]', isTallerThanMaximumRatio);
		thumbnail.classList.toggle('h-auto', !isTallerThanMaximumRatio);
		image.classList.toggle('h-full', isTallerThanMaximumRatio);
		image.classList.toggle('h-auto', !isTallerThanMaximumRatio);
		image.classList.toggle('object-cover', isTallerThanMaximumRatio);
		image.classList.toggle('object-contain', !isTallerThanMaximumRatio);
	}
	function formatChatDate(value: string | Date) {
		return new Date(value).toLocaleDateString('id-ID', {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		});
	}
	function dateKey(value: string | Date) {
		const date = new Date(value);
		return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
	}
	function updateFloatingDate() {
		const list = messageListElement;
		if (!list) return;
		messagesCanScroll = list.scrollHeight > list.clientHeight + 1;
		const top = list.getBoundingClientRect().top + 12;
		const bubbles = [...list.querySelectorAll<HTMLElement>('[data-message-id]')];
		const visible = bubbles
			.map((element) => ({ element, rect: element.getBoundingClientRect() }))
			.filter(({ rect }) => rect.bottom >= top)
			.sort((a, b) => a.rect.top - b.rect.top)
			.at(0);
		floatingDate = visible?.element.dataset.messageDate ?? '';
		if (floatingDateTimer) clearTimeout(floatingDateTimer);
		floatingDateTimer = setTimeout(() => {
			floatingDate = '';
			floatingDateTimer = undefined;
		}, 700);
	}
	function refreshMessageScrollState() {
		requestAnimationFrame(() => updateFloatingDate());
	}
	function bukaMedia(message: any) {
		window.dispatchEvent(
			new CustomEvent('rapkumer:media-preview', {
				detail: {
					url: mediaUrl(message),
					name: message.mediaName ?? (message.mediaMime?.startsWith('image/') ? 'gambar' : 'video'),
					mime: message.mediaMime
				}
			})
		);
	}
	function openMenu(event: MouseEvent, message: any) {
		event.preventDefault();
		event.stopPropagation();
		if (contextMenu) {
			contextMenu = null;
			return;
		}
		const messageElement = event.currentTarget as HTMLElement;
		const card = messageListElement?.getBoundingClientRect();
		const panel = panelElement?.getBoundingClientRect();
		const bubble = (
			messageElement.querySelector('.chat-bubble') ?? messageElement
		).getBoundingClientRect();
		const menuWidth = 112;
		const menuHeight = 176;
		const viewportX = card
			? Math.max(card.left + 8, Math.min(bubble.left, card.right - menuWidth - 8))
			: event.clientX;
		const viewportY = card
			? Math.max(card.top + 8, Math.min(bubble.bottom + 8, card.bottom - menuHeight - 8))
			: event.clientY;
		const x = panel ? viewportX - panel.left : viewportX;
		const y = panel ? viewportY - panel.top : viewportY;
		contextMenu = { x, y, message };
	}
	function bukaMenuMobile(event: MouseEvent, message: any) {
		if (!window.matchMedia('(pointer: coarse)').matches || swipeCancelled) {
			swipeCancelled = false;
			return;
		}
		openMenu(event, message);
	}
	function mulaiGeser(event: TouchEvent, message: any) {
		swipingMessageId = message.id;
		swipeStartX = event.touches[0]?.clientX ?? null;
		swipeStartY = event.touches[0]?.clientY ?? null;
		swipeOffset = 0;
		swipeCancelled = false;
	}
	function geserBubble(event: TouchEvent) {
		if (swipeStartX === null || swipeStartY === null || swipeCancelled) return;
		const touch = event.touches[0];
		if (!touch) return;
		const dx = touch.clientX - swipeStartX;
		const dy = touch.clientY - swipeStartY;
		if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
			swipeCancelled = true;
			swipeOffset = 0;
			return;
		}
		if (dx > 8) swipeOffset = Math.min(dx, 72);
	}
	function selesaiGeser(message: any) {
		if (!swipeCancelled && swipeOffset >= 56) balas(message);
		swipeStartX = null;
		swipeStartY = null;
		swipeOffset = 0;
		swipingMessageId = null;
		if (swipeCancelled) window.setTimeout(() => (swipeCancelled = false), 0);
	}
	function tutupMenuSaatScroll() {
		if (contextMenu) contextMenu = null;
	}
	function jumpToQuote(id: number | null) {
		if (!id) return;
		const target = document.querySelector<HTMLElement>(`[data-message-id="${id}"]`);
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
	function balas(message: any) {
		replyToId = message.id;
		contextMenu = null;
		fokusInputPesan();
	}
	async function salin(message: any) {
		await navigator.clipboard.writeText(message.isi);
		contextMenu = null;
	}
	function actionUrl(action: string) {
		return `/pesan/${slug(selectedUser.username)}?/${action}`;
	}
	function hapus(message: any) {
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
					await fetch(actionUrl('hapus'), { method: 'POST', body });
					await invalidate('app:pesan');
					close();
				}
			},
			onNegative: { label: 'Batal', icon: 'close' }
		});
	}
	function edit(message: any) {
		contextMenu = null;
		editingMessage = message;
		draft = message.isi;
		fokusInputPesan();
	}
	function forward(message: any) {
		contextMenu = null;
		window.dispatchEvent(
			new CustomEvent('rapkumer:message-forward', {
				detail: {
					message,
					users,
					action: `${selectedUser ? `/pesan/${slug(selectedUser.username)}` : ''}?/kirim`
				}
			})
		);
	}
</script>

<section
	bind:this={panelElement}
	class:flex={hydrated}
	class:hidden={!hydrated}
	class="relative h-full min-h-0 flex-col"
>
	<header
		class="border-base-300 sticky top-0 flex w-full shrink-0 items-center gap-2 border-b bg-base-100 p-2 lg:px-0 lg:pt-0 dark:border-none dark:bg-base-200"
	>
		{#if selectedUser}
			<button
				type="button"
				class="btn btn-ghost btn-square btn-sm tooltip relative z-[60] shadow-none"
				data-tip="Kembali"
				aria-label="Kembali ke daftar pesan"
				onclick={kembali}
			>
				<Icon name="left" />
			</button>
			<div class="avatar indicator">
				<span
					class="indicator-item status status-success -translate-x-1"
					class:hidden={!selectedUser.online}
				></span>
				<div class="w-9 rounded-full bg-base-300">
					{#if selectedUser.fotoUrl}<img src={selectedUser.fotoUrl} alt="" />{:else}<Icon
							name="user"
							class="m-2 text-xl"
						/>{/if}
				</div>
			</div>
			<div class="min-w-0 flex-1">
				<h2 class="truncate text-sm font-bold">
					{selectedUser.namaLengkap || selectedUser.username}
				</h2>
				<p class="text-base-content/60 text-xs">Pesan</p>
			</div>
		{:else}
			<div class="flex items-center gap-2 whitespace-nowrap">
				<button
					type="button"
					class="btn btn-ghost btn-square btn-sm"
					onclick={toggleConversationPicker}
					aria-label={selectingConversations ? 'Batal memilih percakapan' : 'Pilih percakapan'}
					><Icon
						name={selectingConversations ? 'close' : 'message-square'}
						class="text-xl"
					/></button
				>
				<h2 class="text-sm font-bold">Daftar pesan</h2>
			</div>
		{/if}
		<div class="flex-1"></div>
		{#if !selectedUser}
			<button
				type="button"
				class="btn btn-ghost btn-square btn-sm tooltip tooltip-left shadow-none"
				data-tip={selectedConversationIds.length ? 'Hapus riwayat pesan' : 'Aktifkan notifikasi'}
				onclick={selectedConversationIds.length
					? hapusPercakapanTerpilih
					: () => void Notification.requestPermission()}
				aria-label={selectedConversationIds.length ? 'Hapus riwayat pesan' : 'Aktifkan notifikasi'}
				><Icon
					name={selectedConversationIds.length ? 'del' : 'bell'}
					class={`text-xl ${selectedConversationIds.length ? 'text-error' : ''}`}
				/></button
			>
		{/if}
	</header>
	{#if selectedUser && floatingDate}<div
			class="pointer-events-none absolute top-[3.75rem] right-0 left-0 z-30 flex justify-center"
		>
			<div class="rounded-full bg-base-300/90 px-3 py-1 text-xs shadow-sm backdrop-blur">
				{floatingDate}
			</div>
		</div>{/if}

	{#if selectedUser}
		<div
			bind:this={messageListElement}
			data-conversation-message-list
			class:brightness-75={editingMessage}
			class="flex min-h-0 flex-1 flex-col-reverse space-y-3 overflow-y-auto bg-base-100 p-4 transition-[filter]"
			role="presentation"
			onclick={() => (contextMenu = null)}
			onscroll={() => {
				tutupMenuSaatScroll();
				updateFloatingDate();
			}}
			ontouchmove={tutupMenuSaatScroll}
			onkeydown={() => {}}
		>
			{#if selectedMessages.length === 0}<div
					class="flex h-full items-center justify-center text-center text-sm opacity-60"
				>
					Belum ada pesan. Mulai percakapan ini.
				</div>{/if}
			{#each selectedMessages as message, index (message.id)}
				{@const messageTime = message.updatedAt ?? message.createdAt}
				{@const nextMessage =
					index + 1 < selectedMessages.length ? selectedMessages[index + 1] : null}
				{@const isFirstVisualMessage =
					!nextMessage ||
					dateKey(nextMessage.updatedAt ?? nextMessage.createdAt) !== dateKey(messageTime)}
				<div
					role="button"
					tabindex="0"
					data-message-id={message.id}
					data-message-date={formatChatDate(messageTime)}
					class={message.pengirimId === currentUserId ? 'chat chat-end' : 'chat chat-start'}
					onclick={(event) => bukaMenuMobile(event, message)}
					onkeydown={() => {}}
					oncontextmenu={(event) => openMenu(event, message)}
					ontouchstart={(event) => mulaiGeser(event, message)}
					ontouchmove={geserBubble}
					ontouchend={() => selesaiGeser(message)}
				>
					<div
						class="chat-bubble flex flex-col gap-2 p-2 transition-transform"
						style:transform={swipingMessageId === message.id
							? `translateX(${swipeOffset}px)`
							: undefined}
					>
						{#if message.mediaPath}{#if message.mediaMime?.startsWith('image/')}<button
									type="button"
									class="block aspect-[3/4] w-full max-w-sm cursor-pointer overflow-hidden rounded-sm"
									onclick={(event) => {
										event.stopPropagation();
										bukaMedia(message);
									}}
									aria-label="Buka gambar"
									oncontextmenu={(event) => openMenu(event, message)}
									><img
										src={mediaUrl(message)}
										alt={message.mediaName ?? 'Media'}
										class="h-full w-full object-cover"
										loading="lazy"
										onload={setThumbnailRatio}
									/></button
								>{:else if message.mediaMime?.startsWith('video/')}<button
									type="button"
									class="block max-w-sm overflow-hidden rounded-sm"
									onclick={(event) => {
										event.stopPropagation();
										bukaMedia(message);
									}}
									aria-label="Buka video"
									oncontextmenu={(event) => openMenu(event, message)}
									><video class="max-h-72 w-full" preload="metadata" muted
										><source src={mediaUrl(message)} type={message.mediaMime} /></video
									></button
								>{:else}<a
									class="rounded-sm bg-black/10 p-2 text-sm"
									href={mediaUrl(message)}
									target="_blank"
									rel="noreferrer"
									oncontextmenu={(event) => openMenu(event, message)}
									>{message.mediaName ?? 'Buka media'}</a
								>{/if}{/if}
						{#if parts(message).quote}<button
								type="button"
								class="w-full cursor-pointer overflow-hidden rounded-sm border-l-4 border-current/40 bg-black/10 p-2 text-left text-sm opacity-80 dark:bg-black/30"
								onclick={(event) => {
									event.stopPropagation();
									jumpToQuote(message.replyToId);
								}}
								><span
									class="block overflow-hidden leading-5"
									style="display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; max-height: 2.5rem;"
									>{parts(message).quote}</span
								></button
							>{/if}
						{#if message.isi}
							{@const textLines = message.isi.split('\n')}
							<div class="px-2 text-left text-sm break-words">
								{#each textLines as line, lineIndex (lineIndex)}
									{#if lineIndex === textLines.length - 1}
										<div class="flex min-w-0 items-end justify-between gap-2">
											<span class="min-w-0 whitespace-pre-wrap break-words"
												>{@html renderMarkdown(line)}</span
											>
											<span class="shrink-0 whitespace-nowrap text-[10px] opacity-60"
												>{new Date(messageTime).toLocaleTimeString('id-ID', {
													hour: '2-digit',
													minute: '2-digit'
												})}{message.updatedAt ? ' · edited' : ''}</span
											>
										</div>
									{:else}<div class="whitespace-pre-wrap break-words">
											{@html renderMarkdown(line)}
										</div>{/if}
								{/each}
							</div>{:else}<div class="mt-1 text-right text-[10px] opacity-60">
								{new Date(messageTime).toLocaleTimeString('id-ID', {
									hour: '2-digit',
									minute: '2-digit'
								})}{message.updatedAt ? ' · edited' : ''}
							</div>{/if}
					</div>
				</div>
				{#if !messagesCanScroll && isFirstVisualMessage}<div
						class="my-2 text-center text-xs opacity-70"
					>
						{formatChatDate(messageTime)}
					</div>{/if}
			{/each}
		</div>
		<form
			method="POST"
			action={`${selectedUser ? `/pesan/${slug(selectedUser.username)}` : ''}?/kirim`}
			enctype="multipart/form-data"
			class="border-base-300 sticky bottom-0 z-10 flex shrink-0 flex-col gap-1.5 border-t bg-base-100 p-2 lg:p-0 dark:border-none dark:bg-base-200"
			use:enhance={({ formData, cancel }) => {
				if (editingMessage) {
					cancel();
					if (!draft.trim()) return;
					sending = true;
					const body = new FormData();
					body.set('messageId', String(editingMessage.id));
					body.set('isi', draft.trim());
					void fetch(actionUrl('edit'), { method: 'POST', body })
						.then(() => invalidate('app:pesan'))
						.finally(() => {
							sending = false;
							editingMessage = null;
							draft = '';
							resetTinggiComposer();
						});
					return;
				}
				if (!selectedId || sending || (!String(formData.get('isi') ?? '').trim() && !mediaFile)) {
					cancel();
					return;
				}
				sending = true;
				formData.set('penerimaId', String(selectedId));
				formData.set('replyToId', String(replyToId ?? ''));
				return async ({ result, update }) => {
					const success = result.type === 'success';
					await update({ reset: success, invalidateAll: false });
					sending = false;
					if (!success) return;
					replyToId = null;
					mediaFile = null;
					await invalidate('app:pesan');
					await tick();
					resetTinggiComposer();
					fokusInputPesan();
				};
			}}
		>
			<input type="hidden" name="penerimaId" value={selectedId ?? ''} />
			<input type="hidden" name="replyToId" value={replyToId ?? ''} />
			{#if editingMessage}<div
					class="flex items-start gap-2 rounded-box border-l-4 border-warning bg-base-200 px-3 py-2 text-sm dark:bg-base-300"
				>
					<div class="min-w-0 flex-1">
						<div class="font-semibold text-warning">Edit pesan</div>
						<div
							class="line-clamp-2 max-h-10 overflow-hidden whitespace-pre-wrap text-base-content/70"
						>
							{editingMessage.isi}
						</div>
					</div>
					<button
						type="button"
						class="btn btn-ghost btn-xs btn-square shrink-0"
						onclick={() => {
							editingMessage = null;
							draft = '';
							resetTinggiComposer();
						}}
						aria-label="Batalkan edit"><Icon name="close" /></button
					>
				</div>{:else if replyMessage}<div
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
						onclick={() => (replyToId = null)}
						aria-label="Batalkan balasan"><Icon name="close" /></button
					>
				</div>{/if}
			{#if mediaFile}<div
					class="flex items-center gap-2 rounded-box border border-primary p-2 text-xs"
				>
					<span class="min-w-0 flex-1 truncate">{mediaFile.name}</span><button
						type="button"
						class="btn btn-ghost btn-xs"
						onclick={() => (mediaFile = null)}
						aria-label="Hapus media"><Icon name="close" /></button
					>
				</div>{/if}
			<div class="relative min-h-10 flex-1">
				<input type="hidden" name="isi" value={draft} />
				<div
					bind:this={composerElement}
					data-conversation-composer
					class="textarea bg-base-200 dark:bg-base-300 dark:border-none min-h-10 max-h-30 w-full resize-none overflow-y-hidden px-12 py-2 text-sm"
					style="user-select: text; -webkit-user-select: text; -webkit-touch-callout: default; touch-action: auto;"
					contenteditable="true"
					role="textbox"
					tabindex="0"
					onfocus={() => {
						saatComposerFokus();
					}}
					onblur={() => {}}
					oninput={sesuaikanTinggiComposer}
					onkeydown={kirimDenganEnter}
					placeholder="Tulis pesan..."
					aria-label="Tulis pesan"
					aria-multiline="true"
				></div>
				<label
					class="btn btn-ghost btn-square btn-sm tooltip absolute bottom-1 left-1"
					data-tip="Tambah media"
					><input
						class="hidden"
						type="file"
						name="media"
						accept="image/*,video/mp4,audio/mpeg,application/pdf"
						onchange={(event) =>
							(mediaFile = (event.currentTarget as HTMLInputElement).files?.[0] ?? null)}
					/><Icon name="paperclip" /></label
				>
				<button
					type="submit"
					class="btn btn-primary btn-square btn-sm absolute right-1 bottom-1 shadow-none"
					disabled={sending || (!draft.trim() && !mediaFile)}
					aria-label="Kirim pesan"><Icon name="telegram" /></button
				>
			</div>
		</form>
	{:else}
		<div class="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
			{#each users as user (user.id)}
				{#if user.id !== currentUserId}
					<button
						type="button"
						class="btn btn-ghost h-auto min-h-12 w-full justify-start px-2 py-2 text-left"
						onclick={() =>
							selectingConversations ? toggleConversationSelection(user.id) : bukaChat(user.id)}
						oncontextmenu={(event) => tandaiPercakapanDenganKlikKanan(event, user.id)}
					>
						{#if selectingConversations}<input
								type="checkbox"
								class="checkbox checkbox-sm mr-2"
								checked={selectedConversationIds.includes(user.id)}
								onclick={(event) => event.stopPropagation()}
								onchange={() => toggleConversationSelection(user.id)}
								aria-label={`Pilih ${user.namaLengkap || user.username}`}
							/>{/if}
						<div class="avatar indicator mr-2">
							<span
								class="indicator-item status status-success -translate-x-1"
								class:hidden={!user.online}
							></span>
							<div class="w-9 rounded-full bg-base-300">
								{#if user.fotoUrl}<img src={user.fotoUrl} alt="" />{:else}<Icon
										name="user"
										class="m-2 text-xl"
									/>{/if}
							</div>
						</div>
						<span class="min-w-0 flex-1"
							><strong class="block truncate">{user.namaLengkap || user.username}</strong><small
								class="text-base-content/60 block truncate">{lastMessage(user.id)}</small
							></span
						>
						{#if unread(user.id)}<span class="badge badge-primary badge-sm">{unread(user.id)}</span
							>{/if}
					</button>
				{/if}
			{/each}
		</div>
	{/if}
</section>
{#if contextMenu}
	<div
		class="absolute z-[70] flex w-max flex-col rounded-box border border-base-300 bg-base-100 p-1 shadow-xl"
		style={`left:${contextMenu.x}px;top:${contextMenu.y}px`}
		role="menu"
		tabindex="-1"
		onclick={(event) => event.stopPropagation()}
		onkeydown={() => {}}
	>
		<button class="btn btn-ghost btn-sm justify-start" onclick={() => balas(contextMenu!.message)}
			>Balas</button
		>
		<button class="btn btn-ghost btn-sm justify-start" onclick={() => salin(contextMenu!.message)}
			>Copy</button
		>
		{#if contextMenu.message.pengirimId === currentUserId}<button
				class="btn btn-ghost btn-sm justify-start"
				onclick={() => edit(contextMenu!.message)}>Edit</button
			>{/if}
		<button class="btn btn-ghost btn-sm justify-start" onclick={() => forward(contextMenu!.message)}
			>Forward</button
		>
		{#if contextMenu.message.pengirimId === currentUserId}<button
				class="btn btn-ghost btn-sm justify-start text-error"
				onclick={() => hapus(contextMenu!.message)}>Hapus</button
			>{/if}
	</div>
{/if}
