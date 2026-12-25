import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { fileURLToPath } from 'url'

const dir = path.dirname(fileURLToPath(import.meta.url))

// sellarisapp.com: the public landing page (plain HTML) and /admin/ (React).
// The app businesses use is the main build, served from v.sellarisapp.com.
export default defineConfig({
  root: path.join(dir, 'site'),
  envDir: dir,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.join(dir, 'src') } },
  build: {
    outDir: path.join(dir, 'dist-site'),
    emptyOutDir: true,
    rollupOptions: { input: [path.join(dir, 'site/index.html'), path.join(dir, 'site/admin/index.html')] },
  },
})
