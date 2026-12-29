<script lang="ts">
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import Icon from '$lib/components/icon.svelte';
	import { favoritesStore } from '$lib/stores/favorites.svelte';

	let editing = $state(false);

	onMount(async () => {
		if (favoritesStore.items.length === 0) {
			try {
				const res = await fetch('/api/favorites');
				if (res.ok) {
					const data = await res.json();
					favoritesStore.items = data.favorites ?? [];
				}
			} catch {
				// ignore
			}
		}
	});

	async function removeFavorite(id: number) {
		const fav = favoritesStore.items.find((f) => f.id === id);
		if (!fav) return;
		try {
			const res = await fetch('/api/favorites', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ path: fav.path })
			});
			if (res.ok) {
				favoritesStore.items = favoritesStore.items.filter((f) => f.id !== id);
			}
		} catch {
			// ignore
		}
	}
</script>

<section class="flex h-full flex-col">
	<div class="border-base-300 flex shrink-0 items-center justify-between gap-2 border-b px-2 py-3">
		<h2 class="leading-8 text-sm font-bold">Menu Favorit</h2>
		{#if favoritesStore.items.length > 0}
			<button
				type="button"
				class="btn btn-sm btn-soft btn-primary shadow-none"
				onclick={() => (editing = !editing)}
				title={editing ? 'Selesai' : 'Edit'}
			>
				<Icon name={editing ? 'check' : 'edit'} />
			</button>
		{/if}
	</div>
	<div class="min-h-0 flex-1 overflow-auto overscroll-contain">
		{#if favoritesStore.items.length === 0}
			<div class="text-base-content/60 px-2 py-4 text-sm">
				Belum ada menu favorit. Tambahkan dengan cara klik tombol bintang pada navbar.
			</div>
		{:else}
			<ul class="divide-base-200 divide-y">
				{#each favoritesStore.items as fav (fav.id)}
					<li class="hover:bg-base-300 flex items-center gap-2 px-2 py-3">
						<Icon name="star" class="text-success shrink-0" />
						<a href={resolve(fav.path as '/')} class="hover:text-primary flex-1 text-sm"
							>{fav.title}</a
						>
						{#if editing}
							<button
								class="btn btn-soft btn-error btn-square btn-xs shadow-none"
								title="Hapus"
								onclick={() => removeFavorite(fav.id)}
							>
								<Icon name="del" />
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</section>
