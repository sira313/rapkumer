<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- modal state is local to the current route */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import DeleteMataPelajaran from '../../../routes/(mata-pelajaran)/intrakurikuler/[id]/delete/+page.svelte';
	import FormMataPelajaran from '../../../routes/(mata-pelajaran)/intrakurikuler/form/+page.svelte';

	const formModalData = $derived.by(() => {
		const modal = page.state.modal;
		if (!modal) return null;
		if (modal.name === 'add-mapel' || modal.name === 'add-mapel-agama') {
			return {
				...modal.data,
				mode: 'add',
				agamaMode: modal.name === 'add-mapel-agama'
			} satisfies Record<string, unknown>;
		}
		if (modal.name === 'edit-mapel') {
			return { ...modal.data, mode: 'edit' } satisfies Record<string, unknown>;
		}
		return null;
	});

	function closeModal() {
		void goto(`${window.location.pathname}${window.location.search}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	}

	function closeDeleteModal() {
		void goto(`${window.location.pathname}${window.location.search}`, {
			replaceState: true,
			keepFocus: true,
			noScroll: true
		});
	}
</script>

{#if formModalData}
	<dialog class="modal" open oncancel={(event) => event.preventDefault()}>
		<div
			class="modal-box flex max-h-[90vh] flex-col p-4 sm:w-full sm:max-w-2xl"
			role="presentation"
			onclick={(event) => event.stopPropagation()}
		>
			{#key formModalData}
				<FormMataPelajaran data={formModalData} oncancel={closeModal} />
			{/key}
		</div>
		<div class="modal-backdrop" aria-hidden="true"></div>
	</dialog>
{/if}

{#if page.state.modal?.name === 'delete-mapel'}
	<dialog class="modal" open oncancel={(event) => event.preventDefault()}>
		<div class="modal-box">
			<DeleteMataPelajaran data={page.state.modal?.data} oncancel={closeDeleteModal} />
		</div>
		<div class="modal-backdrop" aria-hidden="true"></div>
	</dialog>
{/if}
