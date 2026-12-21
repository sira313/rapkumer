import tailwindcss from '@tailwindcss/vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
	const isProd = mode === 'production';

	return {
		plugins: [tailwindcss(), sveltekit(), devtoolsJson()],
		server: isProd
			? undefined
			: {
					// Cloudflare Quick Tunnels use a new random hostname each run.
					// Keep this development-only; production remains restricted.
					allowedHosts: true
				},
		build: {
			minify: isProd ? 'esbuild' : false,
			cssMinify: isProd
		},
		esbuild: isProd
			? {
					drop: ['debugger']
				}
			: undefined
	};
});
