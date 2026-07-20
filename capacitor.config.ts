import type { CapacitorConfig } from '@capacitor/cli';

// ⚠️ FIX CRÍTICO: antes existía un bloque `server: { url: 'http://...' }`
// que le ordenaba al WebView cargar TODA la interfaz (HTML/JS/CSS) desde
// un servidor remoto por red, ignorando los archivos locales ya
// empaquetados en `webDir: 'build'` (que sí sirven 100% offline gracias a
// @sveltejs/adapter-static). Eso causaba pantalla en blanco total si el
// dispositivo arrancaba sin internet o sin alcance a esa IP: el WebView
// nunca llegaba a intentar usar los archivos locales.
//
// Ahora, sin `server.url`, Capacitor carga siempre la app desde los
// archivos locales de `build/` (vía capacitor://localhost), que sí
// funcionan sin conexión. La comunicación con PocketBase sigue siendo un
// tema aparte (fetch/red interno de la app, no la carga del shell).
const config: CapacitorConfig = {
  appId: 'com.diablitoburger.app',
  appName: 'diablito-pedidos',
  webDir: 'build',
  server: {
    // 🚨 CRUCIAL: Permite que la app envíe y reciba datos de esta IP por HTTP
    allowNavigation: ['100.111.252.75:8090', '100.111.252.75']
  }
};

export default config;