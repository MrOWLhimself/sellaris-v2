import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { build, PAGES, sitemap } from './site/build.js'

const dir = path.dirname(fileURLToPath(import.meta.url))
const company = { name: 'company', transformIndexHtml: { order: 'pre', handler: (html) => build(html).replaceAll('%API%', `${process.env.VITE_SUPABASE_URL || 'https://wguxhkuigcotsevvcerk.supabase.co'}/functions/v1/api/v1`) } }

// sellarisapp.com/name opens a business's website. The page needs the database address and its public key.
const names = { name: 'names', generateBundle() {
  const env = loadEnv('production', dir)
  this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
  this.emitFile({ type: 'asset', fileName: 'open.php', source: fs.readFileSync(path.join(dir, 'site/open.php'), 'utf8').replaceAll('%URL%', env.VITE_SUPABASE_URL).replaceAll('%KEY%', env.VITE_SUPABASE_PUBLISHABLE_KEY).replaceAll('%APP%', env.VITE_APP_URL || 'https://v.sellarisapp.com') })
} }

// sellarisapp.com: the public landing page (plain HTML) and /admin/ (React).
// The app businesses use is the main build, served from v.sellarisapp.com.
export default defineConfig({
  root: path.join(dir, 'site'),
  envDir: dir,
  plugins: [react(), tailwindcss(), company, names],
  resolve: { alias: { '@': path.join(dir, 'src') } },
  build: {
    outDir: path.join(dir, 'dist-site'),
    emptyOutDir: true,
    rollupOptions: { input: [...PAGES, 'admin/', 'lost/'].map((p) => path.join(dir, 'site', p, 'index.html')) },
  },
})
