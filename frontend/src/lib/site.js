// The website templates. A shop sells the till's items; a professional site shows services, booking and a way to ask.
export const TEMPLATES = [
  { id: 'market', kind: 'shop', name: 'Market', text: 'Search first, many items on one screen. For supermarkets, pharmacies and phone shops.' },
  { id: 'boutique', kind: 'shop', name: 'Boutique', text: 'Tall pictures and few words. For clothes, shoes, bags and beauty.' },
  { id: 'kitchen', kind: 'shop', name: 'Kitchen', text: 'Reads like a menu, section by section. For restaurants, bakeries and lounges.' },
  { id: 'classic', kind: 'shop', name: 'Classic', text: 'A big picture, your best items, then everything else. Good for any shop.' },
  { id: 'studio', kind: 'pro', name: 'Studio', text: 'Services, prices and your people, with booking. For salons, spas and barbers.' },
  { id: 'practice', kind: 'pro', name: 'Practice', text: 'Calm and clear, words before pictures. For lawyers, clinics, schools and consultants.' },
  { id: 'showcase', kind: 'pro', name: 'Showcase', text: 'Your photos do the talking. For hotels, events, builders and photographers.' },
  { id: 'p-atelier', kind: 'shop', premium: true, name: 'Atelier', text: 'A lookbook. Your name across the whole screen, then clothes in pictures, large and small.' },
  { id: 'p-supper', kind: 'shop', premium: true, name: 'Supper', text: 'A dim dining room. The dish on the left changes as people read down your menu.' },
  { id: 'p-counter', kind: 'shop', premium: true, name: 'Counter', text: 'Departments, fast search and a basket that stays open beside the shelves.' },
  { id: 'p-ritual', kind: 'pro', premium: true, name: 'Ritual', text: 'People choose a style from tall pictures and book it on the spot.' },
  { id: 'p-chambers', kind: 'pro', premium: true, name: 'Chambers', text: 'What you do, set in large type. Each service opens to explain itself.' },
  { id: 'p-residence', kind: 'pro', premium: true, name: 'Residence', text: 'Full-screen photos, dates to check, and every room or space shown properly.' },
]
const PREMIUM_BY_TYPE = { retail: 'p-counter', supermarket: 'p-counter', food: 'p-supper', wholesale: 'p-counter', pharmacy: 'p-counter', electronics: 'p-counter', fashion: 'p-atelier', restaurant: 'p-supper', bar_lounge: 'p-supper', salon: 'p-ritual', hotel: 'p-residence', services: 'p-chambers' }
export const suggestedPremium = (type) => TEMPLATES.find((t) => t.id === PREMIUM_BY_TYPE[type])
const BY_TYPE = { retail: 'market', supermarket: 'market', food: 'kitchen', wholesale: 'market', pharmacy: 'market', electronics: 'market', fashion: 'boutique', restaurant: 'kitchen', bar_lounge: 'kitchen', salon: 'studio', hotel: 'showcase', services: 'practice' }
export const suggested = (type) => TEMPLATES.find((t) => t.id === (BY_TYPE[type] || 'classic'))
// Owners who set up the online shop before templates existed keep the look they had.
export const templateOf = (b, type) => TEMPLATES.find((t) => t.id === b?.template && t.kind === (b.kind || 'shop')) || (type && suggested(type).kind === (b?.kind || 'shop') ? suggested(type) : TEMPLATES.find((t) => (b?.kind === 'pro' ? t.id === 'practice' : t.id === 'classic')))
// sellarisapp.com/name sends people to the page; everywhere else (tests, the old address) the app's own link is used.
const OURS = /(^|\.)(sellarisapp\.com|vercel\.app|localhost)$|^[\d.:[\]]+$/
// A business's own address, such as adirehouse.com, shows its website and nothing of ours.
export const ownAddress = OURS.test(window.location.hostname) ? null : window.location.hostname.replace(/^www\./, '')
export const siteLink = (web, domain) => (domain?.status === 'on' ? `https://${domain.domain}` : ownAddress ? window.location.origin : window.location.hostname === 'v.sellarisapp.com' ? `https://sellarisapp.com/${web}` : `${window.location.origin}${window.location.pathname}#/site/${web}`)
export const FONTS = {
  'p-atelier': ['"Anybody Variable"', () => import('@fontsource-variable/anybody/standard.css')],
  'p-supper': ['"Gloock"', () => import('@fontsource/gloock/latin-400.css')],
  'p-counter': ['"Onest Variable"', () => import('@fontsource-variable/onest/wght.css')],
  'p-ritual': ['"Fraunces Variable"', () => import('@fontsource-variable/fraunces/wght.css')],
  'p-chambers': ['"Newsreader Variable"', () => import('@fontsource-variable/newsreader/wght.css')],
  'p-residence': ['"Forum"', () => import('@fontsource/forum/latin-400.css')],
  boutique: ['"Bodoni Moda Variable"', () => import('@fontsource-variable/bodoni-moda/wght.css')],
  kitchen: ['"Young Serif"', () => import('@fontsource/young-serif/latin-400.css')],
  studio: ['"Marcellus"', () => import('@fontsource/marcellus/latin-400.css')],
  practice: ['"Source Serif 4 Variable"', () => import('@fontsource-variable/source-serif-4/wght.css')],
}

// Opening times for each day, Sunday first: { o: '09:00', c: '22:00' }, or null when closed. Closing after midnight is fine.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const say = (t) => { const [h, m] = t.split(':').map(Number); return h === 0 && !m ? 'midnight' : h === 12 && !m ? 'noon' : `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}` }
export const weekOf = (b) => (Array.isArray(b?.week) && b.week.length === 7 && b.week.some((d) => d?.o && d?.c) ? b.week.map((d) => (d?.o && d?.c ? d : null)) : null)
export function openNow(week, at = new Date()) {
  if (!week) return null
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(at).map((x) => [x.type, x.value]))
  const now = `${p.hour === '24' ? '00' : p.hour}:${p.minute}`; const d = DAYS.indexOf(p.weekday); const today = week[d]; const before = week[(d + 6) % 7]
  if (before && before.c <= before.o && now < before.c) return { open: true, text: `Open now, until ${say(before.c)}` }
  if (today && today.o === today.c) return { open: true, text: 'Open all day' }
  if (today && now >= today.o && (today.c <= today.o || now < today.c)) return { open: true, text: `Open now, until ${say(today.c)}` }
  for (let i = 0; i < 8; i++) { const x = week[(d + i) % 7]; if (x && (i || now < x.o)) return { open: false, text: `Closed now. Opens ${i === 0 ? 'today' : i === 1 ? 'tomorrow' : DAYS[(d + i) % 7]} at ${say(x.o)}` } }
  return null
}
// Days with the same times share a line: Monday to Friday, 9am to 6pm.
export function weekLines(week) {
  const out = []
  for (let i = 1; i <= 7; i++) { const d = i % 7; const x = week[d]; const t = x && x.o === x.c ? 'Open all day' : x ? `${say(x.o)} to ${say(x.c)}` : 'Closed'; const last = out[out.length - 1]; if (last && last.t === t) last.to = d; else out.push({ from: d, to: d, t }) }
  return out.map((l) => [l.from === l.to ? DAYS[l.from] : `${DAYS[l.from]} to ${DAYS[l.to]}`, l.t])
}
