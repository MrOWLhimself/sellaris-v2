import { rpc } from '@/lib/api'
import { callServer } from '@/lib/billing'

const bad = (e) => (e?.name === 'NotAllowedError' ? new Error('Your fingerprint was not read. Try again.') : e?.name === 'InvalidStateError' ? new Error('This phone is already set up.') : e)
export const canUseFinger = async () => !!window.PublicKeyCredential && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false)
function deviceName() {
  const ua = navigator.userAgent
  const what = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (navigator.userAgentData?.mobile === false ? 'Android tablet' : 'Android phone') : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows computer' : 'Computer'
  return `${what}, ${/Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : 'Safari'}`
}
// Sets up this phone (add), or proves who is clocking in (clock). The phone does the reading; we only get a signed answer.
export async function finger(tenantId, kind) {
  if (!await canUseFinger()) throw new Error('This device has no fingerprint or face unlock set up. Turn it on in the phone’s settings, or use another phone.')
  const { startAuthentication, startRegistration } = await import('@simplewebauthn/browser')
  const t = await callServer('passkey', { action: 'begin', kind, tenant_id: tenantId })
  let response
  try { response = await (kind === 'add' ? startRegistration : startAuthentication)({ optionsJSON: t.options }) } catch (e) { throw bad(e) }
  return (await callServer('passkey', { action: 'finish', try: t.try, response, device: deviceName() })).try
}
export const whereAmI = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error('This device cannot share its location.'))
  navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }), (e) => no(new Error(e.code === 1 ? 'Allow your location for Sellaris in the browser, then try again.' : 'Your location could not be found. Go near a window and try again.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 })
})
export async function clockNow(tenantId, branchId) {
  const rules = await rpc('clock_rules', { p_tenant_id: tenantId })
  if (rules.fingerprint && !rules.ready) await finger(tenantId, 'add')
  const at = rules.near ? await whereAmI() : null
  const proof = rules.fingerprint ? await finger(tenantId, 'clock') : null
  return rpc('clock_with', { p_tenant_id: tenantId, p_branch_id: branchId, p_try: proof, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null, p_accuracy: at?.accuracy ?? null })
}
