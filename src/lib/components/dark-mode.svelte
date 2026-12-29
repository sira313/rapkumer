<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './icon.svelte';

	const STORAGE_KEY = 'dark-mode';
	const LIGHT_THEME = 'light';
	const DARK_THEME = 'dark';

	let isDark = false;
	let hasStoredPreference = false;
	let mediaQuery: MediaQueryList | null = null;

	function resolveStoredTheme(raw: string | null) {
		if (!raw) return null;
		if (raw === DARK_THEME || raw === LIGHT_THEME) return raw;
		if (raw === 'true' || raw === 'false') {
			return raw === 'true' ? DARK_THEME : LIGHT_THEME;
		}
		return null;
	}

	function applyTheme(theme: string, persist: boolean) {
		document.documentElement.setAttribute('data-theme', theme);
		if (persist) {
			localStorage.setItem(STORAGE_KEY, theme);
		} else if (!hasStoredPreference) {
			localStorage.removeItem(STORAGE_KEY);
		}
	}

	function handleSystemChange(event: MediaQueryListEvent) {
		if (hasStoredPreference) return;
		const theme = event.matches ? DARK_THEME : LIGHT_THEME;
		isDark = theme === DARK_THEME;
		applyTheme(theme, false);
	}

	function handleToggle(event: Event) {
		isDark = (event.currentTarget as HTMLInputElement).checked;
		hasStoredPreference = true;
		applyTheme(isDark ? DARK_THEME : LIGHT_THEME, true);
	}

	onMount(() => {
		const storedTheme = resolveStoredTheme(localStorage.getItem(STORAGE_KEY));
		if (storedTheme) {
			hasStoredPreference = true;
			isDark = storedTheme === DARK_THEME;
		} else {
			mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
			isDark = mediaQuery.matches;
			mediaQuery.addEventListener('change', handleSystemChange);
		}
		applyTheme(isDark ? DARK_THEME : LIGHT_THEME, hasStoredPreference);
		return () => {
			mediaQuery?.removeEventListener('change', handleSystemChange);
		};
	});
</script>

<label
	class="btn btn-ghost btn-circle relative shadow-none"
	title={isDark ? 'Mode terang' : 'Mode gelap'}
	aria-label="Ganti tema warna"
>
	<input
		type="checkbox"
		class="absolute inset-0 size-full cursor-pointer opacity-0"
		aria-label="Ganti tema warna"
		value={DARK_THEME}
		bind:checked={isDark}
		on:change={handleToggle}
	/>
	<span class="sun absolute text-xl">
		<Icon name="sun" />
	</span>
	<span class="moon absolute text-xl">
		<Icon name="moon" />
	</span>
</label>

<style>
	span {
		transition:
			opacity 0.2s,
			rotate 0.2s;
	}
	:global(html:not([data-theme='dark'])) .sun,
	:global(html[data-theme='dark']) .moon {
		opacity: 0;
		rotate: 45deg;
	}
	label:has(:focus-visible) {
		outline: 2px solid currentColor;
	}
</style>
