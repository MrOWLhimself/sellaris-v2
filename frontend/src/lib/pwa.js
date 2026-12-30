import { useSyncExternalStore } from 'react'
import { rpc } from '@/lib/api'
import { deviceMode } from '@/lib/floor'

// Installing, updating and alerts on this phone. Read with usePwa().
let state = { canInstall: false, update: null }
const listeners = new Set()
export const setPwa = (patch) => { state = { ...state, ...patch }; listeners.forEach((f) => f()) }
export const usePwa = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, () => state)

export const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

// A light tap you can feel, on phones that have it.
export const tap = () => { try { navigator.vibrate?.(8) } catch { /* not on this phone */ } }

let ask = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; setPwa({ canInstall: true }) })
window.addEventListener('appinstalled', () => { ask = null; setPwa({ canInstall: false }) })
export async function install() {
  if (!ask) return
  const mine = ask; ask = null
  mine.prompt(); await mine.userChoice; setPwa({ canInstall: false })
}

// ---------- Alerts when the phone is locked ----------
const WANTED = 'sellaris-push'
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
export const pushWanted = () => localStorage.getItem(WANTED) === '1'
export const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && deviceMode() !== 'shared'
export const pushBlocked = () => 'Notification' in window && Notification.permission === 'denied'
const timed = (p, ms, text) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(text)), ms))])

async function tie(tenantId) {
  const key = await rpc('push_key')
  if (!key) throw new Error('Alerts are still being set up. Try again in a few minutes.')
  const reg = await timed(navigator.serviceWorker.ready, 15000, 'Sellaris is still being saved on this phone. Try again in a minute.')
  let sub = await reg.pushManager.getSubscription()
  const old = sub?.options?.applicationServerKey && new Uint8Array(sub.options.applicationServerKey)
  if (old && old.join() !== unb64(key).join()) { await sub.unsubscribe(); sub = null }
  try { sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64(key) }) } catch { throw new Error('This browser could not switch on alerts. Try Chrome, or install Sellaris on your home screen first.') }
  const { endpoint, keys } = sub.toJSON()
  await rpc('push_on', { p_tenant_id: tenantId, p_endpoint: endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth })
}
export async function pushOn(tenantId) {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Alerts are blocked for Sellaris. Allow notifications in your phone or browser settings, then try again.')
  await tie(tenantId)
  localStorage.setItem(WANTED, '1')
}
// Each time someone opens the app or signs in, this phone's alerts go to them.
export async function pushKeep(tenantId) {
  if (!canPush() || !pushWanted() || Notification.permission !== 'granted' || !navigator.onLine) return
  await tie(tenantId)
}
export async function pushOff() {
  localStorage.removeItem(WANTED)
  if (!('serviceWorker' in navigator)) return
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager?.getSubscription()
  if (!sub) return
  await sub.unsubscribe().catch(() => {}) // from now on the phone refuses them, even if the next line cannot reach us
  await rpc('push_off', { p_endpoint: sub.endpoint }).catch(() => {})
}
export const setBadge = (n) => { try { (n > 0 ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}) } catch { /* not on this phone */ } }
