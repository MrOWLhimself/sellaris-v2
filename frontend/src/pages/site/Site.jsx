import { lazy, Suspense, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { brandColours } from '@/lib/colour'
import { FONTS, templateOf } from '@/lib/site'
import { useLoad } from '@/components/ui/Kit'
import { PublicFrame, useBasket } from '@/pages/PublicMenu'
import { BasketBar, VIEWS } from '@/pages/site/templates'

// Premium designs load only on the pages that use them.
const pick = (k) => lazy(() => import('@/pages/site/premium').then((m) => ({ default: k === 'item' ? m.ItemPage : m.PREMIUM[k] })))
const PREMIUM = Object.fromEntries(['p-atelier', 'p-supper', 'p-counter', 'p-ritual', 'p-chambers', 'p-residence'].map((k) => [k, pick(k)]))
const ItemPage = pick('item')
const RADIUS = { boutique: ['0px', '0px'], practice: ['4px', '8px'], kitchen: ['14px', '28px'], studio: ['16px', '26px'], market: ['12px', '20px'], 'p-atelier': ['0px', '0px'], 'p-supper': ['14px', '6px'], 'p-counter': ['16px', '26px'], 'p-ritual': ['16px', '30px'], 'p-chambers': ['2px', '2px'], 'p-residence': ['4px', '4px'] }
const PAGE = { market: '1240px', boutique: '1320px', kitchen: '1160px', studio: '1160px', practice: '1160px', showcase: '1320px' }
// Supper is a dark room lit by the owner's own colour.
const NIGHT = { '--surface': 'color-mix(in oklab, var(--brand) 16%, #0d0a08)', '--surface-2': 'color-mix(in oklab, var(--brand) 22%, #0d0a08)', '--surface-3': 'color-mix(in oklab, var(--brand) 26%, #0d0a08)', '--ink-text': '#F7F1EA', '--ink-text-muted': 'rgba(247,241,234,.72)', '--ink-text-faint': 'rgba(247,241,234,.6)', '--line': 'rgba(247,241,234,.16)', '--line-strong': 'rgba(247,241,234,.34)', '--glow': 'color-mix(in oklab, var(--brand) 38%, #ffe3bd)', colorScheme: 'dark' }

export function SitePage({ s, preview }) {
  const t = templateOf(s.brand, s.type).id; const paid = t.startsWith('p-'); const View = PREMIUM[t] || VIEWS[t]
  const basket = useBasket(s.shop, s.slug)
  const [params, setParams] = useSearchParams()
  const item = paid && params.get('item')
  const [family, load] = FONTS[t] || []
  useEffect(() => { load?.() }, [load])
  useEffect(() => { const was = document.title; document.title = s.name; return () => { document.title = was } }, [s.name])
  // Windows such as the order form open on the page body, outside this block, so the colours go there too.
  useEffect(() => { const st = document.body.style; const c = brandColours(s.brand.colour); Object.entries(c).forEach(([k, v]) => st.setProperty(k, v)); return () => Object.keys(c).forEach((k) => st.removeProperty(k)) }, [s.brand.colour])
  const [r, lg] = RADIUS[t] || []
  const colours = { ...brandColours(s.brand.colour), ...(family ? { '--font-display': `${family}, 'Plus Jakarta Sans Variable', serif` } : {}), ...(r ? { '--radius': r, '--radius-lg': lg } : {}) }
  const look = { ...colours, ...(PAGE[t] || paid ? { '--page': PAGE[t] || '100%' } : {}), ...(t === 'p-supper' ? NIGHT : {}) }
  return (
    <>
      <div style={look} className={`site-page ${paid ? 'site-paid' : ''} min-h-screen bg-[var(--surface)] text-[var(--ink-text)] overflow-x-clip`} onClickCapture={preview ? (e) => { if (e.target.closest('a')) { e.preventDefault(); e.stopPropagation() } } : undefined}>
        <Suspense fallback={<div className="min-h-screen" />}><View s={s} basket={basket} preview={preview} view={(id) => setParams({ item: id })} />{item && <ItemPage s={s} basket={basket} id={item} onClose={() => setParams({}, { replace: true })} />}</Suspense>
        {t !== 'classic' && <BasketBar s={s} basket={basket} />}
      </div>
      {!preview && <div style={brandColours(s.brand.colour)}>{basket.sheets}</div>}
    </>)
}

export default function Site({ address }) {
  const params = useParams(); const name = address || params.name
  const { data: s, error, loading } = useLoad(() => rpc('public_site', { p_name: name }), [name])
  if (loading && !s) return <div className="min-h-screen" role="status" aria-label="Opening" />
  if (!s) return <PublicFrame><p className="text-center pt-16 text-[15px]">{error || 'There is no website at this address. Check it with the business.'}</p></PublicFrame>
  return <SitePage s={s} />
}

// Inside the owner's editor: shows the page as they type. Only the editor on the same address can send it.
export function SitePreview() {
  const [s, setS] = useState(null)
  useEffect(() => {
    const hear = (e) => { if (e.origin === window.location.origin && e.source === window.parent && e.data?.site) setS(e.data.site) }
    window.addEventListener('message', hear); window.parent.postMessage({ sitePreview: 'ready' }, window.location.origin)
    return () => window.removeEventListener('message', hear)
  }, [])
  return s ? <SitePage key={`${s.brand.template}${s.brand.kind}`} s={s} preview /> : null
}
