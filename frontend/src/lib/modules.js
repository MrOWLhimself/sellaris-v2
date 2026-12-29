import { BadgeCheck, BedDouble, CalendarDays, Calculator, ChefHat, Clock, ConciergeBell, FileText, Globe, Hammer, IdCard, Landmark, LayoutDashboard, MoonStar, Package, ReceiptText, Settings, ShoppingBag, TrendingUp, Truck, UserRound, Users } from 'lucide-react'
import { can, canAny } from '@/lib/permissions'
import { servesTables } from '@/lib/floor'
import { hasTool } from '@/lib/tools'

// The universal core of Sellaris — every tenant, regardless of
// business type, has these. Not gated behind enabled_modules at all,
// since they're not optional.
export const CORE_NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/appointments', icon: CalendarDays, label: 'Appointments', short: 'Bookings', needs: ['sales'], when: (s) => hasTool(s, 'appointments') },
  { to: '/rooms', icon: BedDouble, label: 'Rooms', needs: ['sales'], when: (s) => hasTool(s, 'rooms') },
  { to: '/hotel', icon: BedDouble, label: 'Hotel', needs: ['sales', 'finance'], when: (s) => hasTool(s, 'hotelpass') },
  { to: '/receipts', icon: ReceiptText, label: 'Receipts', needs: ['sales', 'finance'] },
  { to: '/online-orders', icon: ShoppingBag, label: 'Online orders', needs: ['sales'], when: (s) => s.onlineOrders },
  { to: '/quotes', icon: FileText, label: 'Quotes and invoices', short: 'Quotes', needs: ['sales'], when: (s) => hasTool(s, 'quotes') },
  { to: '/jobs', icon: Hammer, label: 'Jobs', needs: ['sales'], when: (s) => hasTool(s, 'jobs') },
  { to: '/deliveries', icon: Truck, label: 'Deliveries', needs: ['sales'], when: (s) => hasTool(s, 'deliveries') },
  { to: '/website', icon: Globe, label: 'Website', needs: ['settings'] },
  { to: '/approvals', icon: BadgeCheck, label: 'Approvals' },
  { to: '/inventory', icon: Package, label: 'Inventory', needs: ['inventory'] },
  { to: '/insights', icon: TrendingUp, label: 'Insights', needs: ['finance', 'inventory'] },
  { to: '/finance', icon: Landmark, label: 'Finance', needs: ['finance', 'sales'] },
  { to: '/shifts', icon: Clock, label: 'Shifts', needs: ['shifts'] },
  { to: '/my-work', icon: UserRound, label: 'My work' },
  { to: '/customers', icon: Users, label: 'Customers', needs: ['sales'] },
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
  const items = [CORE_NAV_ITEMS[0]] // Dashboard

  if (enabledModules.includes('pos')) items.push(MODULE_NAV_ITEMS.pos)
  if (enabledModules.includes('bar_flow')) items.push(MODULE_NAV_ITEMS.serve, MODULE_NAV_ITEMS.bar_flow, MODULE_NAV_ITEMS.closing)

  items.push(...CORE_NAV_ITEMS.slice(1)) // Inventory, Finance, Customers, Staff, Settings
  return items
    .filter((item) => (!item.needs || canAny(staff, item.needs)) && (!item.when || item.when(staff)))
    // Sales staff only get the Payments page of Finance, so name it that.
    .map((item) => (item.to === '/finance' && !can(staff, 'finance') ? { ...item, label: 'Payments' } : item))
}

// Shown at signup — matches the universal-core-plus-operational-layer
// model. Types without a dedicated built industry layer yet still get
// the full universal core; they just don't see hospitality-only nav
// items they'd never use.
export const BUSINESS_TYPES = [
  { value: 'retail', label: 'Retail' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'bar_lounge', label: 'Bar & Lounge' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'salon', label: 'Salon & Beauty' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'fashion', label: 'Fashion & Tailoring' },
  { value: 'electronics', label: 'Phones & Electronics' },
  { value: 'wholesale', label: 'Wholesale' },
  { value: 'services', label: 'Professional Services' },
  { value: 'other', label: 'Other' },
]
