import { rpc } from '@/lib/api'
import { roleCan } from '@/lib/permissions'

const has = (staff, k) => roleCan(staff?.permissions, k)
const boss = (staff) => ['owner', 'administrator'].includes((staff?.roleName || staff?.role || '').toLowerCase())
// People who only serve, pour, cook or take their own bookings get their own screens instead of the full app. Mirrors app_private.floor_only_tenants.
export const isFloorOnly = (staff) => !!staff && !boss(staff) && ['serve', 'bar', 'kitchen', 'own_bookings'].some((k) => has(staff, k))
  && !['sales', 'finance', 'inventory', 'shifts', 'staff', 'payroll', 'settings', 'customers', 'bookings', 'jobs', 'pharmacy'].some((k) => has(staff, k))
export const servesTables = (staff) => has(staff, 'serve')
export const floorHome = (staff) => (servesTables(staff) ? '/serve' : has(staff, 'bar') || has(staff, 'kitchen') ? '/bar-flow' : '/my-bookings')
export const FLOOR_DEFAULTS = { on: false, own_phone: true, shared: true, cash: true, lock_seconds: 60, bar_minutes: 8, kitchen_minutes: 20 }

// ---------- This device ----------
// "own": one person stays signed in. "shared": each person taps their name and PIN.
const DEVICE = 'sellaris-device'
const read = () => { try { return JSON.parse(localStorage.getItem(DEVICE)) || {} } catch { return {} } }
const write = (patch) => { try { localStorage.setItem(DEVICE, JSON.stringify({ ...read(), ...patch })) } catch { /* storage blocked: the choice is asked again */ } }
export const deviceMode = () => read().mode || null
export const setDeviceMode = (mode) => write({ mode })
export function deviceKey() {
  const { key } = read()
  if (key) return key
  const fresh = crypto.randomUUID() + crypto.randomUUID()
  write({ key: fresh })
  return fresh
}
export async function approveTablet(staff, name = 'Shared tablet') {
  await rpc('floor_device_add', { p_tenant_id: staff.tenant_id, p_key: deviceKey(), p_name: name })
}

// A lounge's day runs past midnight, so its day starts at 6 in the morning.
export const floorToday = () => new Date(Date.now() - 6 * 3600000).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
export function floorDay(d) {
  const from = new Date(`${d}T06:00:00+01:00`)
  return { p_from: from.toISOString(), p_to: new Date(from.getTime() + 86400000).toISOString() }
}
// A first guess for a new category, so food does not land at the bar. People can change it.
const FOOD = /food|kitchen|meal|rice|soup|swallow|grill|suya|chop|snack|starter|main|dessert|breakfast|lunch|dinner|pasta|pizza|burger|shawarma|chicken|fish|meat|salad|side|protein|noodle|pastr|dish/i
export const guessStation = (name) => (FOOD.test(name || '') ? 'kitchen' : 'bar')
export const minutesSince = (t, now = Date.now()) => Math.max(0, Math.floor((now - new Date(t)) / 60000))
export const linesText = (lines) => lines.map((l) => `${Number(l.qty)} × ${l.name}`).join(', ')
export const METHOD_NAME = { cash: 'Cash', transfer: 'Transfer', card: 'POS machine', pos: 'POS machine', online: 'Paid online', wallet: 'Wallet', loyalty: 'Points', 'gift card': 'Gift card', hotel: 'Hotel room', exchange: 'Goods exchanged' }
export const methodName = (m) => METHOD_NAME[m] || m[0].toUpperCase() + m.slice(1)
