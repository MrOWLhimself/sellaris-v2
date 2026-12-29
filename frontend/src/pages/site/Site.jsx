import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { brandColours } from '@/lib/colour'
import { FONTS, templateOf } from '@/lib/site'
import { useLoad } from '@/components/ui/Kit'
import { PublicFrame, useBasket } from '@/pages/PublicMenu'
import { BasketBar, VIEWS } from '@/pages/site/templates'

const RADIUS = { boutique: ['0px', '0px'], practice: ['4px', '8px'], kitchen: ['14px', '28px'], studio: ['16px', '26px'], market: ['12px', '20px'] }
const PAGE = { market: '1240px', boutique: '1320px', kitchen: '1160px', studio: '1160px', practice: '1160px', showcase: '1320px' }

export function SitePage({ s, preview }) {
  const t = templateOf(s.brand).id; const View = VIEWS[t]
  const basket = useBasket(s.shop, s.slug)
  const [family, load] = FONTS[t] || []
  useEffect(() => { load?.() }, [load])
  useEffect(() => { const was = document.title; document.title = s.name; return () => { document.title = was } }, [s.name])
  const [r, lg] = RADIUS[t] || []
  const look = { ...brandColours(s.brand.colour), ...(PAGE[t] ? { '--page': PAGE[t] } : {}), ...(family ? { '--font-display': `${family}, 'Plus Jakarta Sans Variable', serif` } : {}), ...(r ? { '--radius': r, '--radius-lg': lg } : {}) }
  return (
    <div style={look} className="min-h-screen bg-[var(--surface)] text-[var(--ink-text)] overflow-x-clip" onClickCapture={preview ? (e) => { if (e.target.closest('a')) { e.preventDefault(); e.stopPropagation() } } : undefined}>
      <View s={s} basket={basket} preview={preview} />{t !== 'classic' && <BasketBar s={s} basket={basket} />}{!preview && basket.sheets}
    </div>)
}

export default function Site() {
  const { name } = useParams()
  const { data: s, error, loading } = useLoad(() => rpc('public_site', { p_name: name }), [name])
  if (loading) return <PublicFrame><p className="text-center pt-16 text-[15px]">Opening…</p></PublicFrame>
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
