<script lang="ts">
	import FormEnhance from '$lib/components/form-enhance.svelte';
	import Icon from '$lib/components/icon.svelte';

	let { data } = $props();
</script>

<svelte:head><title>Permohonan reset kata sandi</title></svelte:head>

<div class="card bg-base-100 rounded-box border border-none p-4 shadow-md">
	<div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<h2 class="text-xl font-bold">Permohonan Reset Kata Sandi</h2>
			<p class="text-base-content/70 text-sm">
				Verifikasi pengguna sebelum menetapkan kata sandi baru.
			</p>
		</div>
		<span class="badge badge-primary">{data.requests.length} menunggu</span>
	</div>

	{#if data.requests.length === 0}
		<div class="alert alert-info mt-4">Tidak ada permohonan reset yang menunggu.</div>
	{:else}
		<div class="mt-4 grid gap-3">
			{#each data.requests as item (item.id)}
				<article
					class="border-base-200 bg-base-100 rounded-box border p-4 shadow-sm dark:border-base-300"
				>
					<div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
						<div class="flex min-w-0 items-start gap-3">
							<div
								class="bg-primary/10 text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
							>
								<Icon name="user" class="h-5 w-5" />
							</div>
							<div class="min-w-0">
								<h3 class="truncate font-semibold">
									{item.displayName || item.usernameNormalized}
								</h3>
								<p class="text-base-content/60 truncate text-sm">{item.usernameNormalized}</p>
								<div class="mt-2 flex flex-wrap items-center gap-2 text-xs">
									<span
										class:badge-warning={item.reason === 'account_locked'}
										class:badge-info={item.reason !== 'account_locked'}
										class="badge badge-sm"
									>
										{item.reason === 'account_locked' ? 'Akun terkunci' : 'Lupa kata sandi'}
									</span>
									<span class="text-base-content/50"
										>{new Date(item.createdAt).toLocaleString('id-ID')}</span
									>
								</div>
							</div>
						</div>

						<div
							class="border-base-200 flex w-full flex-col gap-2 border-t pt-3 lg:w-auto lg:min-w-112 lg:border-t-0 lg:pt-0 dark:border-base-300"
						>
							<p class="text-base-content/60 text-xs font-medium">Tetapkan kata sandi baru</p>
							<div class="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
								<label
									class="input bg-base-200 dark:bg-base-300 w-full min-w-0 sm:flex-1 dark:border-none"
								>
									<Icon name="lock" />
									<input
										type="password"
										name="password"
										form={`reset-form-${item.id}`}
										placeholder="Kata sandi baru"
										required
									/>
								</label>
								<div class="join shrink-0">
									<FormEnhance action="?/reset" id={`reset-form-${item.id}`} class="contents">
										{#snippet children({ submitting })}
											<input type="hidden" name="requestId" value={item.id} />
											<button
												class="btn btn-primary btn-soft join-item rounded-r-none shadow-none"
												disabled={submitting}
											>
												<Icon name="save" />{submitting ? 'Menyimpan...' : 'Reset'}
											</button>
										{/snippet}
									</FormEnhance>
									<form method="POST" action="?/reject">
										<input type="hidden" name="requestId" value={item.id} />
										<button
											class="btn btn-error btn-soft join-item rounded-l-none shadow-none"
											type="submit"
										>
											<Icon name="close" />Tolak
										</button>
									</form>
								</div>
							</div>
						</div>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</div>
