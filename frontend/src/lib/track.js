// Counts page views, clicks and actions for the super admin. It sends no names, no amounts and nothing a person typed, and it keeps nothing on the device.
const URL_ = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
// People whose browser asks not to be counted are not counted.
const off = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'
const query = new URLSearchParams(window.location.search)
const host = () => { try { return document.referrer ? new URL(document.referrer).hostname : '' } catch { return '' } }
const source = query.get('utm_source') || (query.get('gclid') ? 'google' : query.get('fbclid') ? 'facebook' : host())
const campaign = query.get('utm_campaign') || ''
const who = { token: null, tenant: null }
export function setVisitor(v) { Object.assign(who, v) }

let queue = []
let timer = null
let where = null // { area, path, web }
let since = Date.now()

function send(leaving) {
  clearTimeout(timer); timer = null
  if (!queue.length || (!leaving && !navigator.onLine)) return
  const all = queue.splice(0, 200); const groups = new Map()
  for (const e of all) { const k = `${e.area} ${e.web || ''}`; groups.set(k, [...(groups.get(k) || []), e]) }
  for (const list of groups.values()) for (let i = 0; i < list.length; i += 50) {
    const events = list.slice(i, i + 50).map(({ kind, path, name, secs, at }) => ({ kind, path, name, secs, ago: Math.round((Date.now() - at) / 1000) }))
    fetch(`${URL_}/rest/v1/rpc/track`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: KEY, ...(who.token ? { Authorization: `Bearer ${who.token}` } : {}) },
      body: JSON.stringify({ p: { area: list[0].area, web: list[0].web, tenant: who.tenant, source, campaign, events } }) }).catch(() => {})
  }
}
export function note(kind, name, more = {}) {
  if (off || !where || queue.length >= 300) return
  queue.push({ ...where, kind, name, at: Date.now(), ...more })
  if (kind === 'click') send(true) // a click often leaves the page
  else timer ??= setTimeout(send, 1200)
}
function spent() { const secs = Math.round((Date.now() - since) / 1000); since = Date.now(); if (where && secs >= 1) note('time', undefined, { secs: Math.min(secs, 1800) }) }
export function view(place) {
  if (where?.path === place.path) return
  spent(); where = place; since = Date.now(); note('view')
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { spent(); send(true) } else since = Date.now() })
window.addEventListener('pagehide', () => { spent(); send(true) })
window.addEventListener('online', () => send())
