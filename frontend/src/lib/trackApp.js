import { ownAddress } from '@/lib/site'
import { note, setVisitor, view } from '@/lib/track'

// Pages a business's own customers see. The word after the first slash is the business's address.
const SHOP = ['site', 'shop', 'menu', 'book', 'stay', 'reserve', 'work']
const CUSTOMER = ['quote', 'order', 'job', 'track', 'visit', 'room', 'reservation', 'gift', 'stop', 'paid', 'rider']
function here() {
  const path = window.location.hash.replace(/^#/, '').split('?')[0] || '/'
  const [, first, second] = path.split('/')
  if (ownAddress) return { area: 'shop', path, web: ownAddress }
  if (SHOP.includes(first)) return { area: 'shop', path, web: decodeURIComponent(second || '') }
  if (CUSTOMER.includes(first)) return { area: 'shop', path: `/${first}` } // the rest is that person's own code
  return { area: 'app', path }
}
export function startCounting() { view(here()); window.addEventListener('hashchange', () => view(here())); const push = window.history.pushState; window.history.pushState = function (...a) { const r = push.apply(this, a); view(here()); return r } }

// Looking things up is not an action, and the app does it all day. The database checks this too.
const LOOKS = /^(track|my_|admin_|list_|get_|is_|first_steps|all_businesses|notices_seen|signups_open|insights|addons|public_)|(_(list|view|info|log|day|times|shop|board|page|report|balances|entries|summary|home|alerts|closing|station|menu|payments|devices|receipt|find|due|flow|key|quote|people|holders|link_status|order_status))$/
// Every request the app makes passes here. A saved change is counted by its name only.
export async function countingFetch(input, init) {
  const r = await fetch(input, init)
  try {
    const url = typeof input === 'string' ? input : input.url; const method = init?.method || 'GET'; const [, rpc, table] = /\/rest\/v1\/(?:rpc\/([a-z_]+)|([a-z_]+))/.exec(url) || []
    const token = new Headers(init?.headers).get('Authorization')?.replace(/^Bearer /, ''); setVisitor({ token: token?.split('.').length === 3 ? token : null })
    if (r.ok && rpc && !LOOKS.test(rpc)) note('action', rpc)
    else if (r.ok && table && method !== 'GET' && method !== 'HEAD' && table !== 'audit_log') note('action', `${{ POST: 'add', PATCH: 'change', DELETE: 'remove' }[method] || 'change'}:${table}`)
    else if (!r.ok && r.status >= 500) note('problem', `The server answered ${r.status}`)
  } catch { /* counting never gets in the way */ }
  return r
}
