import { TOOLS } from '@/lib/tools'

// The parts a plan can hold back. The database decides; this only names them and says which pages they open.
export const PARTS = [
  ['history', 'All your records, not only 30 days'], ['credit', 'Sell on credit and see who owes you'], ['expenses', 'Expenses, with a photo of each receipt'], ['team', 'Staff records, clock in and leave'], ['stock', 'Suppliers, purchase orders, stock counts and recipes'], ['tables', 'Table service with kitchen and bar screens'],
  ['messages', 'Messages to your customers'], ['staff_work', 'Staff tasks, queries and reviews'], ['payroll', 'Payroll: salaries, tax, pension, payslips and staff loans'], ['accounts', 'Bookkeeping: profit and loss, balance sheet, budgets, equipment and bank check'],
  ['job_profit', 'Profit on each job'], ['many_invoices', 'Invoices to many customers at once'], ['currencies', 'Quotations and invoices in dollars, pounds and other currencies'], ['api', 'Connect other software'], ['premium_site', 'Premium website designs'],
]
export const FEATURES = [...PARTS, ...TOOLS.map(([key, title]) => [key, title])]
const PAGES = {
  '/finance/expenses': 'expenses', '/finance/bills': 'stock', '/finance/budget': 'accounts', '/finance/equipment': 'accounts', '/finance/accounts': 'accounts', '/finance/entries': 'accounts', '/finance/bank': 'accounts',
  '/inventory/purchase-orders': 'stock', '/inventory/transfer-orders': 'stock', '/inventory/counts': 'stock', '/inventory/production': 'stock', '/inventory/suppliers': 'stock', '/inventory/expiry': 'expiry', '/inventory/serials': 'serials',
  '/staff/payroll': 'payroll', '/staff/loans': 'payroll', '/staff/timetable': 'rosters', '/staff/records': 'team', '/staff/departments': 'team', '/staff/time': 'team', '/staff/leave': 'team', '/staff/tasks': 'staff_work', '/staff/queries': 'staff_work', '/staff/hiring': 'hiring', '/customers/messages': 'messages', '/customers/prices': 'wholesale', '/customers/gift-cards': 'gift_cards', '/customers/packages': 'appointments',
  '/settings/software': 'api', '/settings/tables': 'tables', '/settings/service': 'tables', '/serve': 'tables', '/bar-flow': 'tables', '/closing': 'tables',
  '/quotes': 'quotes', '/jobs': 'jobs', '/deliveries': 'deliveries', '/reservations': 'reservations', '/instalments': 'instalments', '/prescriptions': 'pharmacy', '/appointments': 'appointments', '/rooms': 'rooms',
}
export const pageFeature = (path) => PAGES[Object.keys(PAGES).find((p) => path === p || path.startsWith(`${p}/`))]
// The plan that opens a part, or nothing when this business already has it.
export const lockedBy = (staff, feature) => (feature && feature in (staff?.locked || {}) ? staff.locked[feature] || 'a bigger' : null)
export const withLocks = (staff, tabs) => tabs.map((t) => (lockedBy(staff, pageFeature(t.to)) ? { ...t, locked: true } : t))

export const people = (n) => (n == null ? 'You and any number of staff' : n === 0 ? 'Only you' : `You and ${n} staff`)
export const stores = (n) => (n == null ? 'Any number of stores' : `${n} store${n === 1 ? '' : 's'}`)
const FREE = ['Till and receipts, also without internet', 'Items and basic stock', 'Records and reports for 30 days', 'A website, QR code and online orders', 'Hotel front desk connection']
// What a plan adds to the one before it. Small tools share one line.
export function adds(plan, before) {
  if (!before) return FREE
  const fresh = plan.features.filter((f) => !before.features.includes(f))
  const tools = TOOLS.filter(([k]) => fresh.includes(k)).map(([, title]) => title)
  return [...PARTS.filter(([k]) => fresh.includes(k)).map(([, title]) => title), ...(tools.length ? [`Tools: ${tools.join(', ').toLowerCase()}`] : [])]
}
export const YEAR = 10 // a year costs ten months
