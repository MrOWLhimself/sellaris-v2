const form = document.getElementById('form'); const problem = document.getElementById('problem')
const about = new URLSearchParams(location.search).get('about')
if ([...form.about.options].some((o) => o.value === about)) form.about.value = about
form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const button = form.querySelector('button'); problem.textContent = ''; button.disabled = true; button.textContent = 'Sending…'
  try {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/contact_us`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key }, body: JSON.stringify({ p: Object.fromEntries(new FormData(form)) }) })
    if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.code === 'P0001' ? b.message : 'Your message could not be sent. Try again shortly.') }
    const done = document.createElement('div'); done.className = 'sent'; done.setAttribute('role', 'status'); done.tabIndex = -1
    done.innerHTML = '<h2>We have your message.</h2><p>We will answer on the phone number or email you gave.</p>'
    form.replaceWith(done); done.focus(); document.dispatchEvent(new Event('sent'))
  } catch (err) { problem.textContent = err instanceof TypeError ? 'There is no internet. Check your connection and try again.' : err.message; button.disabled = false; button.textContent = 'Send message' }
})
