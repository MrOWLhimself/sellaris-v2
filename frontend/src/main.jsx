import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { supabase } from '@/lib/supabase'

// Emailed links (confirm email, reset password) carry their result after the #,
// which is also where our page addresses live. Let sign-in read it first, then
// send the person to the right page.
async function readEmailLink() {
  // Paystack sends the payer back with ?reference=... in the address.
  const paid = new URLSearchParams(window.location.search).get('reference')
  if (paid?.startsWith('pay_')) { window.history.replaceState(null, '', `${window.location.pathname}#/paid?reference=${encodeURIComponent(paid)}`); return }
  if (paid) { window.history.replaceState(null, '', `${window.location.pathname}#/settings/billing?reference=${encodeURIComponent(paid)}`); return }
  const params = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''))
  if (!params.has('access_token') && !params.has('error_description')) return
  const recovery = params.get('type') === 'recovery'
  const problem = params.get('error_description')
  await supabase.auth.initialize()
  const next = problem ? `#/login?problem=${encodeURIComponent(problem)}` : recovery ? '#/reset-password' : '#/'
  window.history.replaceState(null, '', window.location.pathname + next)
}

readEmailLink().catch(() => {}).finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
