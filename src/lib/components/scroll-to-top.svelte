<script lang="ts">
	import Icon from './icon.svelte';

	const SELECTOR = '[data-scroll-container]';

	let { isVisible = $bindable(false) }: { isVisible?: boolean } = $props();

	function scrollToTop() {
		const scrollContainer = document.querySelector(SELECTOR) as HTMLElement | null;
		scrollContainer?.scrollTo({ top: 0, behavior: 'smooth' });
	}

	function handleScroll() {
		const scrollContainer = document.querySelector(SELECTOR) as HTMLElement | null;
		isVisible = (scrollContainer?.scrollTop ?? 0) > 300;
	}

	// $effect (not $effect.pre): guaranteed to run after the layout DOM exists,
	// so the scroll container is always found on initial mount.
	$effect(() => {
		const scrollContainer = document.querySelector(SELECTOR);
		if (!scrollContainer) return;
		handleScroll();
		scrollContainer.addEventListener('scroll', handleScroll);
		return () => {
			scrollContainer.removeEventListener('scroll', handleScroll);
			isVisible = false;
		};
	});
</script>

{#if isVisible}
	<div class="fixed end-6 bottom-24 z-30 md:end-12 lg:end-1 lg:bottom-16">
		<button
			type="button"
			class="btn btn-lg btn-circle btn-primary"
			onclick={scrollToTop}
			aria-label="Scroll ke atas"
		>
			<Icon name="up" />
		</button>
	</div>
{/if}
