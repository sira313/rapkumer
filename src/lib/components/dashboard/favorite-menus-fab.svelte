<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import Icon from '$lib/components/icon.svelte';
	import type { Favorite } from '$lib/stores/favorites.svelte';
	import FavoriteMenusCard from './favorite-menus-card.svelte';

	let dialogEl: HTMLDialogElement;
	let replyActive = $state(false);

	const favorites = $derived(
		Array.isArray(page.data.favorites) ? (page.data.favorites as Favorite[]) : []
	);

	onNavigate(() => {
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
	class={`fab end-6 md:end-12 lg:end-12 xl:hidden ${
		page.url.pathname.startsWith('/pesan/')
			? replyActive
				? 'bottom-56 lg:bottom-44'
				: 'bottom-40 lg:bottom-28'
			: page.url.pathname === '/pesan'
				? 'bottom-24 lg:bottom-6'
				: 'bottom-24 lg:bottom-6'
	}`}
>
	<button
		type="button"
		class="btn btn-lg btn-circle btn-secondary shadow-lg"
		onclick={open}
		aria-label="Buka menu favorit"
		title="Menu Favorit"
	>
		<Icon name="star" />
	</button>
</div>

<dialog class="modal" bind:this={dialogEl}>
	<div class="modal-box max-w-lg p-0">
		<FavoriteMenusCard {favorites} />
	</div>
	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
</dialog>
