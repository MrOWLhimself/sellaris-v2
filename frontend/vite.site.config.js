import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const dir = path.dirname(fileURLToPath(import.meta.url))
// Who runs Sellaris, shown on the contact, privacy and terms pages. Empty lines in company.json stay hidden.
const part = (name) => fs.readFileSync(path.join(dir, `site/parts/${name}.html`), 'utf8')
const about = JSON.parse(fs.readFileSync(path.join(dir, 'site/company.json'), 'utf8'))
const company = { name: 'company', transformIndexHtml: { order: 'pre', handler: (html) => html
  .replace('<!--top-->', () => part('top')).replace('<!--bottom-->', () => part('bottom')).replaceAll('%API%', `${process.env.VITE_SUPABASE_URL || 'https://wguxhkuigcotsevvcerk.supabase.co'}/functions/v1/api/v1`)
  .replace('%RUN%', about.name ? `Sellaris is run by ${about.name}. ` : '').replace('%BY%', about.name ? ` run by ${about.name}` : '')
  .replace('<!--company-->', [about.name && `<p>${about.name}${about.registration ? `, ${about.registration}` : ''}</p>`, about.address && `<p>${about.address}</p>`, about.email && `<p><a href="mailto:${about.email}">${about.email}</a></p>`, about.phone && `<p>${about.phone}</p>`].filter(Boolean).join('')) } }

// sellarisapp.com/name opens a business's website. The page needs the database address and its public key.
const names = { name: 'names', generateBundle() {
  const env = loadEnv('production', dir)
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
    rollupOptions: { input: ['', 'admin/', 'contact/', 'privacy/', 'terms/', 'developers/'].map((p) => path.join(dir, 'site', p, 'index.html')) },
  },
})
