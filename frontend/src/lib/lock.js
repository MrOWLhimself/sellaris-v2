// Asks for the PIN again when the phone's screen goes off or someone leaves Sellaris.
// Signing out is separate: the person stays signed in, only the screen is locked.
const LOCK = 'sellaris-locked'
const OPEN = 'sellaris-open' // lives as long as this tab, so a page that reloads itself does not ask again
const SEEN = 'sellaris-seen'
const AWAY = 60000 // how long a camera, file or WhatsApp we opened ourselves may take
const IDLE = 15 * 60000 // computers: a screen that goes off cannot be noticed, so unused time counts instead

export const isPhone = () => window.matchMedia('(pointer: coarse)').matches
const get = (s, k) => { try { return s.getItem(k) } catch { return null } }
const set = (s, k, v) => { try { if (v == null) s.removeItem(k); else s.setItem(k, v) } catch { /* storage blocked */ } }
export const startsLocked = (signedIn) => get(localStorage, LOCK) === '1' || (signedIn && get(sessionStorage, OPEN) !== '1')
export const rememberLocked = () => { set(localStorage, LOCK, '1'); set(sessionStorage, OPEN, null) }
export const rememberOpen = () => { set(localStorage, LOCK, null); set(sessionStorage, OPEN, '1'); set(localStorage, SEEN, String(Date.now())) }
export const LOCK_KEY = LOCK

let opened = 0
export const openingSomething = () => { opened = Date.now() }

// A screen on the wall must keep showing orders.
const wall = () => /^#\/(bar-flow|display)/.test(window.location.hash)

export function watchScreen(lock) {
  let leaving = false; let left = 0
  const outside = (e) => { if (e.target.closest?.('input[type=file], a[target=_blank], a[href^="tel:"], a[href^="mailto:"], a[href^="https://wa.me"]')) openingSomething() }
  const going = () => { leaving = true }
  const back = () => { leaving = false }
  const change = () => {
    if (!isPhone()) { if (document.visibilityState === 'visible') idle(); return }
    if (document.visibilityState === 'hidden') {
      if (leaving) return
      if (Date.now() - opened < 3000) { left = Date.now(); opened = 0; set(localStorage, LOCK, '1') } else lock()
    } else if (left) {
      const late = Date.now() - left > AWAY
      left = 0
      if (late) lock(); else set(localStorage, LOCK, null)
    }
  }
  let wrote = 0
  const touched = () => { if (Date.now() - wrote > 5000) { idle(); wrote = Date.now(); set(localStorage, SEEN, String(wrote)) } }
  function idle() { if (!isPhone() && !wall() && Date.now() - Number(get(localStorage, SEEN) || Date.now()) > IDLE) lock() }
  const timer = setInterval(idle, 20000)
  const kinds = ['pointerdown', 'keydown', 'scroll']
  document.addEventListener('click', outside, true); document.addEventListener('visibilitychange', change)
  window.addEventListener('pagehide', going); window.addEventListener('pageshow', back)
  kinds.forEach((k) => window.addEventListener(k, touched, true))
  return () => {
    clearInterval(timer); document.removeEventListener('click', outside, true); document.removeEventListener('visibilitychange', change)
    window.removeEventListener('pagehide', going); window.removeEventListener('pageshow', back)
    kinds.forEach((k) => window.removeEventListener(k, touched, true))
  }
}
export { wall as wallScreen }
