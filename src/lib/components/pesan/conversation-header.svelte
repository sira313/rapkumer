<script lang="ts">
	/* eslint-disable @typescript-eslint/no-explicit-any */
	import Icon from '$lib/components/icon.svelte';

	let {
		selectedUser,
		selectingConversations,
		selectedConversationCount,
		onBack,
		onTogglePicker,
		onDeleteHistory,
		onRequestNotifications
	}: {
		selectedUser: any;
		selectingConversations: boolean;
		selectedConversationCount: number;
		onBack: () => void;
		onTogglePicker: () => void;
		onDeleteHistory: () => void;
		onRequestNotifications: () => void;
	} = $props();
</script>

<header
	class="border-base-300 sticky top-0 flex w-full shrink-0 items-center gap-2 border-b bg-base-100 p-3 lg:px-0 lg:pt-1 dark:border-none dark:bg-base-200"
>
	{#if selectedUser}
		<button
			type="button"
			class="btn btn-ghost btn-square btn-sm tooltip relative z-[60] shrink-0 shadow-none"
			data-tip="Kembali"
			aria-label="Kembali ke daftar pesan"
			onclick={onBack}><Icon name="left" /></button
		>
		<div class="avatar indicator shrink-0">
			<span
				class="indicator-item status status-success -translate-x-1"
				class:hidden={!selectedUser.online}
			></span>
			<div class="w-9 rounded-full bg-base-300">
				{#if selectedUser.fotoUrl}<img src={selectedUser.fotoUrl} alt="" />{:else}<Icon
						name="user"
						class="m-2 text-xl"
					/>{/if}
			</div>
		</div>
		<div class="min-w-0 flex-1 basis-0">
			<h2 class="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-sm font-bold">
				{selectedUser.namaLengkap || selectedUser.username}
			</h2>
			<p class="text-base-content/60 text-xs">Pesan</p>
		</div>
	{:else}
		<div class="flex items-center gap-2 whitespace-nowrap">
			<button
				type="button"
				class="btn btn-ghost btn-square btn-sm"
				onclick={onTogglePicker}
				aria-label={selectingConversations ? 'Batal memilih percakapan' : 'Pilih percakapan'}
				><Icon name={selectingConversations ? 'close' : 'message-square'} class="text-xl" /></button
			>
			<h2 class="text-sm font-bold">Daftar pesan</h2>
		</div>
	{/if}
	{#if !selectedUser}<div class="flex-1"></div>{/if}
	{#if !selectedUser}<button
			type="button"
			class="btn btn-ghost btn-square btn-sm tooltip tooltip-left shadow-none"
			data-tip={selectedConversationCount ? 'Hapus riwayat pesan' : 'Aktifkan notifikasi'}
			onclick={selectedConversationCount ? onDeleteHistory : onRequestNotifications}
			aria-label={selectedConversationCount ? 'Hapus riwayat pesan' : 'Aktifkan notifikasi'}
			><Icon
				name={selectedConversationCount ? 'del' : 'bell'}
				class={`text-xl ${selectedConversationCount ? 'text-error' : ''}`}
			/></button
		>{/if}
</header>
