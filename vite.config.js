import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    // Offline-first: o service worker guarda a app (HTML, JS, CSS, ícones e o .wasm do
    // leitor de códigos) para abrir sem rede. Os dados já vivem no IndexedDB.
    // Só no build (npm run build / preview); em dev fica desligado para não interferir
    // com o hot reload nem com os testes Katalon.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.ico', 'favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'SmartPantry',
        short_name: 'SmartPantry',
        description: 'Gere a tua despensa, evita desperdício e cozinha com o que tens em casa.',
        lang: 'pt-PT',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f2f5f1',
        background_color: '#f2f5f1',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2,wasm}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Fotos das receitas (Spoonacular): continuam visíveis nas receitas guardadas sem rede
            urlPattern: ({ url }) => url.hostname.endsWith('spoonacular.com') && /\.(jpe?g|png|webp)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'recipe-images',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  // O Vite procura dependências em todos os .html do projeto, incluindo os relatórios
  // do Katalon (testes-cucumber/Reports). Isso dava erro no arranque e podia recarregar
  // a página a meio de um teste. Só o index.html é a app.
  optimizeDeps: {
    entries: ['index.html'],
  },
  server: {
    watch: {
      ignored: ['**/testes-cucumber/**', '**/coverage/**', '**/dist/**'],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,vue}'],
      exclude: ['src/**/*.spec.js', 'src/main.js'],
    },
  },
})