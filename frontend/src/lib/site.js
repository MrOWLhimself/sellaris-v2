// The website templates. A shop sells the till's items; a professional site shows services, booking and a way to ask.
export const TEMPLATES = [
  { id: 'market', kind: 'shop', name: 'Market', text: 'Search first, many items on one screen. For supermarkets, pharmacies and phone shops.' },
  { id: 'boutique', kind: 'shop', name: 'Boutique', text: 'Tall pictures and few words. For clothes, shoes, bags and beauty.' },
  { id: 'kitchen', kind: 'shop', name: 'Kitchen', text: 'Reads like a menu, section by section. For restaurants, bakeries and lounges.' },
  { id: 'classic', kind: 'shop', name: 'Classic', text: 'A big picture, your best items, then everything else. Good for any shop.' },
  { id: 'studio', kind: 'pro', name: 'Studio', text: 'Services, prices and your people, with booking. For salons, spas and barbers.' },
  { id: 'practice', kind: 'pro', name: 'Practice', text: 'Calm and clear, words before pictures. For lawyers, clinics, schools and consultants.' },
  { id: 'showcase', kind: 'pro', name: 'Showcase', text: 'Your photos do the talking. For hotels, events, builders and photographers.' },
]
const BY_TYPE = { retail: 'market', wholesale: 'market', pharmacy: 'market', electronics: 'market', fashion: 'boutique', restaurant: 'kitchen', bar_lounge: 'kitchen', salon: 'studio', hotel: 'showcase', services: 'practice' }
export const suggested = (type) => TEMPLATES.find((t) => t.id === (BY_TYPE[type] || 'classic'))
// Owners who set up the online shop before templates existed keep the look they had.
export const templateOf = (b) => TEMPLATES.find((t) => t.id === b?.template && t.kind === (b.kind || 'shop')) || TEMPLATES.find((t) => (b?.kind === 'pro' ? t.id === 'practice' : t.id === 'classic'))
// sellarisapp.com/name sends people to the page; everywhere else (tests, the old address) the app's own link is used.
export const siteLink = (web) => (window.location.hostname === 'v.sellarisapp.com' ? `https://sellarisapp.com/${web}` : `${window.location.origin}${window.location.pathname}#/site/${web}`)
export const FONTS = {
  boutique: ['"Bodoni Moda Variable"', () => import('@fontsource-variable/bodoni-moda/wght.css')],
  kitchen: ['"Young Serif"', () => import('@fontsource/young-serif/latin-400.css')],
  studio: ['"Marcellus"', () => import('@fontsource/marcellus/latin-400.css')],
  practice: ['"Source Serif 4 Variable"', () => import('@fontsource-variable/source-serif-4/wght.css')],
}
