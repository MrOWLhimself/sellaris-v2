// Plain words for what the counter stores.
export const AREAS = { site: 'Website', app: 'App', shop: 'Business websites' }
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const words = (s) => cap(s.replace(/[_/-]+/g, ' ').trim())
const PAGES = {
  site: { '/': 'Home page', '/pricing/': 'Prices', '/for/': 'Who it is for', '/developers/': 'For developers' },
  app: { '/': 'Dashboard', '/pos': 'POS', '/signup': 'Sign up', '/login': 'Log in', '/serve': 'Serve tables', '/bar-flow': 'Orders to make', '/finance/reports': 'Sales summary', '/settings/billing': 'Plan and payment', '/welcome': 'Setting up a business' },
}
export function pageName(path, area) {
  const known = PAGES[area]?.[path]; if (known) return known
  const parts = path.split('/').filter((x) => x && x !== ':id')
  if (area === 'shop') return parts[1] ? decodeURIComponent(parts[1]) : { quote: 'A quotation or invoice', order: 'An online order', visit: 'A booking', gift: 'A gift card', paid: 'Payment finished', stop: 'Stop messages' }[parts[0]] || (parts[0] ? words(parts[0]) : 'Home page')
  return parts.length ? words(area === 'site' && parts[0] === 'for' ? `for ${parts.slice(1).join(' ')}` : parts.join(', ').replace(', ', ': ')) : 'Home page'
}
const ACTIONS = {
  signed_up: 'Made a login', signed_in: 'Logged in', signed_out: 'Logged out', password_reset: 'Asked to reset a password', setup_business: 'Opened a business', add_business: 'Added another business', contact_us: 'Sent the contact form',
  create_pos_sale: 'Made a sale', till_sale: 'Made a sale', take_payment: 'Took a payment', close_shift: 'Closed a shift', 'add:shifts': 'Opened a shift', 'add:items': 'Added items', 'change:items': 'Changed an item', 'remove:items': 'Removed an item', 'add:categories': 'Added a category', 'change:categories': 'Changed a category',
  'add:customers': 'Added a customer', 'change:customers': 'Changed a customer', 'add:expenses': 'Recorded an expense', 'change:tenants': 'Changed business settings', update_staff_member: 'Changed a staff member', 'add:invitations': 'Invited staff', accept_my_invitation: 'Accepted an invitation',
  floor_order: 'Sent a table’s order', floor_ack: 'Started or finished making an order', floor_pay: 'Collected money at a table', floor_confirm: 'Confirmed table money', place_online_order: 'Placed an online order', handle_online_order: 'Answered an online order', book_visit: 'Booked online', reserve_table: 'Reserved a table', web_message: 'Wrote to a business',
  start_trial: 'Started the free trial', start_plan: 'Chose a plan', premium_ask: 'Asked for a premium website', site_name_set: 'Chose a website address', save_quote: 'Saved a quotation or invoice', quote_answer: 'Answered a quotation', email_customer: 'Emailed a customer', submit_action: 'Asked for approval', decide_approval: 'Answered an approval', receive_purchase_order: 'Received a delivery', build_payroll: 'Prepared payroll', hotel_connect: 'Connected HotelPass',
}
export function actionName(name) {
  if (ACTIONS[name]) return ACTIONS[name]
  const [how, what] = name.split(':')
  return what ? `${{ add: 'Added to', change: 'Changed', remove: 'Removed from' }[how]} ${what.replaceAll('_', ' ')}` : words(name)
}
export const kindName = (x) => (x.kind === 'view' ? `Opened ${pageName(x.path, x.area)}` : x.kind === 'click' ? `Clicked “${x.name}”` : x.kind === 'problem' ? `Problem: ${x.name}` : actionName(x.name))
