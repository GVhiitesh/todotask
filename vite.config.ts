import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['cadence-mark.svg', 'cadence-192.svg', 'cadence-512.svg', 'sw-notifications.js'],
      manifest: {
        name: 'Cadence — Personal Weekly Tasks & Reminders',
        short_name: 'Cadence',
        description:
          'Local-first personal weekly task planner and persistent reminder system.',
        theme_color: '#1D6FF2',
        background_color: '#101012',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: 'cadence-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'cadence-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        importScripts: ['sw-notifications.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      },
    }),
  ],
});
