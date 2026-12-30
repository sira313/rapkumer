<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import Icon from '$lib/components/icon.svelte';

	let {
		context,
		currentUserId,
		onReply,
		onCopy,
		onEdit,
		onForward,
		onDelete
	}: {
		context: { x: number; y: number; message: any };
		currentUserId?: number;
		onReply: (message: any) => void;
		onCopy: (message: any) => void;
		onEdit: (message: any) => void;
		onForward: (message: any) => void;
		onDelete: (message: any) => void;
	} = $props();
</script>

<div
	class="absolute z-[70] w-48 rounded-box border border-base-300 bg-base-100 p-1.5 shadow-xl dark:border-base-content/15 dark:bg-base-200"
	style={`left:${context.x}px;top:${context.y}px`}
	role="menu"
	tabindex="-1"
	onclick={(event) => event.stopPropagation()}
	onkeydown={() => {}}
>
	<div class="px-2 py-1 text-[10px] font-semibold tracking-wider text-base-content/50 uppercase">
		Aksi pesan
	</div>
	<button
		class="btn btn-ghost btn-sm w-full justify-start gap-2 px-2 font-normal"
		onclick={() => onReply(context.message)}
		role="menuitem"><Icon name="repeat" class="size-4 opacity-70" />Balas</button
	>
	<button
		class="btn btn-ghost btn-sm w-full justify-start gap-2 px-2 font-normal"
		onclick={() => onCopy(context.message)}
		role="menuitem"><Icon name="copy" class="size-4 opacity-70" />Salin</button
	>
	{#if context.message.pengirimId === currentUserId}<button
			class="btn btn-ghost btn-sm w-full justify-start gap-2 px-2 font-normal"
			onclick={() => onEdit(context.message)}
			role="menuitem"><Icon name="edit" class="size-4 opacity-70" />Edit</button
		>{/if}
	<div class="divider my-1 h-px"></div>
	<button
		class="btn btn-ghost btn-sm w-full justify-start gap-2 px-2 font-normal"
		onclick={() => onForward(context.message)}
		role="menuitem"><Icon name="right" class="size-4 opacity-70" />Teruskan</button
	>
	{#if context.message.pengirimId === currentUserId}<button
			class="btn btn-ghost btn-sm w-full justify-start gap-2 px-2 font-normal text-error"
			onclick={() => onDelete(context.message)}
			role="menuitem"><Icon name="del" class="size-4 opacity-80" />Hapus</button
		>{/if}
</div>
