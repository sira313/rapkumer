<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/icon.svelte';
	import ComposerContextPreview from '$lib/components/pesan/composer-context-preview.svelte';
	import LinkModal from '$lib/components/pesan/link-modal.svelte';
	import { showModal } from '$lib/components/global-modal.svelte';
	import { Tipex } from '@friendofsvelte/tipex';
	import '@friendofsvelte/tipex/styles/index.css';

	function markdownToHtml(value: string) {
		return value
			.replaceAll('&', '&amp;')
			.replaceAll('<', '&lt;')
			.replaceAll('>', '&gt;')
			.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
			.replace(/~~([^~\n]+)~~/g, '<s>$1</s>')
			.replace(/\+\+([^+\n]+)\+\+/g, '<u>$1</u>')
			.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>')
			.replace(/\n/g, '<br>');
	}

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
		onUpdate,
		onBeforeInput,
		onPaste,
		onMouseUp,
		onKeyUp,
		onKeyDown,
		onFormat,
		onQuote,
		onToolbarPointerDown,
		onCancelEdit,
		onCancelReply,
		onEnhance,
		render,
		action,
		resetToken = 0,
		tipex = $bindable()
	}: any = $props();
	let editorDom: HTMLElement | null = null;
	// svelte-ignore state_referenced_locally
	let previousResetToken = $state(resetToken);

	$effect(() => {
		if (resetToken !== previousResetToken && tipex) {
			tipex.commands.clearContent();
			previousResetToken = resetToken;
		}
	});

	function siapkanEditor(event: { editor: any }) {
		const editor = event.editor;
		const dom = editor.view.dom as HTMLElement;
		editorDom = dom;
		onFocus?.({ currentTarget: dom });
		dom.addEventListener('keydown', onKeyDown);
		dom.addEventListener('beforeinput', onBeforeInput);
		dom.addEventListener('paste', onPaste);
	}

	function lepaskanEditor() {
		if (!editorDom) return;
		editorDom.removeEventListener('keydown', onKeyDown);
		editorDom.removeEventListener('beforeinput', onBeforeInput);
		editorDom.removeEventListener('paste', onPaste);
		editorDom = null;
	}

	function jalankanFormat(editor: any, command: () => boolean) {
		if (!editor) return;
		const seleksiKosong = editor.state.selection.empty;
		const berhasil = command();
		if (!berhasil) return;
		if (seleksiKosong) {
			editor.commands.focus();
			return;
		}
		const posisiAkhir = editor.state.selection.to;
		editor.commands.setTextSelection(posisiAkhir);
		editor.commands.focus();
	}

	function sisipkanLink(editor: any) {
		if (!editor) return;
		showModal({
			title: 'Sisipkan tautan',
			body: LinkModal,
			bodyProps: {
				onApply: (url: string) => {
					jalankanFormat(editor, () => editor.chain().focus().setLink({ href: url }).run());
				}
			}
		});
	}
</script>

{#snippet tipexToolbar(editor: any)}
	<div class="chat-editor-toolbar" role="toolbar" aria-label="Format teks">
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Tebal"
			title="Tebal"
			class:btn-active={editor?.isActive('bold')}
			onclick={() => jalankanFormat(editor, () => editor.chain().focus().toggleBold().run())}
			><Icon name="bold" /></button
		>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Miring"
			title="Miring"
			class:btn-active={editor?.isActive('italic')}
			onclick={() => jalankanFormat(editor, () => editor.chain().focus().toggleItalic().run())}
			><Icon name="italic" /></button
		>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Coret"
			title="Coret"
			class:btn-active={editor?.isActive('strike')}
			onclick={() => jalankanFormat(editor, () => editor.chain().focus().toggleStrike().run())}
			><Icon name="strikethrough" /></button
		>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Garis bawah"
			title="Garis bawah"
			class:btn-active={editor?.isActive('underline')}
			onclick={() => jalankanFormat(editor, () => editor.chain().focus().toggleUnderline().run())}
			><Icon name="underline" /></button
		>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Sisipkan tautan"
			title="Sisipkan tautan"
			class:btn-active={editor?.isActive('link')}
			onclick={() => sisipkanLink(editor)}><Icon name="link" /></button
		>
		<span class="chat-editor-divider" aria-hidden="true"></span>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Urungkan"
			title="Urungkan"
			disabled={!editor?.can().undo()}
			onclick={() => editor?.chain().focus().undo().run()}>↶</button
		>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Ulangi"
			title="Ulangi"
			disabled={!editor?.can().redo()}
			onclick={() => editor?.chain().focus().redo().run()}>↷</button
		>
	</div>
{/snippet}

<form
	method="POST"
	{action}
	enctype="multipart/form-data"
	class="border-base-300 sticky bottom-0 z-10 flex shrink-0 flex-col gap-1.5 border-t bg-base-100 p-2 lg:p-0 lg:pt-2 dark:border-none dark:bg-base-200"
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
	<div class="chat-composer-row order-1 flex min-h-10 flex-1 items-end gap-1 md:order-2">
		<label class="btn btn-ghost btn-square btn-sm tooltip mb-1 shrink-0" data-tip="Tambah media"
			><input
				class="hidden"
				type="file"
				name="media"
				accept="image/*,video/mp4,audio/mpeg,application/pdf"
				onchange={(event) => onMedia((event.currentTarget as HTMLInputElement).files?.[0] ?? null)}
			/><Icon name="paperclip" /></label
		>
		<div class="chat-composer-scroll min-h-10 max-h-30 min-w-0 flex-1">
			<input type="hidden" name="isi" value={draft} />
			<div data-conversation-composer class="min-h-10 min-w-0">
				<Tipex
					body={markdownToHtml(draft)}
					floating={false}
					focal={false}
					autofocus={false}
					class="chat-tipex bg-base-200 dark:bg-base-300 dark:border-none"
					controlComponent={null}
					bind:tipex
					onupdate={onUpdate}
					oncreate={siapkanEditor}
					ondestroy={lepaskanEditor}
				/>
			</div>
		</div>
		<button
			type="submit"
			class="btn btn-primary btn-square btn-sm mb-1 shrink-0 shadow-none"
			disabled={sending || (!draft.trim() && !mediaFile)}
			aria-label="Kirim pesan"><Icon name="telegram" /></button
		>
	</div>
	{#if tipex}
		<div class="chat-editor-toolbar-wrap">
			{@render tipexToolbar(tipex)}
		</div>
	{/if}
</form>

<style>
	:global(.chat-tipex.tipex-editor) {
		width: 100%;
		min-height: 2.5rem;
		max-height: none;
		overflow: hidden;
		height: auto;
		border: 1px solid color-mix(in oklab, var(--color-base-content) 20%, transparent) !important;
		border-radius: var(--radius-box);
		background: var(--color-base-200);
		color: var(--color-base-content);
	}

	:global([data-theme='dark'] .chat-tipex.tipex-editor) {
		border: 0 !important;
		box-shadow: none !important;
	}

	:global(.chat-tipex .tipex-editor-wrap) {
		border: 0;
		background: transparent;
		height: auto;
	}

	:global(.chat-tipex .tipex-editor-section) {
		min-height: 2.5rem;
		max-height: none;
		height: auto;
		overflow: visible;
		padding-block: 0.5rem;
		padding-inline: 0.75rem;
		outline: 0;
		color: var(--color-base-content);
		background: transparent;
		background-color: var(--color-base-200);
		border: 0;
	}

	:global([data-theme='dark'] .chat-tipex .tipex-editor-section) {
		background-color: var(--color-base-300);
		border: 0;
	}

	:global(.chat-tipex .tipex-editor-section .ProseMirror) {
		min-height: 1.5rem;
		height: auto;
		overflow: visible;
		padding: 0;
		color: var(--color-base-content);
		caret-color: var(--color-primary);
	}

	.chat-composer-scroll {
		overflow-y: auto;
		overflow-x: hidden;
	}

	:global(.chat-tipex .tipex-editor-section .ProseMirror p.is-editor-empty:first-child::before) {
		color: color-mix(in oklab, var(--color-base-content) 55%, transparent);
		opacity: 1;
	}

	:global(.chat-tipex .tipex-editor-section .ProseMirror p.is-empty:not(:first-child)::before),
	:global(
		.chat-tipex .tipex-editor-section .ProseMirror p.is-editor-empty:not(:first-child)::before
	) {
		display: none;
	}

	:global(.chat-editor-toolbar) {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		overflow-x: auto;
		padding: 0.25rem;
	}

	.chat-editor-toolbar-wrap {
		order: 2;
	}

	@media (pointer: coarse) {
		:global(.chat-editor-toolbar) {
			gap: 0.375rem;
			padding: 0;
		}

		:global(.chat-editor-toolbar .btn) {
			width: 2.75rem;
			height: 2.75rem;
			min-width: 2.75rem;
			min-height: 2.75rem;
			padding: 0;
		}

		.chat-editor-toolbar-wrap {
			order: 3;
			margin-top: 0;
			position: sticky;
			bottom: 0;
			z-index: 20;
			background: var(--color-base-100);
			border-top: 1px solid color-mix(in oklab, var(--color-base-content) 12%, transparent);
		}
	}

	@media (pointer: coarse) and (prefers-color-scheme: dark) {
		.chat-editor-toolbar-wrap {
			background: var(--color-base-200);
			border-top-color: transparent;
		}
	}

	:global(.chat-editor-toolbar .btn) {
		min-height: 2rem;
		min-width: 2rem;
		padding: 0.25rem;
	}

	:global(.chat-editor-divider) {
		width: 1px;
		height: 1.5rem;
		background: color-mix(in oklab, var(--color-base-content) 20%, transparent);
	}

	:global(.chat-tipex .ProseMirror p) {
		margin: 0;
	}

	:global(.chat-tipex .ProseMirror ol) {
		margin: 0.25rem 0;
		padding-left: 1.5rem;
	}
</style>
