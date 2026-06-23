import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  // Preprocesador necesario para que entienda TypeScript y CSS moderno
  preprocess: vitePreprocess(),
  
  kit: {
    adapter: adapter({
      // El fallback crea un index.html base para que Capacitor intercepte las rutas
      fallback: 'index.html',
      pages: 'build',
      assets: 'build',
      precompress: false,
      strict: true
    })
  }
};

export default config;