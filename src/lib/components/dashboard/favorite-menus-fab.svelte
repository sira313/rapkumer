<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import TasksModal from '$lib/components/modal-tasks.svelte';
	import Icon from '$lib/components/icon.svelte';
	import type { Favorite } from '$lib/stores/favorites.svelte';
	import FavoriteMenusCard from './favorite-menus-card.svelte';
	import ConversationPanel from '$lib/components/pesan/conversation-panel.svelte';
	import { messageNotifications } from '$lib/stores/message-notifications.svelte';

	let { scrollTopVisible }: { scrollTopVisible: boolean } = $props();
	let tasksModal: TasksModal;
	let dialogEl: HTMLDialogElement;
	let replyActive = $state(false);
	let messagesDialog: HTMLDialogElement;
	let visibleViewportHeight = $state<number | null>(null);
	let pendingConversationId = $state<number | null>(null);

	const favorites = $derived(
		Array.isArray(page.data.favorites) ? (page.data.favorites as Favorite[]) : []
	);
	const unreadChatCount = $derived(messageNotifications.unreadChatCount);

	onNavigate(() => {
		tasksModal?.close();
		dialogEl?.close();
		messagesDialog?.close();
		replyActive = false;
	});
	onMount(() => {
		const handleReplyState = (event: Event) =>
			(replyActive = (event as CustomEvent<boolean>).detail);
		const viewport = window.visualViewport;
		const updateViewportHeight = () => {
			visibleViewportHeight = viewport?.height ?? window.innerHeight;
		};
		window.addEventListener('rapkumer:reply-state', handleReplyState);
		const handleNotificationOpen = (event: Event) => {
			pendingConversationId =
				Number((event as CustomEvent<{ userId: number }>).detail?.userId) || null;
			openMessagesDialog();
			if (pendingConversationId) {
				requestAnimationFrame(() => {
					window.dispatchEvent(
						new CustomEvent('rapkumer:open-conversation', {
							detail: { userId: pendingConversationId }
						})
					);
				});
			}
		};
		window.addEventListener('rapkumer:open-mobile-conversation', handleNotificationOpen);
		updateViewportHeight();
		viewport?.addEventListener('resize', updateViewportHeight);
		viewport?.addEventListener('scroll', updateViewportHeight);
		return () => {
			window.removeEventListener('rapkumer:reply-state', handleReplyState);
			window.removeEventListener('rapkumer:open-mobile-conversation', handleNotificationOpen);
			viewport?.removeEventListener('resize', updateViewportHeight);
			viewport?.removeEventListener('scroll', updateViewportHeight);
		};
	});

	function open() {
		dialogEl?.showModal();
	}
	function openMessagesDialog() {
		if (messagesDialog && !messagesDialog.open) messagesDialog.showModal();
		window.dispatchEvent(new CustomEvent('rapkumer:mobile-chat-opened'));
	}
</script>

<div
	class={`fab end-6 z-30 transition-[bottom] duration-200 md:end-12 lg:hidden motion-reduce:transition-none ${
		page.url.pathname.startsWith('/pesan/')
			? replyActive
				? 'bottom-56'
				: 'bottom-40'
			: scrollTopVisible
				? 'bottom-40'
				: 'bottom-24'
	}`}
>
	<div
		tabindex="0"
		role="button"
		aria-label="Pintasan tugas dan favorit"
		class="btn btn-lg btn-circle btn-secondary relative shadow-lg"
	>
		<Icon name="plus" />
		{#if unreadChatCount > 0}
			<span
				class="badge badge-primary badge-xs absolute right-0 top-0 h-3 min-h-3 w-3 p-0"
				aria-label="Ada pesan baru"
			></span>
		{/if}
	</div>
	<button
		type="button"
		class="btn btn-lg btn-circle"
		aria-label="Daftar Tugas"
		title="Daftar Tugas"
		onclick={() => tasksModal.open()}><Icon name="check" /></button
	>
	<button
		type="button"
		class="btn btn-lg btn-circle shadow-lg"
		onclick={open}
		aria-label="Buka menu favorit"
		title="Menu Favorit"
	>
		<Icon name="star" />
	</button>
	<button
		type="button"
		class="btn btn-lg btn-circle shadow-lg"
		onclick={openMessagesDialog}
		aria-label="Buka daftar pesan"
		title="Daftar Pesan"
	>
		<span class="relative">
			<Icon name="message-square" />
			{#if unreadChatCount > 0}
				<span class="badge badge-primary badge-sm absolute -right-3 -top-3">{unreadChatCount}</span>
			{/if}
		</span>
	</button>
</div>

<TasksModal bind:this={tasksModal} />
<dialog class="modal" bind:this={dialogEl}>
	<div class="modal-box max-w-lg p-0">
		<FavoriteMenusCard {favorites} />
	</div>
	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
</dialog>
<dialog
	class="modal modal-bottom"
	bind:this={messagesDialog}
	style:--chat-viewport-height={visibleViewportHeight ? `${visibleViewportHeight}px` : undefined}
	oncancel={(event) => {
		const detail = { handled: false };
		window.dispatchEvent(new CustomEvent('rapkumer:mobile-chat-back', { detail }));
		if (detail.handled) event.preventDefault();
	}}
>
	<div
		class="modal-box bg-base-100 flex h-[min(85dvh,var(--chat-viewport-height,100dvh))] max-h-[min(85dvh,var(--chat-viewport-height,100dvh))] w-full max-w-none flex-col overflow-visible rounded-b-none p-0"
	>
		<ConversationPanel
			users={page.data.conversationUsers}
			messages={page.data.conversationMessages}
			currentUserId={page.data.user?.id}
			mobileBack
		/>
	</div>
	<form method="dialog" class="modal-backdrop"><button>close</button></form>
</dialog>
