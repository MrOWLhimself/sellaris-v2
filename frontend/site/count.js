import { note, view } from '../src/lib/track'

// Counts the pages people open and what they press. Never what they type.
view({ area: 'site', path: location.pathname })
document.addEventListener('click', (e) => {
  const el = e.target.closest('a, button, summary, select')
  if (!el) return
  const name = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70)
  if (name) note('click', name)
})
document.addEventListener('sent', () => note('action', 'contact_us'))
