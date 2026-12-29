import { useEffect, useState } from 'react'
import { Hours } from '@/pages/site/parts'
import { Link } from 'react-router-dom'
import { Search, ShoppingBag } from 'lucide-react'
import { naira, whatsappLink } from '@/lib/format'
import { brandColours } from '@/lib/colour'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/ui/Logo'
import { Muted } from '@/components/ui/Kit'
import { linkButton } from '@/components/ShareLink'

const soldOut = (i) => (i.variants.length ? i.variants.every((v) => v.out) : i.out)
const price = (i) => (i.variants.length ? `From ${naira(Math.min(...i.variants.map((v) => v.price)))}` : naira(i.price))
const social = { instagram: ['Instagram', 'https://instagram.com/'], facebook: ['Facebook', 'https://facebook.com/'], tiktok: ['TikTok', 'https://tiktok.com/@'] }
const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

function Picture({ item, className }) {
  return item.look === 'image' && item.image_url ? <img src={item.image_url} alt="" loading="lazy" className={`w-full object-cover ${className}`} />
    : <span aria-hidden="true" className={`w-full flex items-center justify-center font-display text-[44px] font-semibold text-white ${className}`} style={{ backgroundColor: item.color || 'var(--brand)' }}>{item.name[0]?.toUpperCase()}</span>
}
function Item({ item, onChoose, big }) {
  const out = soldOut(item)
  return (
    <li className={`flex flex-col ${big ? 'w-[78vw] max-w-[340px] shrink-0 snap-start' : ''}`}>
      <div className={`overflow-hidden rounded-[var(--radius-lg)] ${out ? 'opacity-50' : ''}`}><Picture item={item} className={big ? 'aspect-[4/3]' : 'aspect-square'} /></div>
      <h3 className={`font-semibold leading-snug mt-3 ${big ? 'text-[17px]' : 'text-[14.5px]'}`}>{item.name}</h3>
      {item.description && <p className="text-[14px] text-[var(--ink-text-muted)] mt-0.5 line-clamp-2">{item.description}</p>}
      <div className="flex items-center justify-between gap-2 mt-auto pt-2"><span className="text-[14px] tabular-nums">{price(item)}</span>{out ? <Muted>Sold out</Muted> : onChoose && <Button size="sm" aria-label={`Add ${item.name}`} onClick={() => onChoose(item)}>Add</Button>}</div>
    </li>
  )
}

// A business's own shop: its colour, pictures and words, over the same items the till sells.
export function Shop({ shop, slug, groups, count, sum, onChoose, onBasket, extra }) {
  const b = shop.brand || {}
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(null)
  useEffect(() => { const was = document.title; document.title = shop.name; return () => { document.title = was } }, [shop.name])
  const find = q.trim().toLowerCase()
  const choose = shop.ordering ? onChoose : null
  const best = (b.featured || []).map((id) => shop.items.find((i) => i.id === id)).filter(Boolean)
  const shown = groups.map(([name, items]) => [name, items.filter((i) => (!cat || name === cat) && (!find || `${i.name} ${i.description || ''}`.toLowerCase().includes(find)))]).filter(([, items]) => items.length)
  const phone = b.whatsapp || shop.store?.phone
  const nav = [['Shop', 'shop'], ...(b.about ? [['About', 'about']] : []), ['Visit us', 'visit']]
  return (
    <div style={brandColours(b.colour)} className="min-h-screen bg-[var(--surface)] text-[var(--ink-text)]">
      <header className="sticky top-0 z-10 bg-[var(--surface)] border-b border-[var(--line)]"><div className="max-w-[1120px] mx-auto px-4 h-16 flex items-center gap-4">
        <button type="button" onClick={() => window.scrollTo({ top: 0 })} className="flex items-center gap-2.5 min-w-0 mr-auto">{b.logo_url && <img src={b.logo_url} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />}<span className="font-semibold text-[16px] truncate">{shop.name}</span></button>
        <nav aria-label="Shop" className="hidden sm:flex gap-5 text-[14px]">{nav.map(([l, id]) => <button key={id} type="button" className="hover:text-[var(--brand)]" onClick={() => go(id)}>{l}</button>)}</nav>
        {shop.ordering && <Button size="sm" variant={count ? 'primary' : 'secondary'} className="h-10 px-3.5 shrink-0" disabled={!count} onClick={onBasket} aria-label={`Basket, ${count} ${count === 1 ? 'item' : 'items'}`}><ShoppingBag size={17} /><span className="tabular-nums ml-1.5">{count ? naira(sum) : 'Basket'}</span></Button>}
      </div></header>

      <section className="relative bg-[var(--brand)] text-white overflow-hidden">
        {b.cover_url && <><img src={b.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" /><span className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,.12) 75%)' }} /></>}
        <div className={`relative max-w-[1120px] mx-auto px-4 flex flex-col justify-end ${b.cover_url ? 'min-h-[min(68vh,560px)] py-10 sm:py-14' : 'py-16 sm:py-24'}`}>
          <h1 className="font-display font-semibold leading-[1.04] text-[40px] sm:text-[64px] max-w-[16ch] text-balance">{b.tagline || shop.name}</h1>
          {shop.message && <p className="text-[16px] mt-4 max-w-[52ch]">{shop.message}</p>}
          <div className="flex flex-wrap gap-3 mt-7"><button type="button" onClick={() => go('shop')} className="h-12 px-6 rounded-[var(--radius)] bg-white text-[var(--brand-deep)] font-semibold text-[15px]">{shop.ordering ? 'Start an order' : 'See what we have'}</button>
            {shop.booking && <Link to={`/book/${slug}`} className="h-12 px-6 rounded-[var(--radius)] border border-white font-semibold text-[15px] inline-flex items-center">Book a visit</Link>}{shop.rooms && <Link to={`/stay/${slug}`} className="h-12 px-6 rounded-[var(--radius)] border border-white font-semibold text-[15px] inline-flex items-center">Book a room</Link>}</div>
        </div></section>

      <main className="max-w-[1120px] mx-auto px-4">
        {best.length > 0 && <section className="pt-12"><h2 className="font-display text-[26px] font-semibold mb-5">What people come for</h2><ul className="flex gap-4 overflow-x-auto snap-x pb-3 -mx-4 px-4">{best.map((i) => <Item key={i.id} item={i} onChoose={choose} big />)}</ul></section>}
        <section id="shop" className="pt-12 scroll-mt-14">
          <div className="flex flex-wrap items-center gap-3 mb-6"><h2 className="font-display text-[26px] font-semibold mr-auto">{b.shop_title || 'Everything'}</h2>
            <label className="flex items-center gap-2 h-11 px-3.5 rounded-[var(--radius)] border border-[var(--line-strong)] focus-within:border-[var(--brand)] w-full sm:w-[260px]"><Search size={17} aria-hidden="true" /><span className="sr-only">Search</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="flex-1 min-w-0 bg-transparent outline-none text-[15px]" /></label></div>
          {groups.length > 1 && <div className="flex gap-2 overflow-x-auto pb-2 mb-5 -mx-4 px-4">{[null, ...groups.map(([n]) => n)].map((n) => <button key={n || 'all'} type="button" aria-pressed={cat === n} onClick={() => setCat(n)} className={`h-10 px-4 rounded-full text-[14px] whitespace-nowrap shrink-0 ${cat === n ? 'bg-[var(--brand)] text-white font-semibold' : 'bg-[var(--surface-3)]'}`}>{n || 'All'}</button>)}</div>}
          {shown.map(([name, items]) => <section key={name} className="mb-11">{groups.length > 1 && !cat && <h3 className="text-[18px] font-semibold mb-4">{name}</h3>}<ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8">{items.map((i) => <Item key={i.id} item={i} onChoose={choose} />)}</ul></section>)}
          {!shown.length && <p className="text-[15px] py-8">{shop.items.length ? 'Nothing matches that. Try another word.' : 'Nothing is listed yet. Come back soon.'}</p>}
        </section>
        {b.about && <section id="about" className="py-12 border-t border-[var(--line)] scroll-mt-14 grid md:grid-cols-[1fr_2fr] gap-4"><h2 className="font-display text-[26px] font-semibold">About us</h2><p className="text-[16px] leading-relaxed whitespace-pre-wrap max-w-[65ch]">{b.about}</p></section>}
        {extra}
        <section id="visit" className="py-12 border-t border-[var(--line)] scroll-mt-14 grid md:grid-cols-[1fr_2fr] gap-4"><h2 className="font-display text-[26px] font-semibold">Visit us</h2>
          <div className="text-[16px] grid gap-4">{shop.store?.address && <p>{shop.store.address}</p>}<Hours s={{ brand: b }} />
            <div className="flex flex-wrap gap-2">{shop.store?.address && <a className={linkButton} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name}, ${shop.store.address}`)}`}>Get directions</a>}{shop.store?.phone && <a className={linkButton} href={`tel:${shop.store.phone}`}>Call us</a>}{phone && <a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(phone, `Hello ${shop.name}, `)}>WhatsApp</a>}
              {Object.entries(social).map(([k, [l, base]]) => b[k] && <a key={k} className={linkButton} target="_blank" rel="noreferrer" href={base + encodeURIComponent(b[k].replace(/^@/, ''))}>{l}</a>)}</div></div></section>
      </main>
      <footer className="border-t border-[var(--line)] py-8 pb-28 flex items-center justify-center gap-2 text-[13px] text-[var(--ink-text-muted)]">Powered by <Logo className="h-4" /></footer>
      {shop.ordering && count > 0 && <div className="sm:hidden fixed inset-x-0 bottom-0 p-3 bg-[var(--surface)] border-t border-[var(--line)] z-10"><Button variant="primary" size="lg" className="w-full flex justify-between" onClick={onBasket}><span>See your order, {count} {count === 1 ? 'item' : 'items'}</span><span>{naira(sum)}</span></Button></div>}
    </div>
  )
}
