import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { shopPay } from '@/lib/billing'
import { addDays, clock12, dayIn, longDay, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Muted, useLoad, useSave } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'
import { linkButton } from '@/components/ShareLink'

export const Gone = ({ children }) => <PublicFrame><p className="text-center pt-16 text-[14px]">{children}</p></PublicFrame>
export const chip = (on) => `h-11 px-4 rounded-[var(--radius)] text-[14px] font-medium border ${on ? 'bg-[var(--brand)] text-white border-[var(--brand)]' : 'bg-[var(--surface)] border-[var(--line-strong)]'}`

export function Book() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data: shop, error, loading } = useLoad(() => rpc('booking_shop', { p_slug: slug }), [slug])
  const [params] = useSearchParams()
  const [items, setItems] = useState(params.get('service') ? [params.get('service')] : [])
  const [who, setWho] = useState('')
  const [day, setDay] = useState(today())
  const [at, setAt] = useState(null)
  const [f, setF] = useState({ name: '', phone: '', note: '' })
  const [key] = useState(() => crypto.randomUUID())
  const { busy, error: saveError, save } = useSave()
  const { data: times, reload } = useLoad(() => (items.length ? rpc('booking_times', { p_slug: slug, p_items: items, p_staff_id: who || null, p_day: day }) : null), [slug, items.join(), who, day])
  const groups = useMemo(() => { const m = new Map(); for (const s of shop?.services || []) m.set(s.category || '', [...(m.get(s.category || '') || []), s]); return [...m] }, [shop])
  if (loading) return <Gone>Loading…</Gone>
  if (!shop) return <Gone>{error || 'This business is not taking bookings online right now.'}</Gone>
  const chosen = shop.services.filter((s) => items.includes(s.id)); const sum = chosen.reduce((s, x) => s + Number(x.price), 0)
  const deposit = shop.deposit_type === 'percent' ? Math.round((sum * Math.min(shop.deposit_value || 0, 100)) / 100) : shop.deposit_type === 'flat' ? Math.min(shop.deposit_value || 0, sum) : 0
  const change = (fn) => { fn(); setAt(null) }
  const submit = async (e) => {
    e.preventDefault()
    if (await save(() => rpc('book_visit', { p_slug: slug, p: { ...f, items, staff_id: who, at }, p_key: key }))) navigate(`/visit/${key}`)
    else { setAt(null); reload() }
  }
  return (
    <PublicFrame>
      <header className="mb-7"><h1 className="font-display text-[30px] font-semibold leading-tight">Book with {shop.name}</h1>{shop.store?.address && <Muted className="block mt-1">{shop.store.address}</Muted>}{shop.message && <p className="text-[14.5px] mt-3 p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">{shop.message}</p>}</header>
      <Heading>What would you like?</Heading>
      <div className="grid gap-5 mb-8">{groups.map(([g, list]) => <div key={g}>{g && <h3 className="text-[14.5px] text-[var(--ink-text-muted)] mb-1.5">{g}</h3>}<div className="grid gap-2">{list.map((s) => { const on = items.includes(s.id); return (
        <label key={s.id} className={`panel p-4 flex items-center gap-3.5 cursor-pointer ${on ? 'ring-2 ring-[var(--brand)]' : ''}`}><input type="checkbox" className="w-5 h-5 accent-[var(--brand)] shrink-0" checked={on} onChange={() => change(() => setItems(on ? items.filter((x) => x !== s.id) : [...items, s.id]))} /><span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold">{s.name}</span><Muted>{s.minutes} minutes{s.description && `. ${s.description}`}</Muted></span><span className="font-medium text-[14.5px]">{naira(s.price)}</span></label>) })}</div></div>)}</div>
      {items.length > 0 && <>
        {shop.people.length > 1 && <section className="mb-8"><Heading>With who?</Heading><div className="flex flex-wrap gap-2">{[{ id: '', name: 'Anyone' }, ...shop.people].map((p) => <button key={p.id} type="button" aria-pressed={who === p.id} className={chip(who === p.id)} onClick={() => change(() => setWho(p.id))}>{p.name}</button>)}</div></section>}
        <section className="mb-8"><Heading>When?</Heading>
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">{Array.from({ length: 14 }, (_, i) => addDays(today(), i)).map((d) => <button key={d} type="button" aria-pressed={day === d} className={`${chip(day === d)} h-16 px-3 shrink-0 leading-tight`} onClick={() => change(() => setDay(d))}><span className="block text-[13.5px] font-normal">{d === today() ? 'Today' : new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short' })}</span>{new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</button>)}</div>
          <div className="flex flex-wrap gap-2 mt-3" aria-live="polite">{times === null || times === undefined ? <Muted>Checking times…</Muted> : times.length ? times.map((t) => <button key={t} type="button" aria-pressed={at === t} className={chip(at === t)} onClick={() => setAt(t)}>{clock12(t)}</button>) : <Muted>No free time that day. Try another day.</Muted>}</div></section>
        {saveError && !at && <ErrorText>{saveError}</ErrorText>}
        {at && <form onSubmit={submit} className="panel p-5 grid gap-4">
          <p className="text-[14.5px]"><span className="font-semibold">{longDay(dayIn(at))} at {clock12(at)}</span><span className="block text-[var(--ink-text-muted)]">{chosen.map((s) => s.name).join(', ')}, {naira(sum)}{Number(shop.vat_rate) > 0 && ' plus VAT'}. {deposit > 0 ? `You pay a deposit of ${naira(deposit)} to keep this time, and the rest at the shop.` : 'Pay at the shop.'}</span></p>
          <Field label="Your name"><Input value={f.name} minLength={2} maxLength={60} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Your phone number"><Input type="tel" value={f.phone} autoComplete="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field>
          <Field label="Anything we should know?"><Input value={f.note} maxLength={300} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional" /></Field>
          <ErrorText>{saveError}</ErrorText><Button type="submit" variant="primary" size="lg" disabled={busy}>{busy ? 'Booking…' : deposit > 0 ? 'Book, then pay the deposit' : 'Book this time'}</Button></form>}
      </>}
    </PublicFrame>
  )
}

export function VisitPage() {
  const { token } = useParams()
  const { data: v, error, loading, reload } = useLoad(() => rpc('visit_view', { p_token: token }), [token])
  const { busy, error: saveError, save } = useSave()
  if (loading) return <Gone>Loading…</Gone>
  if (!v) return <Gone>{error || 'We could not find this booking.'}</Gone>
  const pay = () => save(async () => { const r = await shopPay({ action: 'link', kind: 'visit', id: token }); window.location = r.url })
  const owe = v.status === 'booked' ? Math.max(0, Number(v.deposit) - Number(v.deposit_paid)) : 0; const paid = Number(v.deposit_paid)
  const cancel = async () => { if (window.confirm('Cancel this booking?') && await save(() => rpc('visit_cancel', { p_token: token }))) reload() }
  return (
    <PublicFrame>
      <Muted>{v.business}</Muted>
      <h1 className="font-display text-[30px] font-semibold leading-tight mt-1 mb-5">{{ booked: v.lapsed ? 'This time was not kept' : owe > 0 ? 'One step left: your deposit' : 'You are booked', arrived: 'You are checked in', done: 'Thank you for coming', cancelled: 'This booking is cancelled', no_show: 'You missed this booking' }[v.status]}</h1>
      <div className="panel p-5 text-[14.5px]"><p className="text-[17px] font-semibold">{longDay(dayIn(v.starts_at))}</p><p className="mb-3">{clock12(v.starts_at)}{v.staff && ` with ${v.staff}`}</p><ul className="border-t border-[var(--line)] pt-3 grid gap-1">{v.services.map((s, i) => <li key={i} className="flex justify-between"><span>{s.name}</span><span>{naira(s.price)}</span></li>)}{paid > 0 && <li className="flex justify-between font-semibold pt-1"><span>Deposit paid</span><span>{naira(paid)}</span></li>}</ul></div>
      {v.lapsed && v.status === 'booked' && <p className="text-[15px] mt-4">The deposit was not paid in time, so others can book this time. <Link className="font-semibold text-[var(--brand)]" to={`/book/${v.slug}`}>Book again</Link></p>}
      {owe > 0 && !v.lapsed && <div className="mt-4">{v.can_pay && <Button variant="primary" size="lg" className="w-full mb-3" disabled={busy} onClick={pay}>{busy ? 'Opening…' : `Pay ${naira(owe)} now`}</Button>}{v.hold_until && <Muted className="block mb-3">We keep this time for you until {clock12(v.hold_until)}.</Muted>}{v.bank ? <p className="text-[14.5px] p-4 rounded-[var(--radius)] bg-[var(--surface-3)]">To pay by transfer, send {naira(owe)} to <span className="font-medium">{v.bank.number}</span>, {v.bank.bank}, {v.bank.name}. Then tell {v.business}.</p> : !v.can_pay && <p className="text-[15px]">{v.business} will contact you about the deposit of {naira(owe)}.</p>}</div>}
      {v.address && <p className="text-[14px] mt-4">{v.address}</p>}
      <div className="flex gap-2 mt-4">{v.phone && <a className={linkButton} href={`tel:${v.phone}`}>Call {v.business}</a>}{v.can_cancel && <Button size="sm" disabled={busy} onClick={cancel}>Cancel booking</Button>}</div>
      <div className="mt-3"><ErrorText>{saveError}</ErrorText></div>
    </PublicFrame>
  )
}
