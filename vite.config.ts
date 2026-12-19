import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'demo-strips/*.png',
        'sample-invoice.csv',
        'datasets/*.json',
      ],
      manifest: {
        name: 'BatchGuard — Medicine Batch Quality Alert Monitor',
        short_name: 'BatchGuard',
        description:
          'Scan medicine strips, verify batches against CDSCO NSQ and spurious drug alert datasets, manage a personal cabinet, and screen pharmacy invoices offline.',
        theme_color: '#0A1B33',
        background_color: '#F3F7FB',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,csv,wasm,gz}'],
        globIgnores: [
          'tesseract/tesseract-core.js',
          'tesseract/tesseract-core.wasm',
          'tesseract/tesseract-core.wasm.js',
          'tesseract/tesseract-core-simd.js',
          'tesseract/tesseract-core-simd.wasm',
          'tesseract/tesseract-core-simd.wasm.js',
        ],
        maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/tesseract\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'batchguard-tesseract-assets',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
  },
});
