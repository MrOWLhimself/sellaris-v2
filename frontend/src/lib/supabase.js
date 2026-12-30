import { createClient } from '@supabase/supabase-js'
import { countingFetch } from '@/lib/trackApp'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  console.warn('Supabase env vars missing — check .env.local (see .env.example)')
}

export const supabase = createClient(url, key, { global: { fetch: countingFetch } })
