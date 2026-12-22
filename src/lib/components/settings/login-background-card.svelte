<script lang="ts">
	import Icon from '$lib/components/icon.svelte';
	import { onMount } from 'svelte';
	import { toast } from '$lib/components/toast.svelte';

	let hasImage = $state(false);
	let revision = $state(0);
	let busy = $state(false);
	const imageUrl = () => `/api/login-background?v=${revision}`;

	onMount(async () => {
		hasImage = (await fetch(imageUrl(), { cache: 'no-store' })).ok;
	});

	async function handleFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		busy = true;
		try {
			const form = new FormData();
			form.append('background', file);
			const response = await fetch('/api/login-background', { method: 'POST', body: form });
			if (!response.ok) throw new Error('Upload gagal');
			revision += 1;
			hasImage = true;
			toast('Latar login berhasil diunggah.', 'success');
		} catch {
			toast('Gagal mengunggah latar login.', 'error');
		} finally {
			busy = false;
		}
	}

	async function removeImage() {
		busy = true;
		try {
			const response = await fetch('/api/login-background', { method: 'DELETE' });
			if (!response.ok) throw new Error('Hapus gagal');
			hasImage = false;
			revision += 1;
			toast('Latar login dihapus.', 'success');
		} catch {
			toast('Gagal menghapus latar login.', 'error');
		} finally {
			busy = false;
		}
	}
</script>

<section class="card bg-base-100 rounded-lg border border-none p-6 shadow-md">
	<header class="mb-4 space-y-2">
		<h2 class="text-xl font-semibold">Latar Belakang Halaman Login</h2>
		<p class="text-base-content/70 text-sm">
			Unggah gambar untuk menggantikan latar card sebelah kiri pada halaman login. Bila tidak
			diunggah, latar bawaan tetap dipakai.
		</p>
	</header>
	<div class="bg-base-200 rounded-lg border border-base-300 p-4">
		<div
			class="bg-base-100 flex min-h-24 items-center justify-center rounded border border-base-300 p-2"
		>
			{#if hasImage}
				<img src={imageUrl()} alt="Pratinjau latar login" class="max-h-48 w-full object-contain" />
			{:else}
				<span class="text-base-content/50 text-sm">Belum diunggah — memakai latar bawaan</span>
			{/if}
		</div>
		<div class="mt-3 flex flex-wrap items-center gap-2">
			<label class="btn btn-sm btn-soft shadow-none" class:btn-disabled={busy}>
				<Icon name="import" />{busy ? 'Mengunggah…' : hasImage ? 'Ganti' : 'Unggah'}
				<input
					type="file"
					accept="image/jpeg,image/png,image/webp,image/gif"
					class="sr-only"
					disabled={busy}
					onchange={handleFile}
				/>
			</label>
			{#if hasImage}
				<button
					class="btn btn-sm btn-error btn-soft shadow-none"
					type="button"
					disabled={busy}
					onclick={removeImage}><Icon name="del" />Hapus</button
				>
			{/if}
		</div>
	</div>
</section>
