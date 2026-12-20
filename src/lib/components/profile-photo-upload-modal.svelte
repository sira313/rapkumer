<script lang="ts">
	import { enhance } from '$app/forms';
	import { hideModal } from '$lib/components/global-modal.svelte';
	import { toast } from '$lib/components/toast.svelte';

	let { onSaved = () => {} }: { onSaved?: () => void } = $props();
	let submitting = $state(false);
</script>

<form
	method="POST"
	action="?/uploadPhoto"
	enctype="multipart/form-data"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				await update({ reset: true });
				onSaved();
				hideModal();
				toast({ message: 'Foto profil berhasil diperbarui.', type: 'success' });
			} else if (result.type === 'failure') {
				toast({
					message: String(result.data?.message ?? 'Gagal menyimpan foto profil.'),
					type: 'error'
				});
			}
		};
	}}
	class="space-y-4"
>
	<fieldset class="fieldset">
		<legend class="fieldset-legend">Pilih foto profil</legend>
		<input
			class="file-input w-full"
			type="file"
			name="fotoProfil"
			accept="image/jpeg,image/jpg,image/webp"
			required
		/>
		<p class="text-base-content/70 text-xs">Format JPG, JPEG, atau WEBP, maksimal 500 KB.</p>
	</fieldset>
	<div class="flex justify-end gap-2">
		<button type="button" class="btn btn-ghost" onclick={hideModal}>Batal</button>
		<button type="submit" class="btn btn-primary" disabled={submitting}
			>{submitting ? 'Menyimpan...' : 'Simpan'}</button
		>
	</div>
</form>
