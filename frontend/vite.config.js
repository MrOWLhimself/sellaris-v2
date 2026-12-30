import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// own.php shows a business's website at its own address. It needs the database address and its public key.
const own = { name: 'own', generateBundle() {
  const env = loadEnv('production', __dirname)
  this.emitFile({ type: 'asset', fileName: 'own.php', source: fs.readFileSync(path.join(__dirname, 'site/own.php'), 'utf8').replaceAll('%URL%', env.VITE_SUPABASE_URL).replaceAll('%KEY%', env.VITE_SUPABASE_PUBLISHABLE_KEY) })
} }

export default defineConfig({
  // Relative paths: the same build works at a domain root or in a subfolder.
  base: './',
  plugins: [
    react({ jsxImportSource: '@/i18n' }),
    tailwindcss(),
    own,
    VitePWA({
      registerType: 'prompt', // the app says when a new version is ready
      // App-shell caching only (JS/CSS/HTML/icons) — NOT Supabase API
      // responses. Live business data (stock, orders) must never be
      // served stale; the app shell loading offline is what lets the
      // POS offline-sale queue (hand-built separately) actually run.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        globIgnores: ['push.js', 'app-*.webp'],
        importScripts: ['push.js'], // alerts on a locked phone
        clientsClaim: true, // works without internet from the first visit
        navigateFallback: 'index.html',
        runtimeCaching: [], // deliberately empty — no caching of API calls
      },
      manifest: {
        name: 'Sellaris',
        short_name: 'Sellaris',
        description: 'Your POS, stock, staff and money in one place.',
        theme_color: '#0F1117',
        background_color: '#0F1117',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        id: '/',
        screenshots: [['app-1.webp', 'See how the business is doing'], ['app-2.webp', 'Sell in a few taps'], ['app-3.webp', 'Take orders at the table']].map(([src, label]) => ({ src, label, sizes: '780x1688', type: 'image/webp', form_factor: 'narrow' })),
        start_url: './',
        categories: ['business', 'finance'],
        shortcuts: [{ name: 'New sale', url: './#/pos' }, { name: 'Tables', url: './#/serve' }, { name: 'Clock in', url: './#/my-work' }].map((s) => ({ ...s, icons: [{ src: 'pwa-192.png', sizes: '192x192' }] })),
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
