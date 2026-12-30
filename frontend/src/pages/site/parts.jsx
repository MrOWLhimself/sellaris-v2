import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { rpc } from '@/lib/api'
import { naira, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { ErrorText, Field, useSave } from '@/components/ui/Kit'
import { Logo } from '@/components/ui/Logo'
import { openNow, weekLines, weekOf } from '@/lib/site'

export const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
export { soldOut } from '@/pages/PublicMenu'
export const priceOf = (i) => (i.variants.length ? `From ${naira(Math.min(...i.variants.map((v) => v.price)))}` : naira(i.price))
const social = { instagram: ['Instagram', 'https://instagram.com/'], facebook: ['Facebook', 'https://facebook.com/'], tiktok: ['TikTok', 'https://tiktok.com/@'] }
const full = (list, key) => (Array.isArray(list) ? list : []).filter((x) => x && x[key])
export const servicesOf = (s) => (s.booking?.services?.length ? s.booking.services.map((x) => ({ ...x, text: x.description })) : full(s.brand.services, 'name'))
export const pagesOf = (s) => (Array.isArray(s.brand.gallery) ? s.brand.gallery : []).filter(Boolean)

export function ItemPicture({ item, className }) {
  return item.look === 'image' && item.image_url ? <img src={item.image_url} alt="" loading="lazy" className={`w-full object-cover ${className}`} />
    : <span aria-hidden="true" className={`w-full flex items-center justify-center font-display text-[40px] text-white ${className}`} style={{ backgroundColor: item.color || 'var(--brand)' }}>{item.name[0]?.toUpperCase()}</span>
}
// The one thing the page asks people to do: order, book, or write.
// A connected hotel is booked on TicketPass, which knows what is free. Other rooms are booked here.
export const RoomLink = ({ s, q = '', className, children, ...p }) => (s.hotel ? <a href={s.hotel.link} target="_blank" rel="noreferrer" className={className} {...p}>{children}</a> : <Link to={`/stay/${s.slug}${q}`} className={className} {...p}>{children}</Link>)
export const roomsOf = (s) => (s.hotel ? s.hotel.types : s.rooms ? s.room_types || [] : [])
export function Act({ s, className, children }) {
  if (!s.shop && !s.booking && (s.hotel || s.rooms)) return <RoomLink s={s} className={className}>{children || 'Book a room'}</RoomLink>
  const [text, to] = s.shop ? [s.shop.ordering ? 'Start an order' : 'See what we have', null] : s.booking ? ['Book a visit', `/book/${s.slug}`] : [s.brand.messages === false ? 'Contact us' : 'Send us a message', null]
  return to ? <Link to={to} className={className}>{children || text}</Link> : <button type="button" className={className} onClick={() => go(s.shop ? 'shop' : s.brand.messages === false ? 'visit' : 'message')}>{children || text}</button>
}
export const solid = 'inline-flex items-center justify-center h-12 px-6 rounded-[var(--radius)] bg-[var(--brand)] text-white font-semibold text-[15.5px] hover:bg-[var(--brand-deep)]'
export const line = 'inline-flex items-center justify-center h-12 px-6 rounded-[var(--radius)] border border-current font-semibold text-[15.5px]'

export function Name({ s, className = '' }) {
  return <button type="button" onClick={() => window.scrollTo({ top: 0 })} className="flex items-center gap-2.5 min-w-0 text-left">{s.brand.logo_url && <img src={s.brand.logo_url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />}<span className={`truncate ${className}`}>{s.name}</span></button>
}
export function linksOf(s) {
  const b = s.brand
  return [s.shop && [['restaurant', 'bar_lounge'].includes(s.type) ? 'Menu' : 'Shop', 'shop'], !s.shop && servicesOf(s).length > 0 && ['Services', 'services'], b.about && ['About', 'about'], pagesOf(s).length > 0 && ['Photos', 'photos'], ['Visit us', 'visit']].filter(Boolean)
}
export const Links = ({ s, className = '' }) => <nav aria-label="Main" className={`flex gap-6 text-[15px] ${className}`}>{linksOf(s).map(([l, id]) => <button key={id} type="button" className="hover:text-[var(--brand)] whitespace-nowrap" onClick={() => go(id)}>{l}</button>)}</nav>
export const BasketButton = ({ s, basket, className = '' }) => s.shop?.ordering && <button type="button" onClick={basket.open} disabled={!basket.count} aria-label={`Basket, ${basket.count} ${basket.count === 1 ? 'item' : 'items'}`} className={`inline-flex items-center gap-2 h-11 px-4 rounded-[var(--radius)] text-[15px] font-semibold shrink-0 ${basket.count ? 'bg-[var(--brand)] text-white' : 'border border-[var(--line-strong)]'} ${className}`}><ShoppingBag size={18} /><span className="tabular-nums">{basket.count ? naira(basket.sum) : 'Basket'}</span></button>
export const BasketBar = ({ s, basket }) => s.shop?.ordering && basket.count > 0 && <div className="sm:hidden fixed inset-x-0 bottom-0 p-3 bg-[var(--surface)] border-t border-[var(--line)] z-20"><Button variant="primary" size="lg" className="w-full flex justify-between" onClick={basket.open}><span>See your order, {basket.count} {basket.count === 1 ? 'item' : 'items'}</span><span>{naira(basket.sum)}</span></Button></div>

// Headings sit beside their section on wide screens ("side") or above it.
export function Section({ id, title, side, tone = '', children }) {
  return <section id={id} className={`scroll-mt-16 py-10 md:py-14 ${tone}`}><div className={`mx-auto px-5 max-w-[var(--page,1080px)] ${side ? 'md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12' : ''}`}>{title && <h2 className="font-display text-[30px] md:text-[38px] leading-[1.1] mb-7 text-balance">{title}</h2>}<div className="min-w-0">{children}</div></div></section>
}
export const About = ({ s, ...p }) => s.brand.about && <Section id="about" title="About us" {...p}><p className="text-[17px] md:text-[18px] leading-[1.7] whitespace-pre-wrap max-w-[64ch]">{s.brand.about}</p></Section>
export function People({ s, round, ...p }) {
  const list = s.shop ? [] : full(s.brand.people, 'name')
  return list.length > 0 && <Section id="people" title="Who you will meet" {...p}><ul className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-9">{list.map((x, i) => <li key={i}>{x.photo ? <img src={x.photo} alt="" loading="lazy" className={`w-full object-cover ${round ? 'aspect-square rounded-full' : 'aspect-[4/5] rounded-[var(--radius)]'}`} /> : <span aria-hidden="true" className={`w-full flex items-center justify-center font-display text-[44px] bg-[var(--surface-3)] text-[var(--brand)] ${round ? 'aspect-square rounded-full' : 'aspect-[4/5] rounded-[var(--radius)]'}`}>{x.name[0].toUpperCase()}</span>}<h3 className={`font-semibold text-[16.5px] mt-3.5 ${round ? 'text-center' : ''}`}>{x.name}</h3>{x.role && <p className={`text-[14.5px] text-[var(--ink-text-muted)] ${round ? 'text-center' : ''}`}>{x.role}</p>}</li>)}</ul></Section>
}
export function Photos({ s, tall, skip = 0, ...p }) {
  const list = pagesOf(s).slice(skip)
  return list.length > 0 && <Section id="photos" title="Photos" {...p}><ul className={`gap-3 md:gap-4 ${list.length === 1 ? 'max-w-[760px]' : list.length % 3 === 1 || list.length === 2 ? 'columns-2' : 'columns-2 md:columns-3'}`}>{list.map((u, i) => <li key={i} className="mb-3 md:mb-4 break-inside-avoid"><img src={u} alt={`${s.name}, photo ${i + 1 + skip}`} loading="lazy" className={`w-full object-cover rounded-[var(--radius)] ${tall ? 'aspect-[3/4]' : 'aspect-[4/3]'}`} /></li>)}</ul></Section>
}
export function Reviews({ s, ...p }) {
  const list = full(s.brand.reviews, 'text')
  return list.length > 0 && <Section id="reviews" title="What customers say" {...p}><ul className="grid md:grid-cols-2 gap-x-10 gap-y-9">{list.map((x, i) => <li key={i}><blockquote className="font-display text-[21px] md:text-[24px] leading-[1.4]">“{x.text}”</blockquote>{x.name && <p className="text-[15px] text-[var(--ink-text-muted)] mt-3">{x.name}</p>}</li>)}</ul></Section>
}
export function Hours({ s }) {
  const week = weekOf(s.brand)
  if (!week) return s.brand.hours ? <p className="whitespace-pre-wrap">{s.brand.hours}</p> : null
  return <div><Status s={s} /><dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-0.5">{weekLines(week).map(([d, t]) => <Fragment key={d}><dt>{d}</dt><dd className="opacity-75">{t}</dd></Fragment>)}</dl></div>
}
export function Status({ s, className = '' }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t) }, [])
  const now = openNow(weekOf(s.brand))
  return now && <p className={`flex items-center gap-2.5 font-semibold ${className}`}><span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: now.open ? '#22A05A' : '#C2790A' }} />{now.text}</p>
}
export const mapLink = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.store.address}`)}`
export function Visit({ s, ...p }) {
  const b = s.brand; const wa = b.whatsapp || s.store?.phone
  const a = 'underline underline-offset-4 decoration-1 hover:text-[var(--brand)]'
  return <Section id="visit" title="Visit us" {...p}><div className="grid sm:grid-cols-2 gap-8 text-[17px] leading-relaxed">
    <div className="grid gap-4 content-start">{s.store?.address && <p>{s.store.address}<br /><a className={a} target="_blank" rel="noreferrer" href={mapLink(s)}>Get directions</a></p>}<Hours s={s} />{s.reserve && <p><Link to={`/reserve/${s.slug}`} className={solid}>Reserve a table</Link></p>}{s.shop && s.booking && <p><Link to={`/book/${s.slug}`} className={solid}>Book a visit</Link></p>}{s.shop && (s.rooms || s.hotel) && <p><RoomLink s={s} className={solid}>Book a room</RoomLink></p>}</div>
    <ul className="grid gap-2.5 content-start">{s.store?.phone && <li><a className={a} href={`tel:${s.store.phone}`}>Call {s.store.phone}</a></li>}{wa && <li><a className={a} target="_blank" rel="noreferrer" href={whatsappLink(wa, `Hello ${s.name}, `)}>Chat on WhatsApp</a></li>}{Object.entries(social).map(([k, [l, base]]) => b[k] && <li key={k}><a className={a} target="_blank" rel="noreferrer" href={base + encodeURIComponent(b[k].replace(/^@/, ''))}>{l}</a></li>)}</ul></div></Section>
}
export function Message({ s, preview, title, ...p }) {
  const [key] = useState(() => crypto.randomUUID())
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: '', phone: '', about: '', body: '' })
  const [sent, setSent] = useState(false)
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const list = servicesOf(s)
  if (s.brand.messages === false) return null
  const submit = async (e) => { e.preventDefault(); if (!preview && await save(() => rpc('web_message', { p_name: s.slug, p: f, p_key: key }))) setSent(true) }
  return <Section id="message" title={title || (s.type === 'pharmacy' ? 'Ask the pharmacist' : s.shop ? 'Ask us anything' : 'Send us a message')} {...p}>{sent ? <p role="status" className="text-[18px]">Thank you, {f.name.trim().split(' ')[0]}. {s.name} has your message and will reach you on {f.phone}.</p>
    : <form onSubmit={submit} className="grid gap-4 max-w-[560px] p-5 md:p-7 rounded-[var(--radius-lg)] bg-[var(--surface)] text-[var(--ink-text)] border border-[var(--line)]">
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Your name"><Input value={f.name} onChange={on('name')} autoComplete="name" minLength={2} maxLength={60} required /></Field><Field label="Phone number"><Input type="tel" value={f.phone} onChange={on('phone')} autoComplete="tel" required placeholder="0803 000 0000" /></Field></div>
      {!s.shop && list.length > 1 && <Field label="What is it about?"><select value={f.about} onChange={on('about')} className="w-full h-11 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] bg-[var(--surface)] text-[15px]"><option value="">Anything else</option>{list.map((x, i) => <option key={i}>{x.name}</option>)}</select></Field>}
      <Field label="Your message"><Textarea rows={4} value={f.body} onChange={on('body')} minLength={5} maxLength={1000} required /></Field>
      <div><ErrorText>{error}</ErrorText><button disabled={busy} className={solid}>{busy ? 'Sending…' : 'Send message'}</button></div></form>}</Section>
}
export const Footer = ({ s, basket }) => <footer className={`px-5 py-10 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-4 max-w-[var(--page,1080px)] mx-auto text-[14px] text-[var(--ink-text-muted)] ${basket?.count ? 'pb-28 sm:pb-10' : ''}`}><span>{s.name}</span><span className="flex items-center gap-2">Powered by <Logo className="h-4" /></span></footer>
