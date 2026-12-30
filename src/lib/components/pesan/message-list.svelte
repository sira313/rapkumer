<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import { renderMarkdown } from '$lib/components/pesan/message-format';

	let {
		messages = [],
		currentUserId,
		messageListElement = $bindable(),
		messagesCanScroll,
		editingMessage,
		swipingMessageId,
		swipeOffset,
		onClick,
		onContextMenu,
		onTouchStart,
		onTouchMove,
		onTouchEnd,
		onOpenMedia,
		onImageLoad,
		onJumpQuote,
		onScroll,
		onTouchScroll,
		onKeydown,
		formatDate,
		dateKey,
		mediaUrl
	}: any = $props();

	function quote(message: any) {
		return message.replyToId
			? messages.find((item: any) => item.id === message.replyToId)?.isi
			: null;
	}
</script>

<div
	bind:this={messageListElement}
	data-conversation-message-list
	class:brightness-75={editingMessage}
	class="flex min-h-0 flex-1 flex-col-reverse space-y-3 overflow-y-auto bg-base-100 p-4 transition-[filter]"
	role="presentation"
	onclick={onClick}
	onscroll={onScroll}
	ontouchmove={onTouchScroll}
	onkeydown={onKeydown}
>
	{#if messages.length === 0}<div
			class="flex h-full items-center justify-center text-center text-sm opacity-60"
		>
			Belum ada pesan. Mulai percakapan ini.
		</div>{/if}
	{#each messages as message, index (message.id)}
		{@const messageTime = message.updatedAt ?? message.createdAt}
		{@const nextMessage = index + 1 < messages.length ? messages[index + 1] : null}
		{@const isFirstVisualMessage =
			!nextMessage ||
			dateKey(nextMessage.updatedAt ?? nextMessage.createdAt) !== dateKey(messageTime)}
		<div
			role="button"
			tabindex="0"
			data-message-id={message.id}
			data-message-date={formatDate(messageTime)}
			class={message.pengirimId === currentUserId ? 'chat chat-end' : 'chat chat-start'}
			onclick={(event) => onClick(event, message)}
			oncontextmenu={(event) => onContextMenu(event, message)}
			ontouchstart={(event) => onTouchStart(event, message)}
			ontouchmove={onTouchMove}
			ontouchend={() => onTouchEnd(message)}
			onkeydown={() => {}}
		>
			<div
				class="chat-bubble flex flex-col gap-2 p-2 transition-transform"
				style:transform={swipingMessageId === message.id
					? `translateX(${swipeOffset}px)`
					: undefined}
			>
				{#if message.mediaPath}
					{#if message.mediaMime?.startsWith('image/')}
						<button
							type="button"
							class="block aspect-[3/4] w-full max-w-sm cursor-pointer overflow-hidden rounded-sm"
							onclick={(event) => {
								event.stopPropagation();
								onOpenMedia(message);
							}}
							aria-label="Buka gambar"
							oncontextmenu={(event) => onContextMenu(event, message)}
							><img
								src={mediaUrl(message)}
								alt={message.mediaName ?? 'Media'}
								class="h-full w-full object-cover"
								loading="lazy"
								onload={onImageLoad}
							/></button
						>
					{:else if message.mediaMime?.startsWith('video/')}
						<button
							type="button"
							class="block max-w-sm overflow-hidden rounded-sm"
							onclick={(event) => {
								event.stopPropagation();
								onOpenMedia(message);
							}}
							aria-label="Buka video"
							oncontextmenu={(event) => onContextMenu(event, message)}
							><video class="max-h-72 w-full" preload="metadata" muted
								><source src={mediaUrl(message)} type={message.mediaMime} /></video
							></button
						>
					{:else}<a
							class="rounded-sm bg-black/10 p-2 text-sm"
							href={mediaUrl(message)}
							target="_blank"
							rel="noreferrer"
							oncontextmenu={(event) => onContextMenu(event, message)}
							>{message.mediaName ?? 'Buka media'}</a
						>{/if}
				{/if}
				{#if quote(message)}<button
						type="button"
						class="w-full cursor-pointer overflow-hidden rounded-sm border-l-4 border-current/40 bg-black/10 p-2 text-left text-sm opacity-80 dark:bg-black/30"
						onclick={(event) => {
							event.stopPropagation();
							onJumpQuote(message.replyToId);
						}}
						><span
							class="block overflow-hidden leading-5"
							style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;max-height:2.5rem"
							>{@html renderMarkdown(quote(message))}</span
						></button
					>{/if}
				{#if message.isi}
					{@const textLines = message.isi.split(/\r?\n/)}
					<div class="break-words px-2 text-left text-sm">
						{#each textLines as line, lineIndex (lineIndex)}
							{#if lineIndex === textLines.length - 1}<div class="min-w-0">
									<span class="whitespace-pre-wrap break-words">{@html renderMarkdown(line)}</span
									><span class="float-right mt-1 ml-2 whitespace-nowrap text-[10px] opacity-60"
										>{new Date(messageTime).toLocaleTimeString('id-ID', {
											hour: '2-digit',
											minute: '2-digit'
										})}{message.updatedAt ? ' · edited' : ''}</span
									>
								</div>{:else}<div class="whitespace-pre-wrap break-words">
									{@html renderMarkdown(line)}
								</div>{/if}
						{/each}
					</div>
				{:else}<div class="mt-1 text-right text-[10px] opacity-60">
						{new Date(messageTime).toLocaleTimeString('id-ID', {
							hour: '2-digit',
							minute: '2-digit'
						})}{message.updatedAt ? ' · edited' : ''}
					</div>{/if}
			</div>
		</div>
		{#if !messagesCanScroll && isFirstVisualMessage}<div
				class="my-2 text-center text-xs opacity-70"
			>
				{formatDate(messageTime)}
			</div>{/if}
	{/each}
</div>
