<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import TasksModal from '$lib/components/modal-tasks.svelte';
	import Icon from '$lib/components/icon.svelte';
	import type { Favorite } from '$lib/stores/favorites.svelte';
	import FavoriteMenusCard from './favorite-menus-card.svelte';

	let { scrollTopVisible }: { scrollTopVisible: boolean } = $props();
	let tasksModal: TasksModal;
	let dialogEl: HTMLDialogElement;
	let replyActive = $state(false);

	const favorites = $derived(
		Array.isArray(page.data.favorites) ? (page.data.favorites as Favorite[]) : []
	);

	onNavigate(() => {
		tasksModal?.close();
		dialogEl?.close();
		replyActive = false;
	});
	onMount(() => {
		const handleReplyState = (event: Event) =>
			(replyActive = (event as CustomEvent<boolean>).detail);
		window.addEventListener('rapkumer:reply-state', handleReplyState);
		return () => window.removeEventListener('rapkumer:reply-state', handleReplyState);
	});

	function open() {
		dialogEl?.showModal();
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
		class="btn btn-lg btn-circle btn-secondary shadow-lg"
	>
		<Icon name="plus" />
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
