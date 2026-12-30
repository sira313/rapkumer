<script lang="ts">
	import Icon from '$lib/components/icon.svelte';

	let {
		onFormat,
		onLink,
		onQuote,
		onPointerDown
	}: {
		onFormat: (command: string) => void;
		onLink: () => void;
		onQuote: () => void;
		onPointerDown: (event: PointerEvent) => void;
	} = $props();
</script>

<div
	class="order-2 mt-2 flex items-center gap-1 overflow-x-auto py-1 md:order-1 lg:mt-0"
	onpointerdown={onPointerDown}
	role="toolbar"
	tabindex="-1"
	aria-label="Format teks"
>
	<button
		type="button"
		class="btn btn-ghost btn-sm min-h-8 min-w-8"
		onclick={() => onFormat('bold')}
		aria-label="Tebal"><Icon name="bold" /></button
	>
	<button
		type="button"
		class="btn btn-ghost btn-sm min-h-8 min-w-8"
		onclick={() => onFormat('italic')}
		aria-label="Miring"><Icon name="italic" /></button
	>
	<button
		type="button"
		class="btn btn-ghost btn-sm min-h-8 min-w-8"
		onclick={() => onFormat('strikeThrough')}
		aria-label="Coret"><Icon name="strikethrough" /></button
	>
	<button
		type="button"
		class="btn btn-ghost btn-sm min-h-8 min-w-8"
		onclick={() => onFormat('underline')}
		aria-label="Garis bawah"><Icon name="underline" /></button
	>
	<button
		type="button"
		class="btn btn-ghost btn-sm min-h-8 min-w-8"
		onclick={onLink}
		aria-label="Link"><Icon name="link" /></button
	>
	<button
		type="button"
		class="btn btn-ghost btn-sm min-h-8 min-w-8"
		onclick={onQuote}
		aria-label="Quote"><Icon name="quote" /></button
	>
</div>
