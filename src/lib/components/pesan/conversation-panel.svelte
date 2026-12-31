<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { tick } from 'svelte';
	import { showModal } from '$lib/components/global-modal.svelte';
	import LinkModal from '$lib/components/pesan/link-modal.svelte';
	import MessageComposer from '$lib/components/pesan/message-composer.svelte';
	import ConversationList from '$lib/components/pesan/conversation-list.svelte';
	import MessageContextMenu from '$lib/components/pesan/message-context-menu.svelte';
	import ConversationHeader from '$lib/components/pesan/conversation-header.svelte';
	import MessageList from '$lib/components/pesan/message-list.svelte';
	import { updateMessageNotifications } from '$lib/stores/message-notifications.svelte';
	import {
		composerToMarkdown,
		markdownToComposerHtml,
		renderMarkdown
	} from '$lib/components/pesan/message-format';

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
	let mobileComposerElement = $state<HTMLTextAreaElement | null>(null);
	let panelElement = $state<HTMLElement | null>(null);
	let floatingDate = $state('');
	let messagesCanScroll = $state(false);
	let floatingDateTimer: ReturnType<typeof setTimeout> | undefined;
	let selectingConversations = $state(false);
	let selectedConversationIds = $state<number[]>([]);
	let formatSelection: Range | null = null;
	let lastComposerSelection: Range | null = null;
	let pendingLinkText = '';
	let pendingLinkDraft = '';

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
			if (
				target?.closest('[data-conversation-composer]') ||
				target?.closest('[aria-label="Menu teks"]')
			)
				return;
		};
		document.addEventListener('pointerdown', handleOutsideComposerPointer, true);
		const handleMobileChatOpened = () => {
			if (mobileBack && selectedId !== null) void tandaiChatDibaca(selectedId);
		};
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
		if (mobileBack) window.addEventListener('rapkumer:mobile-chat-opened', handleMobileChatOpened);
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
		// Restoring the last conversation after a reload must not mark its unread
		// messages as read. That should happen only after an explicit open action
		// or when a notification asks to open a conversation.
		if (!requestedId || !users.some((user) => user.id === requestedId)) return;
		void fetch('/api/pesan/mark-read', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ userId: requestedId })
		})
			.then(() => invalidate('app:pesan'))
			.catch(() => undefined);
		return () => {
			document.removeEventListener('pointerdown', handleOutsideComposerPointer, true);
			if (mobileBack) window.removeEventListener('rapkumer:mobile-chat-back', handleMobileBack);
			if (mobileBack)
				window.removeEventListener('rapkumer:mobile-chat-opened', handleMobileChatOpened);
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
			const composer = window.matchMedia('(pointer: coarse)').matches
				? mobileComposerElement
				: composerElement;
			composer?.focus();
		}, 0);
	}
	function activeComposer() {
		return window.matchMedia('(pointer: coarse)').matches ? mobileComposerElement : composerElement;
	}
	function selectionInComposer() {
		const selection = window.getSelection();
		if (!selection?.rangeCount || selection.isCollapsed || !composerElement) return null;
		const range = selection.getRangeAt(0);
		return composerElement.contains(range.commonAncestorContainer) ? range : null;
	}
	function posisikanToolbar(range: Range) {
		formatSelection = range.cloneRange();
		lastComposerSelection = range.cloneRange();
	}
	function perbaruiToolbarFormat() {
		const range = selectionInComposer();
		if (range) posisikanToolbar(range);
	}
	function terapkanFormat(command: string, value?: string) {
		if (!formatSelection || !composerElement) return;
		const selection = window.getSelection();
		selection?.removeAllRanges();
		selection?.addRange(formatSelection);
		composerElement.focus();
		document.execCommand(command, false, value);
		draft = composerKeMarkdown(composerElement);
		formatSelection = null;
		sesuaikanTinggiComposer(composerElement);
	}
	function tanganiPaste(event: ClipboardEvent) {
		if (event.currentTarget instanceof HTMLTextAreaElement) return;
		event.preventDefault();
		const text = event.clipboardData?.getData('text/plain') ?? '';
		if (!text || !composerElement) return;
		document.execCommand('insertText', false, text);
		sesuaikanTinggiComposer(composerElement);
	}
	function tanganiBeforeInput(event: InputEvent) {
		if (
			(event.inputType !== 'insertParagraph' && event.inputType !== 'insertLineBreak') ||
			!composerElement ||
			!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
		)
			return;
		event.preventDefault();
		buatBarisBaruMobile();
	}
	function buatBarisBaruMobile() {
		if (!composerElement) return;
		const selection = window.getSelection();
		let range = selection?.rangeCount ? selection.getRangeAt(0) : null;
		if (!range || !composerElement.contains(range.commonAncestorContainer)) {
			composerElement.focus();
			range = document.createRange();
			range.selectNodeContents(composerElement);
			range.collapse(false);
		}
		range.deleteContents();
		const lineBreak = document.createElement('br');
		range.insertNode(lineBreak);
		range.setStartAfter(lineBreak);
		range.collapse(true);
		selection?.removeAllRanges();
		selection?.addRange(range);
		sesuaikanTinggiComposer(composerElement);
	}
	function tanganiKeydownComposer(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		if (event.currentTarget instanceof HTMLTextAreaElement) return;
		if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
			event.preventDefault();
			buatBarisBaruMobile();
			return;
		}
		// Native contenteditable handles Shift+Enter and mobile Enter as a line
		// break. Only desktop Enter without Shift submits the form.
		if (event.shiftKey || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return;
		if (event.isComposing) return;
		kirimDenganEnter(event);
	}
	function formatDariMenu(command: string, value?: string) {
		terapkanFormat(command, value);
		contextMenu = null;
	}
	function sisipkanLink() {
		const range = selectionInComposer();
		if (range) posisikanToolbar(range);
		pendingLinkText = (range ?? formatSelection ?? lastComposerSelection)?.toString() ?? '';
		pendingLinkDraft = draft;
		showModal({
			title: 'Sisipkan tautan',
			body: LinkModal,
			bodyProps: {
				onApply: (url: string) => {
					if (!composerElement || !pendingLinkText) return;
					const source = pendingLinkDraft || draft;
					const index = source.indexOf(pendingLinkText);
					if (index < 0) return;
					const linked = `[${pendingLinkText}](${url})`;
					draft = `${source.slice(0, index)}${linked}${source.slice(index + pendingLinkText.length)}`;
					composerElement.innerHTML = markdownToComposerHtml(draft);
					formatSelection = null;
					lastComposerSelection = null;
					pendingLinkText = '';
					pendingLinkDraft = '';
				}
			}
		});
	}
	function kutipTeksTerpilih() {
		if (!formatSelection || !composerElement) return;
		const text = formatSelection.toString().trim();
		if (!text) return;
		const beforeRange = document.createRange();
		beforeRange.selectNodeContents(composerElement);
		beforeRange.setEnd(formatSelection.startContainer, formatSelection.startOffset);
		const afterRange = document.createRange();
		afterRange.selectNodeContents(composerElement);
		afterRange.setStart(formatSelection.endContainer, formatSelection.endOffset);
		const before = beforeRange.toString();
		const after = afterRange.toString();
		const prefix = before && !/[\r\n]$/.test(before) ? '\n\n' : '';
		const suffix = after && !/^[\r\n]/.test(after) ? '\n\n' : '';
		const selection = window.getSelection();
		selection?.removeAllRanges();
		selection?.addRange(formatSelection);
		composerElement.focus();
		document.execCommand(
			'insertText',
			false,
			`${prefix}${text
				.split('\n')
				.map((line) => `> ${line}`)
				.join('\n')}${suffix}`
		);
		sesuaikanTinggiComposer(composerElement);
		formatSelection = null;
	}
	/* Kept as a local alias during the refactor so existing event handlers remain readable. */
	const composerKeMarkdown = composerToMarkdown;
	function sesuaikanTinggiComposer(event: Event | HTMLElement) {
		const element = event instanceof HTMLElement ? event : (event.currentTarget as HTMLElement);
		draft = element instanceof HTMLTextAreaElement ? element.value : composerKeMarkdown(element);
		element.style.height = 'auto';
		element.style.height = `${Math.min(element.scrollHeight, 120)}px`;
		element.style.overflowY = element.scrollHeight > 120 ? 'auto' : 'hidden';
	}

	function resetTinggiComposer() {
		const elements = [composerElement, mobileComposerElement].filter(
			(element): element is HTMLElement => element !== null
		);
		for (const element of elements) {
			if (element instanceof HTMLTextAreaElement) element.value = '';
			else element.innerHTML = '';
			element.style.height = 'auto';
			element.style.height = `${element.scrollHeight}px`;
			element.style.overflowY = 'hidden';
		}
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
		const menuWidth = 184;
		const menuHeight = 236;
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
		const target = event.target instanceof Element ? event.target : null;
		if (target?.closest('a')) return;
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
		requestAnimationFrame(() => {
			const composer = activeComposer();
			if (!composer) return;
			if (composer instanceof HTMLTextAreaElement) composer.value = message.isi;
			else composer.innerHTML = markdownToComposerHtml(message.isi);
			sesuaikanTinggiComposer(composer);
			composer.focus();
		});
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
	<ConversationHeader
		{selectedUser}
		{selectingConversations}
		selectedConversationCount={selectedConversationIds.length}
		onBack={kembali}
		onTogglePicker={toggleConversationPicker}
		onDeleteHistory={hapusPercakapanTerpilih}
		onRequestNotifications={() => void Notification.requestPermission()}
	/>

	{#if selectedUser && floatingDate}<div
			class="pointer-events-none absolute top-[3.75rem] right-0 left-0 z-30 flex justify-center"
		>
			<div class="rounded-full bg-base-300/90 px-3 py-1 text-xs shadow-sm backdrop-blur">
				{floatingDate}
			</div>
		</div>{/if}

	{#if selectedUser}
		<MessageList
			messages={selectedMessages}
			{currentUserId}
			bind:messageListElement
			{messagesCanScroll}
			{editingMessage}
			{swipingMessageId}
			{swipeOffset}
			onClick={bukaMenuMobile}
			onContextMenu={openMenu}
			onTouchStart={mulaiGeser}
			onTouchMove={geserBubble}
			onTouchEnd={selesaiGeser}
			onOpenMedia={bukaMedia}
			onImageLoad={setThumbnailRatio}
			onJumpQuote={jumpToQuote}
			onScroll={() => {
				tutupMenuSaatScroll();
				updateFloatingDate();
			}}
			onTouchScroll={tutupMenuSaatScroll}
			onKeydown={() => {}}
			formatDate={formatChatDate}
			{dateKey}
			{mediaUrl}
		/>
		<MessageComposer
			{selectedUser}
			{draft}
			{editingMessage}
			{replyMessage}
			{mediaFile}
			{sending}
			action={`/pesan/${slug(selectedUser.username)}?/kirim`}
			bind:composerElement
			bind:mobileComposerElement
			render={renderMarkdown}
			onMedia={(file: File | null) => (mediaFile = file)}
			onFocus={saatComposerFokus}
			onInput={sesuaikanTinggiComposer}
			onBeforeInput={tanganiBeforeInput}
			onPaste={tanganiPaste}
			onMouseUp={perbaruiToolbarFormat}
			onKeyUp={perbaruiToolbarFormat}
			onKeyDown={tanganiKeydownComposer}
			onFormat={(command: string) => formatDariMenu(command)}
			onLink={sisipkanLink}
			onQuote={kutipTeksTerpilih}
			onToolbarPointerDown={(event: PointerEvent) => {
				const range = selectionInComposer();
				if (range) posisikanToolbar(range);
				event.stopPropagation();
			}}
			onCancelEdit={() => {
				editingMessage = null;
				draft = '';
				resetTinggiComposer();
			}}
			onCancelReply={() => (replyToId = null)}
			onEnhance={({ formData, cancel }: any) => {
				const composer = activeComposer();
				if (composer) {
					draft =
						composer instanceof HTMLTextAreaElement ? composer.value : composerKeMarkdown(composer);
					formData.set('isi', draft);
				}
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
				return async ({ result, update }: any) => {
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
		/>
	{:else}
		<ConversationList
			{users}
			{currentUserId}
			{selectingConversations}
			{selectedConversationIds}
			{lastMessage}
			{unread}
			onOpen={(id) => (selectingConversations ? toggleConversationSelection(id) : bukaChat(id))}
			onToggle={toggleConversationSelection}
			onContextMenu={tandaiPercakapanDenganKlikKanan}
		/>
	{/if}
</section>
{#if contextMenu}
	<MessageContextMenu
		context={contextMenu}
		{currentUserId}
		onReply={balas}
		onCopy={salin}
		onEdit={edit}
		onForward={forward}
		onDelete={hapus}
	/>
{/if}
