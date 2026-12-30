import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { addDays, clock12, dayIn, longDay, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Muted, useLoad, useSave } from '@/components/ui/Kit'
import { linkButton } from '@/components/ShareLink'
import { PublicFrame } from '@/pages/PublicMenu'
import { chip, Gone } from '@/pages/public/Book'

const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`
export function Reserve() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data: shop, error, loading } = useLoad(() => rpc('reserve_shop', { p_slug: slug }), [slug])
  const [n, setN] = useState(2)
  const [day, setDay] = useState(today())
  const [at, setAt] = useState(null)
  const [f, setF] = useState({ name: '', phone: '', note: '' })
  const [key] = useState(() => crypto.randomUUID())
  const { busy, error: bad, save } = useSave()
  const { data: times, reload } = useLoad(() => rpc('reserve_times', { p_slug: slug, p_day: day, p_people: n }), [slug, day, n])
  if (loading) return <Gone>Loading…</Gone>
  if (!shop) return <Gone>{error || 'This business is not taking reservations online right now.'}</Gone>
  const change = (fn) => { fn(); setAt(null) }
  const submit = async (e) => { e.preventDefault(); if (await save(() => rpc('reserve_table', { p_slug: slug, p: { ...f, people: n, at }, p_key: key }))) navigate(`/reservation/${key}`); else { setAt(null); reload() } }
  const days = Array.from({ length: 30 }, (_, i) => addDays(today(), i)).filter((d) => shop.days.includes(new Date(`${d}T12:00:00Z`).getUTCDay() || 7))
  return (
    <PublicFrame>
      <header className="mb-7"><h1 className="font-display text-[30px] font-semibold leading-tight">Reserve a table at {shop.name}</h1>{shop.store?.address && <Muted className="block mt-1">{shop.store.address}</Muted>}{shop.message && <p className="text-[14.5px] mt-3 p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">{shop.message}</p>}</header>
      <section className="mb-8"><Heading>How many of you?</Heading><div className="flex gap-2 flex-wrap">{Array.from({ length: Math.min(shop.max_people, 20) }, (_, i) => i + 1).map((x) => <button key={x} type="button" aria-label={people(x)} aria-pressed={n === x} className={`${chip(n === x)} min-w-12 px-0!`} onClick={() => change(() => setN(x))}>{x}</button>)}</div>{shop.store?.phone && <Muted className="block mt-2">More than {Math.min(shop.max_people, 20)}? Call <a className="text-[var(--brand)]" href={`tel:${shop.store.phone}`}>{shop.store.phone}</a></Muted>}</section>
      <section className="mb-8"><Heading>When?</Heading>
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">{days.map((d) => <button key={d} type="button" aria-pressed={day === d} className={`${chip(day === d)} h-16! px-3 shrink-0 leading-tight`} onClick={() => change(() => setDay(d))}><span className="block text-[13.5px] font-normal">{d === today() ? 'Today' : new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short' })}</span>{new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</button>)}</div>
        <div className="flex flex-wrap gap-2 mt-3" aria-live="polite">{times == null ? <Muted>Checking tables…</Muted> : times.length ? times.map((t) => <button key={t} type="button" aria-pressed={at === t} className={chip(at === t)} onClick={() => setAt(t)}>{clock12(t)}</button>) : <Muted>No free table for {people(n)} that day. Try another day.</Muted>}</div></section>
      {bad && !at && <ErrorText>{bad}</ErrorText>}
      {at && <form onSubmit={submit} className="panel p-5 grid gap-4">
        <p className="text-[15px] font-semibold">A table for {people(n)}, {longDay(dayIn(at))} at {clock12(at)}</p>
        <Field label="Your name"><Input value={f.name} minLength={2} maxLength={60} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <Field label="Your phone number"><Input type="tel" value={f.phone} autoComplete="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field>
        <Field label="Anything we should know?"><Input value={f.note} maxLength={300} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional, e.g. a birthday or an allergy" /></Field>
        <ErrorText>{bad}</ErrorText><Button type="submit" variant="primary" size="lg" disabled={busy}>{busy ? 'Reserving…' : 'Reserve this table'}</Button></form>}
    </PublicFrame>)
}

export function ReservationPage() {
  const { token } = useParams()
  const { data: r, error, loading, reload } = useLoad(() => rpc('reservation_view', { p_token: token }), [token])
  const { busy, error: bad, save } = useSave()
  if (loading) return <Gone>Loading…</Gone>
  if (!r) return <Gone>{error || 'We could not find this reservation.'}</Gone>
  const cancel = async () => { if (window.confirm('Cancel this reservation?') && await save(() => rpc('reservation_cancel', { p_token: token }))) reload() }
  return (
    <PublicFrame>
      <h1 className="font-display text-[30px] font-semibold leading-tight mb-5">{{ booked: `Your table at ${r.business} is reserved`, seated: `Enjoy your time at ${r.business}`, done: 'Thank you for coming', cancelled: 'This reservation is cancelled', no_show: 'You missed this reservation' }[r.status]}</h1>
      <div className="panel p-5 text-[15px]"><p className="text-[18px] font-semibold">{longDay(dayIn(r.starts_at))}, {clock12(r.starts_at)}</p><p>{r.name}, {people(r.people)}</p>{r.note && <Muted className="block mt-2">{r.note}</Muted>}</div>
      {r.address && <p className="text-[15px] mt-4">{r.address}</p>}
      <div className="flex gap-2 mt-4">{r.phone && <a className={linkButton} href={`tel:${r.phone}`}>Call {r.business}</a>}{r.can_cancel && <Button size="sm" disabled={busy} onClick={cancel}>Cancel reservation</Button>}</div>
      <div className="mt-3"><ErrorText>{bad}</ErrorText></div>
    </PublicFrame>)
}
