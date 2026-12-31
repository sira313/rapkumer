<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/icon.svelte';
	import ComposerFormatToolbar from '$lib/components/pesan/composer-format-toolbar.svelte';
	import ComposerContextPreview from '$lib/components/pesan/composer-context-preview.svelte';

	let {
		selectedUser,
		draft,
		editingMessage,
		replyMessage,
		mediaFile,
		sending,
		composerElement = $bindable(),
		mobileComposerElement = $bindable(),
		onMedia,
		onFocus,
		onInput,
		onBeforeInput,
		onPaste,
		onMouseUp,
		onKeyUp,
		onKeyDown,
		onFormat,
		onLink,
		onQuote,
		onToolbarPointerDown,
		onCancelEdit,
		onCancelReply,
		onEnhance,
		render,
		action
	}: any = $props();
</script>

<form
	method="POST"
	{action}
	enctype="multipart/form-data"
	class="border-base-300 sticky bottom-0 z-10 flex shrink-0 flex-col gap-1.5 border-t bg-base-100 p-2 lg:p-0 dark:border-none dark:bg-base-200"
	use:enhance={onEnhance}
>
	<input type="hidden" name="penerimaId" value={selectedUser.id} />
	<input type="hidden" name="replyToId" value={replyMessage?.id ?? ''} />
	{#if editingMessage}<ComposerContextPreview
			mode="edit"
			message={editingMessage}
			{render}
			onCancel={onCancelEdit}
		/>{:else if replyMessage}<ComposerContextPreview
			mode="reply"
			message={replyMessage}
			{render}
			onCancel={onCancelReply}
		/>{/if}
	{#if mediaFile}<div class="flex items-center gap-2 rounded-box border border-primary p-2 text-xs">
			<span class="min-w-0 flex-1 truncate">{mediaFile.name}</span><button
				type="button"
				class="btn btn-ghost btn-xs"
				onclick={() => onMedia(null)}
				aria-label="Hapus media"><Icon name="close" /></button
			>
		</div>{/if}
	<div class="order-1 relative min-h-10 flex-1 md:order-2">
		<input type="hidden" name="isi" value={draft} />
		<textarea
			bind:this={mobileComposerElement}
			class="mobile-composer textarea order-1 bg-base-200 dark:bg-base-300 dark:border-none min-h-10 max-h-30 w-full resize-none overflow-y-auto px-12 py-2 text-sm md:order-2"
			value={draft}
			rows="1"
			aria-label="Tulis pesan"
			oninput={onInput}
			onpaste={onPaste}
			onkeydown={onKeyDown}></textarea>
		<div
			bind:this={composerElement}
			data-conversation-composer
			class="textarea order-1 bg-base-200 dark:bg-base-300 dark:border-none min-h-10 max-h-30 w-full resize-none overflow-y-hidden px-10 py-2 text-sm md:order-2"
			style="user-select:text;-webkit-user-select:text;-webkit-touch-callout:default;touch-action:auto"
			contenteditable="true"
			role="textbox"
			tabindex="0"
			onfocus={onFocus}
			oninput={onInput}
			onbeforeinput={onBeforeInput}
			onpaste={onPaste}
			onmouseup={onMouseUp}
			onkeyup={onKeyUp}
			onkeydown={onKeyDown}
			aria-label="Tulis pesan"
			aria-multiline="true"
		></div>
		<label
			class="btn btn-ghost btn-square btn-sm tooltip absolute bottom-1 left-1"
			data-tip="Tambah media"
			><input
				class="hidden"
				type="file"
				name="media"
				accept="image/*,video/mp4,audio/mpeg,application/pdf"
				onchange={(event) => onMedia((event.currentTarget as HTMLInputElement).files?.[0] ?? null)}
			/><Icon name="paperclip" /></label
		>
		<button
			type="submit"
			class="btn btn-primary btn-square btn-sm absolute right-1 bottom-1 shadow-none"
			disabled={sending || (!draft.trim() && !mediaFile)}
			aria-label="Kirim pesan"><Icon name="telegram" /></button
		>
	</div>
	<ComposerFormatToolbar {onFormat} {onLink} {onQuote} onPointerDown={onToolbarPointerDown} />
</form>

<style>
	.mobile-composer {
		display: none;
	}

	@media (pointer: coarse) {
		.mobile-composer {
			display: block;
		}

		[data-conversation-composer] {
			display: none;
		}
	}
</style>
