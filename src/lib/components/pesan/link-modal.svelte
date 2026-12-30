<script lang="ts">
	import { hideModal } from '$lib/components/global-modal.svelte';

	let { onApply }: { onApply: (url: string) => void } = $props();
	let url = $state('https://');

	function submit() {
		const value = url.trim();
		if (!/^https?:\/\/[^\s]+$/i.test(value)) return;
		onApply(value);
		hideModal();
	}
</script>

<form
	onsubmit={(event) => {
		event.preventDefault();
		submit();
	}}
	class="space-y-4"
>
	<fieldset class="fieldset">
		<legend class="fieldset-legend">URL tautan</legend>
		<input
			class="input input-bordered w-full"
			type="url"
			bind:value={url}
			placeholder="https://contoh.com"
			autocomplete="url"
			required
		/>
	</fieldset>
	<div class="flex justify-end gap-2">
		<button type="button" class="btn btn-ghost" onclick={hideModal}>Batal</button>
		<button type="submit" class="btn btn-primary">Sisipkan</button>
	</div>
</form>
