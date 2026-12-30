import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { supabase } from '@/lib/supabase'
import { startLanguage } from '@/i18n'
import '@/lib/app'
import { startUpdates } from '@/lib/updates'
import { startCounting } from '@/lib/trackApp'

// Emailed links (confirm email, reset password) carry their result after the #,
// which is also where our page addresses live. Let sign-in read it first, then
// send the person to the right page.
async function readEmailLink() {
  // Paystack sends the payer back with ?reference=... in the address.
  const paid = new URLSearchParams(window.location.search).get('reference')
  if (paid?.startsWith('pay_')) { window.history.replaceState(null, '', `${window.location.pathname}#/paid?reference=${encodeURIComponent(paid)}`); return }
  if (paid) { window.history.replaceState(null, '', `${window.location.pathname}#/settings/billing?reference=${encodeURIComponent(paid)}`); return }
  // The bank's page sends people back with ?bank=..., and sometimes a code.
  const query = new URLSearchParams(window.location.search)
  if (query.get('bank')) { window.history.replaceState(null, '', `${window.location.pathname}#/finance/bank?${new URLSearchParams({ bank: query.get('bank'), ...(query.get('code') ? { code: query.get('code') } : {}) })}`); return }
  const params = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''))
  if (!params.has('access_token') && !params.has('error_description')) return
  const recovery = params.get('type') === 'recovery'
  const problem = params.get('error_description')
  await supabase.auth.initialize()
  const next = problem ? `#/login?problem=${encodeURIComponent(problem)}` : recovery ? '#/reset-password' : '#/'
  window.history.replaceState(null, '', window.location.pathname + next)
}

startUpdates()
Promise.allSettled([readEmailLink(), startLanguage()]).then(() => {
  startCounting()
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
