import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { naira } from '@/lib/format'
import { Shop } from '@/pages/public/Shop'
import { About, Act, RoomLink, roomsOf, BasketBar, BasketButton, Footer, Hours, ItemPicture, Links, Message, Name, People, Photos, Reviews, Section, Visit, go, line, mapLink, pagesOf, priceOf, servicesOf, soldOut, solid } from '@/pages/site/parts'

const nothing = (s, q) => <p className="text-[16px] py-10">{s.shop.items.length && q ? 'Nothing matches that. Try another word.' : 'Nothing is listed yet. Come back soon.'}</p>
const match = (i, q) => !q || `${i.name} ${i.description || ''}`.toLowerCase().includes(q)
const firstPicture = (items) => items.find((i) => i.look === 'image' && i.image_url)?.image_url
const minutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)
// Pictures an owner chose, or their colour with the name in it, so a page never has a hole.
const Cover = ({ s, src = s.brand.cover_url, className = '' }) => (src ? <img src={src} alt="" className={`object-cover ${className}`} /> : <span aria-hidden="true" className={`bg-[var(--brand)] text-white font-display flex items-center justify-center text-center p-8 text-[clamp(34px,6vw,76px)] leading-none text-balance ${className}`}>{s.name}</span>)
const Tail = ({ s, preview, basket, side, people = {}, photos = {} }) => <><About s={s} side={side} /><People s={s} side={side} {...people} /><Reviews s={s} side={side} /><Photos s={s} {...photos} /><Visit s={s} side={side} /><Message s={s} preview={preview} side={side} tone="bg-[var(--surface-3)]" /><Footer s={s} basket={basket} /></>

// ---------- Shops ----------
function Market({ s, basket, preview }) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState(null)
  const find = q.trim().toLowerCase(); const b = s.brand
  const shown = basket.groups.filter(([n]) => !cat || n === cat).map(([n, items]) => [n, items.filter((i) => match(i, find))]).filter(([, x]) => x.length)
  const best = !find && !cat ? (b.featured || []).map((id) => s.shop.items.find((i) => i.id === id)).filter(Boolean) : []
  const card = (i) => { const out = soldOut(i); return (
    <li key={i.id} className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] border border-[var(--line)] p-2.5"><div className={`overflow-hidden rounded-[calc(var(--radius)-4px)] ${out ? 'opacity-45' : ''}`}><ItemPicture item={i} className="aspect-square" /></div>
      <span className="font-bold text-[17px] tabular-nums mt-2.5">{priceOf(i)}</span><h3 className="text-[14.5px] leading-snug line-clamp-2 mb-2.5">{i.name}</h3>
      {out ? <span className="mt-auto h-10 flex items-center text-[14px] text-[var(--ink-text-muted)]">Sold out</span> : s.shop.ordering && <button type="button" aria-label={`Add ${i.name}`} onClick={() => basket.choose(i)} className="mt-auto h-10 rounded-[calc(var(--radius)-4px)] bg-[var(--surface-3)] text-[var(--brand-deep)] font-semibold text-[14.5px] hover:bg-[var(--brand)] hover:text-white">Add</button>}</li>) }
  const grid = (items) => <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 md:gap-3.5">{items.map(card)}</ul>
  return (
    <div className="bg-[var(--ink)]">
      <header className="sticky top-0 z-10 bg-[var(--brand)] text-white"><div className="max-w-[1240px] mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2.5"><Name s={s} className="font-bold text-[19px]" />
        <label className="order-last md:order-none basis-full md:basis-0 grow flex items-center gap-2.5 h-12 px-4 rounded-[var(--radius)] bg-[var(--surface)] text-[var(--ink-text)]"><Search size={19} aria-hidden="true" /><span className="sr-only">Search {s.name}</span><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setCat(null) }} placeholder={`Search ${s.shop.items.length} items`} className="flex-1 min-w-0 bg-transparent outline-none text-[16px]" /></label>
        <BasketButton s={s} basket={basket} className="ml-auto md:ml-0 border-white/50! bg-transparent! enabled:bg-white! enabled:text-[var(--brand-deep)]!" /></div></header>
      <main id="shop" className="max-w-[1240px] mx-auto px-4 pt-5 pb-12 scroll-mt-32">
        {!find && !cat && <section className="grid md:grid-cols-[1.2fr_1fr] rounded-[var(--radius-lg)] overflow-hidden bg-[var(--surface-3)] mb-6"><div className="p-6 md:p-9 flex flex-col justify-center"><h1 className="font-display text-[30px] md:text-[40px] font-semibold leading-[1.08] text-balance">{b.tagline || `Shop at ${s.name}`}</h1>{s.shop.message && <p className="text-[16px] mt-3 max-w-[48ch]">{s.shop.message}</p>}{s.shop.ordering && <p className="text-[15px] mt-3 text-[var(--ink-text-muted)]">{[s.shop.pickup && 'Pick up at the store', s.shop.delivery && `Delivery ${naira(s.shop.delivery_fee)}`].filter(Boolean).join(', or ')}</p>}</div>{b.cover_url && <img src={b.cover_url} alt="" className="w-full h-48 md:h-full md:max-h-[300px] object-cover" />}</section>}
        {basket.groups.length > 1 && !find && <div className="flex gap-2.5 overflow-x-auto pb-2 mb-6 -mx-4 px-4">{[[null, s.shop.items], ...basket.groups].map(([n, items]) => <button key={n || 'all'} type="button" aria-pressed={cat === n} onClick={() => setCat(n)} className={`shrink-0 flex items-center gap-2.5 h-12 pl-1.5 pr-4 rounded-full border text-[14.5px] font-semibold ${cat === n ? 'bg-[var(--brand)] text-white border-[var(--brand)]' : 'bg-[var(--surface)] border-[var(--line)]'}`}>{firstPicture(items) ? <img src={firstPicture(items)} alt="" className="w-9 h-9 rounded-full object-cover" /> : <span className="w-1.5" />}{n || 'Everything'}</button>)}</div>}
        {best.length > 0 && <section className="mb-9"><h2 className="font-display text-[23px] font-semibold mb-3.5">Popular</h2>{grid(best)}</section>}
        {shown.map(([n, items]) => <section key={n} className="mb-9"><h2 className="font-display text-[23px] font-semibold mb-3.5">{n}</h2>{grid(items)}</section>)}
        {!shown.length && nothing(s, find)}
      </main>
      <div className="bg-[var(--surface)]"><Tail {...{ s, preview, basket }} side /></div>
    </div>)
}

function Boutique({ s, basket, preview }) {
  const [cat, setCat] = useState(null); const b = s.brand
  const items = basket.groups.filter(([n]) => !cat || n === cat).flatMap(([, x]) => x)
  const best = new Set(b.featured || []); const list = cat ? items : [...items.filter((i) => best.has(i.id)), ...items.filter((i) => !best.has(i.id))]
  return (
    <div>
      <header className="absolute inset-x-0 top-0 z-10 text-white"><div className="max-w-[1320px] mx-auto px-5 h-20 flex items-center justify-between gap-6"><Name s={s} className="font-display text-[24px]" /><Links s={s} className="max-md:hidden [&_button:hover]:text-white [&_button:hover]:underline underline-offset-8" /></div></header>
      <section className="relative min-h-[88svh] flex items-end bg-[var(--brand)] text-white overflow-hidden">{b.cover_url && <><img src={b.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" /><span className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,.22) 60%, rgba(0,0,0,.5))' }} /></>}
        <div className="relative w-full max-w-[1320px] mx-auto px-5 pb-10 md:pb-14 flex flex-wrap items-end justify-between gap-8"><h1 className="font-display text-[clamp(46px,9vw,132px)] leading-[.95] tracking-[-0.03em] max-w-[11ch] text-balance">{b.tagline || s.name}</h1><Act s={s} className="text-[17px] pb-2 border-b border-white">{b.shop_title || 'See the collection'}</Act></div></section>
      <main id="shop" className="max-w-[1320px] mx-auto px-5 pt-14 pb-10 scroll-mt-4">
        {s.shop.message && <p className="font-display text-[25px] md:text-[34px] leading-[1.3] max-w-[26ch] md:max-w-[34ch] mb-12">{s.shop.message}</p>}
        <div className="flex items-center justify-between gap-5 mb-8 border-b border-[var(--line-strong)]"><div className="flex gap-7 overflow-x-auto">{[null, ...basket.groups.map(([n]) => n)].map((n) => <button key={n || 'all'} type="button" aria-pressed={cat === n} onClick={() => setCat(n)} className={`py-4 text-[16px] whitespace-nowrap border-b-2 -mb-px ${cat === n ? 'border-[var(--brand)] font-semibold' : 'border-transparent text-[var(--ink-text-muted)]'}`}>{n || 'All'}</button>)}</div><BasketButton s={s} basket={basket} className="max-sm:hidden mb-2" /></div>
        {list.length ? <ul className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 md:gap-x-6 gap-y-10 md:gap-y-14">{list.map((i) => { const out = soldOut(i); const can = s.shop.ordering && !out; const Tag = can ? 'button' : 'div'; return (
          <li key={i.id}><Tag {...(can ? { type: 'button', onClick: () => basket.choose(i), 'aria-label': `Add ${i.name}` } : {})} className="group block w-full text-left"><span className={`block overflow-hidden ${out ? 'opacity-45' : ''}`}><ItemPicture item={i} className="aspect-[3/4] transition-transform duration-500 group-hover:scale-[1.03]" /></span><span className="flex flex-wrap justify-between gap-x-4 mt-3.5 text-[16px]"><span>{i.name}</span><span className="tabular-nums">{out ? 'Sold out' : priceOf(i)}</span></span>{can && <span className="text-[14.5px] text-[var(--ink-text-muted)] underline underline-offset-4">{i.variants.length ? 'Choose your size' : 'Add to basket'}</span>}</Tag></li>) })}</ul> : nothing(s)}
      </main>
      <Tail {...{ s, preview, basket }} photos={{ tall: true }} />
    </div>)
}

function Kitchen({ s, basket, preview }) {
  const b = s.brand; const best = (b.featured || []).map((id) => s.shop.items.find((i) => i.id === id)).filter(Boolean)
  const id = (n) => `m-${n.replace(/\W+/g, '-')}`
  const add = (i) => (soldOut(i) ? <span className="text-[14px] text-[var(--ink-text-muted)] whitespace-nowrap">Sold out</span> : s.shop.ordering && <button type="button" aria-label={`Add ${i.name}`} onClick={() => basket.choose(i)} className="w-11 h-11 shrink-0 rounded-full bg-[var(--brand)] text-white grid place-items-center hover:bg-[var(--brand-deep)]"><Plus size={20} /></button>)
  return (
    <div>
      <header className="max-w-[1160px] mx-auto px-5 h-20 flex items-center justify-between gap-6"><Name s={s} className="font-display text-[22px]" /><div className="flex items-center gap-7"><Links s={s} className="max-md:hidden" /><BasketButton s={s} basket={basket} /></div></header>
      <section className="max-w-[1160px] mx-auto px-5 grid md:grid-cols-2 gap-8 md:gap-12 items-center pb-12"><div className="py-4"><h1 className="font-display text-[42px] md:text-[64px] leading-[1.04] text-balance">{b.tagline || s.name}</h1>{s.shop.message && <p className="text-[18px] leading-relaxed mt-5 max-w-[42ch]">{s.shop.message}</p>}<div className="flex flex-wrap gap-3 mt-7"><Act s={s} className={solid} />{s.store?.address && <a className={line} target="_blank" rel="noreferrer" href={mapLink(s)}>Find us</a>}</div></div>
        <Cover s={s} className="w-full aspect-[4/3] md:aspect-square rounded-[var(--radius-lg)]" /></section>
      {best.length > 0 && <section className="bg-[var(--brand)] text-white py-12"><div className="max-w-[1160px] mx-auto px-5"><h2 className="font-display text-[30px] md:text-[38px] mb-6">Start with these</h2><ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{best.slice(0, 6).map((i) => <li key={i.id} className="flex gap-4 items-center"><ItemPicture item={i} className="w-24! h-24 rounded-full shrink-0" /><span><span className="block text-[18px] font-semibold leading-snug">{i.name}</span><span className="tabular-nums">{priceOf(i)}</span></span></li>)}</ul></div></section>}
      <main id="shop" className="scroll-mt-0"><div className="sticky top-0 z-10 bg-[var(--surface)] border-b border-[var(--line)]"><div className="max-w-[1160px] mx-auto px-5 flex gap-7 overflow-x-auto">{basket.groups.map(([n]) => <button key={n} type="button" onClick={() => go(id(n))} className="py-4 text-[16px] font-semibold whitespace-nowrap hover:text-[var(--brand)]">{n}</button>)}</div></div>
        <div className="max-w-[1160px] mx-auto px-5 py-10">{basket.groups.map(([n, items]) => <section key={n} id={id(n)} className="scroll-mt-20 mb-14"><h2 className="font-display text-[32px] md:text-[42px] mb-5">{n}</h2><ul className="grid md:grid-cols-2 gap-x-14">{items.map((i) => <li key={i.id} className={`flex items-center gap-4 py-4 border-b border-[var(--line)] ${soldOut(i) ? 'opacity-55' : ''}`}>{i.look === 'image' && i.image_url && <img src={i.image_url} alt="" loading="lazy" className="w-[72px] h-[72px] rounded-[var(--radius)] object-cover shrink-0" />}<div className="flex-1 min-w-0"><div className="flex items-baseline gap-2"><h3 className="text-[17px] font-semibold">{i.name}</h3><span aria-hidden="true" className="flex-1 border-b-2 border-dotted border-[var(--line-strong)] min-w-4" /><span className="tabular-nums text-[16px]">{priceOf(i)}</span></div>{i.description && <p className="text-[15px] text-[var(--ink-text-muted)] mt-0.5 line-clamp-2">{i.description}</p>}</div>{add(i)}</li>)}</ul></section>)}{!basket.groups.length && nothing(s)}</div></main>
      <Tail {...{ s, preview, basket }} side />
    </div>)
}

const Classic = ({ s, basket, preview }) => <Shop shop={{ ...s.shop, name: s.name, brand: s.brand }} slug={s.slug} groups={basket.groups} count={basket.count} sum={basket.sum} onChoose={basket.choose} onBasket={basket.open} extra={<div className="-mx-4"><Reviews s={s} /><Photos s={s} /><Message s={s} preview={preview} side /></div>} />

// ---------- Professional sites ----------
function Studio({ s, preview }) {
  const b = s.brand; const list = servicesOf(s); const groups = [...list.reduce((m, x) => m.set(x.category || '', [...(m.get(x.category || '') || []), x]), new Map())]
  return (
    <div>
      <div className="bg-[var(--surface-3)]"><header className="max-w-[1160px] mx-auto px-5 h-20 flex items-center justify-between gap-6"><Name s={s} className="font-display text-[24px]" /><Links s={s} className="max-md:hidden" /></header>
        <section className="max-w-[1160px] mx-auto px-5 grid md:grid-cols-[1.15fr_1fr] gap-10 items-end"><div className="pt-8 md:pb-24"><h1 className="font-display text-[46px] md:text-[74px] leading-[1.02] text-balance">{b.tagline || s.name}</h1><div className="text-[17px] leading-relaxed mt-6 grid gap-2">{s.store?.address && <p>{s.store.address}</p>}<Hours s={s} /></div><div className="flex flex-wrap gap-3 mt-8"><Act s={s} className={solid} />{list.length > 0 && <button type="button" className={line} onClick={() => go('services')}>See prices</button>}</div></div>
          <Cover s={s} className="w-full max-w-[460px] mx-auto aspect-[4/5] rounded-t-full" /></section></div>
      {list.length > 0 && <Section id="services" title="Services and prices" side><div className="grid gap-9">{groups.map(([g, x]) => <div key={g}>{g && <h3 className="font-display text-[23px] mb-1 text-[var(--brand)]">{g}</h3>}<ul className="divide-y divide-[var(--line)]">{x.map((i, n) => <li key={i.id || n} className="py-4 flex items-center gap-5"><div className="flex-1 min-w-0"><h4 className="text-[17.5px] font-semibold">{i.name}</h4>{(i.text || i.minutes) && <p className="text-[15px] text-[var(--ink-text-muted)]">{[i.minutes && minutes(i.minutes), i.text].filter(Boolean).join('. ')}</p>}</div>{Number(i.price) > 0 && <span className="text-[17px] tabular-nums">{naira(i.price)}</span>}{i.id && s.booking && <Link to={`/book/${s.slug}?service=${i.id}`} aria-label={`Book ${i.name}`} className="h-11 px-5 inline-flex items-center rounded-full border border-[var(--brand)] text-[var(--brand)] font-semibold text-[15px] hover:bg-[var(--brand)] hover:text-white">Book</Link>}</li>)}</ul></div>)}</div></Section>}
      <Tail {...{ s, preview }} side people={{ round: true, side: false }} />
    </div>)
}

function Practice({ s, preview }) {
  const b = s.brand; const list = servicesOf(s)
  return (
    <div>
      <header className="border-b border-[var(--line)]"><div className="max-w-[1160px] mx-auto px-5 h-20 flex items-center justify-between gap-6"><Name s={s} className="font-display text-[22px] font-semibold" /><Links s={s} className="max-md:hidden" />{s.store?.phone && <a href={`tel:${s.store.phone}`} className="text-[16px] font-semibold text-[var(--brand)] whitespace-nowrap">Call us</a>}</div></header>
      <section className="max-w-[1160px] mx-auto px-5 py-14 md:py-24"><h1 className="font-display text-[40px] md:text-[68px] leading-[1.08] tracking-[-0.02em] max-w-[18ch] text-balance">{b.tagline || s.name}</h1><div className="flex flex-wrap gap-3 mt-9"><Act s={s} className={solid} />{s.booking && b.messages !== false && <button type="button" className={line} onClick={() => go('message')}>Send a message</button>}</div></section>
      {b.cover_url && <img src={b.cover_url} alt="" className="w-full max-h-[460px] object-cover" />}
      {list.length > 0 && <Section id="services" title="What we do"><ul className="grid md:grid-cols-2 gap-x-14">{list.map((x, i) => <li key={x.id || i} className="border-t border-[var(--line-strong)] py-6"><h3 className="font-display text-[23px] font-semibold leading-snug">{x.name}</h3>{x.text && <p className="text-[16.5px] leading-relaxed mt-2 text-[var(--ink-text-muted)]">{x.text}</p>}{Number(x.price) > 0 && <p className="text-[16px] mt-2 tabular-nums">From {naira(x.price)}</p>}</li>)}</ul></Section>}
      <Tail {...{ s, preview }} side people={{ side: false }} />
    </div>)
}

function Showcase({ s, preview }) {
  const b = s.brand; const list = servicesOf(s); const pics = [b.cover_url, ...pagesOf(s)].filter(Boolean); const hero = pics.slice(0, pics.length >= 5 ? 5 : pics.length >= 3 ? 3 : 1)
  return (
    <div>
      <header className="max-w-[1320px] mx-auto px-5 h-20 flex items-center justify-between gap-6"><Name s={s} className="font-display text-[22px] font-semibold" /><Links s={s} className="max-md:hidden" /><Act s={s} className={`${solid} h-11! max-sm:hidden`} /></header>
      <section className="max-w-[1320px] mx-auto px-5"><div className={`grid gap-2 md:gap-3 h-[54svh] min-h-[340px] ${hero.length === 5 ? 'grid-cols-4 grid-rows-2' : hero.length === 3 ? 'grid-cols-3 grid-rows-2' : ''}`}>{(hero.length ? hero : [null]).map((u, i) => <Cover key={i} s={s} src={u || ''} className={`w-full h-full rounded-[var(--radius)] ${hero.length > 1 && i === 0 ? 'col-span-2 row-span-2' : ''}`} />)}</div>
        <div className="grid md:grid-cols-[1.6fr_1fr] gap-8 py-12 md:py-16"><h1 className="font-display text-[40px] md:text-[66px] font-semibold leading-[1.02] tracking-[-0.03em] text-balance">{b.tagline || s.name}</h1><div className="text-[17px] leading-relaxed grid gap-4 content-end">{s.store?.address && <p>{s.store.address}</p>}<Hours s={s} /><div><Act s={s} className={solid} /></div></div></div></section>
      {roomsOf(s).length > 0 && <Section id="rooms" title="Rooms"><ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">{roomsOf(s).map((r) => <li key={r.id}>{r.image_url && <img src={r.image_url} alt={r.name} loading="lazy" className="w-full aspect-[4/3] object-cover rounded-[var(--radius)] mb-4" />}<h3 className="font-display text-[24px] font-semibold leading-snug">{r.name}</h3><p className="text-[16px] mt-1 tabular-nums">{naira(r.price)} a night{r.sleeps ? `, sleeps ${r.sleeps}` : ''}</p>{r.description && <p className="text-[16px] leading-relaxed mt-2 text-[var(--ink-text-muted)]">{r.description}</p>}<RoomLink s={s} className="inline-block mt-3 font-semibold text-[16px] underline underline-offset-4" aria-label={`Book ${r.name}`}>Book this room</RoomLink></li>)}</ul></Section>}
      {list.length > 0 && <Section id="services" title={s.rooms || s.hotel ? 'What you get' : 'What we do'} tone="bg-[var(--brand)] text-white"><ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-9">{list.map((x, i) => <li key={x.id || i}><h3 className="font-display text-[24px] font-semibold leading-snug">{x.name}</h3>{x.text && <p className="text-[16.5px] leading-relaxed mt-2">{x.text}</p>}{Number(x.price) > 0 && <p className="text-[16px] mt-2 tabular-nums">From {naira(x.price)}</p>}</li>)}</ul></Section>}
      <Tail {...{ s, preview }} side photos={{ skip: Math.max(hero.length - (b.cover_url ? 1 : 0), 0) }} people={{ side: false }} />
    </div>)
}
export const VIEWS = { market: Market, boutique: Boutique, kitchen: Kitchen, classic: Classic, studio: Studio, practice: Practice, showcase: Showcase }
export { BasketBar }
