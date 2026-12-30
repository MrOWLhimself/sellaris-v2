import { BadgeCheck, BedDouble, CalendarCheck, CalendarDays, Calculator, ChefHat, ClipboardPlus, Clock, ConciergeBell, FileText, Globe, Hammer, HandCoins, IdCard, Landmark, LayoutDashboard, MoonStar, Package, ReceiptText, Settings, ShoppingBag, TrendingUp, Truck, UserRound, Users } from 'lucide-react'
import { can, canAny, isOwner } from '@/lib/permissions'
import { floorHome, isFloorOnly, servesTables } from '@/lib/floor'
import { hasTool } from '@/lib/tools'
import { needsHotelPass } from '@/lib/hotel'

// The dashboard is for people who run the business. Everyone else starts on the page they work in.
export function seesDashboard(staff) { return isOwner(staff) || can(staff, 'settings') || (can(staff, 'finance') && canAny(staff, ['sales', 'inventory'])) }
export function homePath(staff) {
  if (isFloorOnly(staff)) return floorHome(staff)
  if (seesDashboard(staff)) return '/'
  const pages = getNavItems(staff).map((i) => i.to)
  const first = (...list) => list.find((p) => pages.includes(p))
  const p = staff.permissions || {}
  const desk = p.bookings === true && p.jobs !== true && first('/hotel', '/rooms', '/appointments', '/reservations')
  return desk || (can(staff, 'sales') && first('/pos', '/quotes', '/receipts')) || first('/bar-flow', '/inventory', '/finance', '/appointments', '/hotel', '/rooms', '/jobs', '/customers', '/prescriptions', '/staff') || '/my-work'
}

// The universal core of Sellaris — every tenant, regardless of
// business type, has these. Not gated behind enabled_modules at all,
// since they're not optional.
export const CORE_NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true, when: seesDashboard },
  { to: '/appointments', icon: CalendarDays, label: 'Appointments', short: 'Bookings', needs: ['bookings'], when: (s) => hasTool(s, 'appointments') },
  { to: '/rooms', icon: BedDouble, label: 'Rooms', needs: ['bookings'], when: (s) => hasTool(s, 'rooms') },
  { to: '/hotel', icon: BedDouble, label: 'Hotel', needs: ['bookings', 'finance'], when: (s) => hasTool(s, 'hotelpass') || (needsHotelPass(s) && can(s, 'settings')) },
  { to: '/receipts', icon: ReceiptText, label: 'Receipts', needs: ['sales', 'finance'] },
  { to: '/online-orders', icon: ShoppingBag, label: 'Online orders', needs: ['sales'], when: (s) => s.onlineOrders },
  { to: '/quotes', icon: FileText, label: 'Quotes and invoices', short: 'Quotes', needs: ['jobs', 'finance'], when: (s) => hasTool(s, 'quotes') },
  { to: '/jobs', icon: Hammer, label: 'Jobs', needs: ['jobs'], when: (s) => hasTool(s, 'jobs') },
  { to: '/deliveries', icon: Truck, label: 'Deliveries', needs: ['jobs'], when: (s) => hasTool(s, 'deliveries') },
  { to: '/reservations', icon: CalendarCheck, label: 'Reservations', short: 'Tables', needs: ['bookings'], when: (s) => hasTool(s, 'reservations') },
  { to: '/instalments', icon: HandCoins, label: 'Paying in parts', short: 'Parts', needs: ['sales', 'finance'], when: (s) => hasTool(s, 'instalments') },
  { to: '/prescriptions', icon: ClipboardPlus, label: 'Prescriptions', short: 'Rx book', needs: ['pharmacy'], when: (s) => hasTool(s, 'pharmacy') },
  { to: '/website', icon: Globe, label: 'Website', needs: ['settings'] },
  { to: '/approvals', icon: BadgeCheck, label: 'Approvals' },
  { to: '/inventory', icon: Package, label: 'Inventory', needs: ['inventory'] },
  { to: '/insights', icon: TrendingUp, label: 'Insights', needs: ['finance', 'inventory'] },
  { to: '/finance', icon: Landmark, label: 'Finance', needs: ['finance', 'sales'] },
  { to: '/shifts', icon: Clock, label: 'Shifts', needs: ['shifts'] },
  { to: '/my-work', icon: UserRound, label: 'My work' },
  { to: '/customers', icon: Users, label: 'Customers', needs: ['customers'] },
  { to: '/staff', icon: IdCard, label: 'Staff', needs: ['staff', 'payroll'] },
  { to: '/settings', icon: Settings, label: 'Settings', needs: ['settings'] },
]

// Optional operational-layer modules — activated per tenant by
// business type at signup (tenants.enabled_modules), editable later.
// "pos" is technically optional too: a pure service/wholesale/B2B
// business might run entirely on invoices, no till at all.
export const MODULE_NAV_ITEMS = {
  pos: { to: '/pos', icon: Calculator, label: 'Till', needs: ['sales'] },
  bar_flow: { to: '/bar-flow', icon: ChefHat, label: 'Orders to make', short: 'Orders', needs: ['sales', 'bar', 'kitchen'] },
  serve: { to: '/serve', icon: ConciergeBell, label: 'Serve tables', short: 'Tables', when: servesTables },
  closing: { to: '/closing', icon: MoonStar, label: 'Closing', needs: ['sales', 'finance'], when: (s) => s.floor?.on },
}

// Insert POS right after Dashboard, everything else optional after
// Inventory, matching a natural "sell → stock → operate" reading order.
export function getNavItems(staff) {
  const enabledModules = staff?.enabledModules || []
  const items = [CORE_NAV_ITEMS[0]] // Dashboard, for those who have one

  if (enabledModules.includes('pos')) items.push(MODULE_NAV_ITEMS.pos)
  if (enabledModules.includes('bar_flow')) items.push(MODULE_NAV_ITEMS.serve, MODULE_NAV_ITEMS.bar_flow, MODULE_NAV_ITEMS.closing)

  items.push(...CORE_NAV_ITEMS.slice(1)) // Inventory, Finance, Customers, Staff, Settings
  return items
    .filter((item) => (!item.needs || canAny(staff, item.needs)) && (!item.when || item.when(staff)))
    // Sales staff only get the Payments page of Finance, so name it that.
    .map((item) => (item.to === '/finance' && !can(staff, 'finance') ? { ...item, label: 'Payments' } : item))
}

// What each trade opens every day. The rest waits under More, so a new owner sees a short menu.
const SELL = ['/', '/pos', '/online-orders', '/receipts', '/inventory', '/customers', '/finance']
const TABLES = ['/', '/pos', '/serve', '/bar-flow', '/closing', '/reservations', '/online-orders', '/inventory', '/finance']
const DAILY = {
  restaurant: TABLES, bar_lounge: TABLES, food: ['/', '/pos', '/bar-flow', '/online-orders', '/deliveries', '/inventory', '/customers', '/finance'], hotel: ['/', '/hotel', '/rooms', ...TABLES.slice(1)],
  salon: ['/', '/appointments', '/pos', '/customers', '/inventory', '/website', '/finance'], services: ['/', '/quotes', '/jobs', '/appointments', '/customers', '/website', '/finance', '/pos'],
  pharmacy: ['/', '/pos', '/prescriptions', '/inventory', '/online-orders', '/customers', '/finance'], fashion: ['/', '/pos', '/jobs', '/quotes', '/online-orders', '/inventory', '/customers', '/finance'],
  electronics: ['/', '/pos', '/instalments', '/receipts', '/inventory', '/customers', '/finance'], wholesale: ['/', '/pos', '/quotes', '/deliveries', '/inventory', '/customers', '/finance'],
}
export function splitNav(staff) {
  const all = getNavItems(staff)
  if (!seesDashboard(staff)) {
    // Someone with one job sees the pages of that job, their first page on top.
    const order = [homePath(staff), '/pos', '/serve', '/bar-flow', '/appointments', '/reservations', '/online-orders', '/receipts', '/shifts', '/inventory', '/finance', '/prescriptions', '/customers', '/quotes', '/jobs', '/deliveries', '/my-work', '/approvals', '/insights', '/closing']
    const at = (i) => (order.includes(i.to) ? order.indexOf(i.to) : 99)
    const sorted = [...all].sort((a, b) => at(a) - at(b))
    return sorted.length <= 7 ? { main: sorted, more: [] } : { main: sorted.slice(0, 6), more: sorted.slice(6) }
  }
  if (all.length <= 9) return { main: all, more: [] }
  const order = DAILY[staff.businessType] || SELL
  const main = order.map((to) => all.find((i) => i.to === to)).filter(Boolean)
  return { main, more: all.filter((i) => !main.includes(i)) }
}
