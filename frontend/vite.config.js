import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  // Relative paths: the same build works at a domain root or in a subfolder.
  base: './',
  plugins: [
    react({ jsxImportSource: '@/i18n' }),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // App-shell caching only (JS/CSS/HTML/icons) — NOT Supabase API
      // responses. Live business data (stock, orders) must never be
      // served stale; the app shell loading offline is what lets the
      // POS offline-sale queue (hand-built separately) actually run.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [], // deliberately empty — no caching of API calls
      },
      manifest: {
        name: 'Sellaris',
        short_name: 'Sellaris',
        description: 'Your till, stock, staff and money in one place.',
        theme_color: '#1B0D35',
        background_color: '#6A3CB5',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
