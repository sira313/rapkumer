<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import Icon from '$lib/components/icon.svelte';

	let {
		users = [],
		currentUserId,
		selectingConversations,
		selectedConversationIds,
		onOpen,
		onToggle,
		onContextMenu,
		lastMessage,
		unread
	}: {
		users?: any[];
		currentUserId?: number;
		selectingConversations: boolean;
		selectedConversationIds: number[];
		onOpen: (id: number) => void;
		onToggle: (id: number) => void;
		onContextMenu: (event: MouseEvent, id: number) => void;
		lastMessage: (id: number) => string;
		unread: (id: number) => number;
	} = $props();
</script>

<div class="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
	{#each users as user (user.id)}
		{#if user.id !== currentUserId}
			<button
				type="button"
				class="btn btn-ghost h-auto min-h-12 w-full justify-start px-2 py-2 text-left"
				onclick={() => onOpen(user.id)}
				oncontextmenu={(event) => onContextMenu(event, user.id)}
			>
				{#if selectingConversations}<input
						class="checkbox checkbox-sm mr-2"
						type="checkbox"
						checked={selectedConversationIds.includes(user.id)}
						onclick={(event) => event.stopPropagation()}
						onchange={() => onToggle(user.id)}
						aria-label={`Pilih ${user.namaLengkap || user.username}`}
					/>{/if}
				<div class="avatar indicator mr-2">
					<span
						class="indicator-item status status-success -translate-x-1"
						class:hidden={!user.online}
					></span>
					<div class="w-9 rounded-full bg-base-300">
						{#if user.fotoUrl}<img src={user.fotoUrl} alt="" />{:else}<Icon
								name="user"
								class="m-2 text-xl"
							/>{/if}
					</div>
				</div>
				<span class="min-w-0 flex-1">
					<strong class="block truncate">{user.namaLengkap || user.username}</strong>
					<small class="text-base-content/60 block truncate">{lastMessage(user.id)}</small>
				</span>
				{#if unread(user.id)}<span class="badge badge-primary badge-sm">{unread(user.id)}</span
					>{/if}
			</button>
		{/if}
	{/each}
</div>
