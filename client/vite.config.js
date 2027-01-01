/** @file client/vite.config.js - Configures Vite, React, PWA, and shared-source access. @explain Vite serves the React client and bundles shared constants from the repository root. The PWA plugin generates a service worker and manifest using the canonical product name. @dependsOn Vite, React plugin, vite-plugin-pwa, shared/constants/app.js @usedBy npm run dev:client and client build @contract none @status real */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { APP_NAME, APP_TAGLINE } from '../shared/constants/app.js';

// Development uses live modules. Retire an older production worker on this origin
// so its cached shell cannot hide changes made by the dev server.
function developmentWorkerReset() {
  return {
    name: 'development-worker-reset',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== '/sw.js') return next();
        response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end("self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', event => event.waitUntil(self.registration.unregister()));");
      });
    },
  };
}

export default defineConfig({
  cacheDir: '../.vite-cache',
  plugins: [developmentWorkerReset(), { name: 'app-title', transformIndexHtml: (html) => html.replace('<title>Application</title>', `<title>${APP_NAME}</title>`) }, react(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icons/*'],
    manifest: {
      name: APP_NAME,
      short_name: APP_NAME,
      description: APP_TAGLINE,
      theme_color: '#134e4a',
      background_color: '#f7faf9',
      display: 'standalone',
      start_url: '/',
      icons: [
        { src: '/icons/app-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/app-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icons/app.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,json,svg,png}'],
      globIgnores: ['**/mossline-*.png'],
      maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      navigateFallbackDenylist: [/^\/api/],
    },
  })],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/ocr': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/extract': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/parse': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/match': { target: 'http://127.0.0.1:4000', changeOrigin: true },
    },
    fs: { allow: ['..'] },
  },
  preview: { host: '0.0.0.0', port: 3000 },
});
