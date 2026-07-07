import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	server: {
		host: true,
		strictPort: true,
		hmr: {
			// Esto obliga a Vite a usar el puerto correcto a través del proxy de tu entorno en la nube
			clientPort: 5173 
		},
		allowedHosts: ['.github.dev', '.app.github.dev']
	}
});