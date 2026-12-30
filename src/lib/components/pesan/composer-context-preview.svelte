<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import Icon from '$lib/components/icon.svelte';

	let {
		mode,
		message,
		onCancel,
		render
	}: {
		mode: 'edit' | 'reply';
		message: any;
		onCancel: () => void;
		render: (value: string) => string;
	} = $props();
</script>

<div
	class={`flex items-start gap-2 rounded-box border-l-4 bg-base-200 px-3 py-2 text-sm dark:bg-base-300 ${
		mode === 'edit' ? 'border-warning' : 'border-primary'
	}`}
>
	<div class="min-w-0 flex-1">
		<div class={`font-semibold ${mode === 'edit' ? 'text-warning' : 'text-primary'}`}>
			{mode === 'edit' ? 'Edit pesan' : 'Membalas pesan'}
		</div>
		<div class="line-clamp-2 max-h-10 overflow-hidden whitespace-pre-wrap text-base-content/70">
			{@html render(message.isi)}
		</div>
	</div>
	<button
		type="button"
		class="btn btn-ghost btn-xs btn-square shrink-0"
		onclick={onCancel}
		aria-label={mode === 'edit' ? 'Batalkan edit' : 'Batalkan balasan'}
		><Icon name="close" /></button
	>
</div>
