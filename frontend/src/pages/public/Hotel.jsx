import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { addDays, daysBetween, longDay, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Modal, Muted, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'
import { linkButton } from '@/components/ShareLink'
import { Gone } from '@/pages/public/Book'

const time = (t) => { const [h, m] = t.split(':'); return `${h % 12 || 12}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'am' : 'pm'}` }
export function HotelBook() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [asked] = useSearchParams()
  const day = (k) => (/^\d{4}-\d\d-\d\d$/.test(asked.get(k) || '') ? asked.get(k) : '')
  const [from, setFrom] = useState(() => (day('arrive') >= today() ? day('arrive') : today()))
  const [to, setTo] = useState(() => (day('leave') > from ? day('leave') : addDays(from, 1)))
  const [pick, setPick] = useState(null)
  const [f, setF] = useState({ name: '', phone: '', guests: 1, note: '' })
  const [key] = useState(() => crypto.randomUUID())
  const { busy, error: saveError, setError, save } = useSave()
  const { data: shop, error, loading, reload } = useLoad(() => rpc('hotel_shop', { p_slug: slug, p_arrive: from, p_leave: to }), [slug, from, to])
  if (loading && !shop) return <Gone>Loading…</Gone>
  if (!shop) return <Gone>{error || 'This hotel is not taking bookings online right now.'}</Gone>
  const n = daysBetween(from, to); const cost = (t) => Math.round(n * t.price * (1 + Number(shop.vat_rate)))
  const submit = async (e) => { e.preventDefault(); if (await save(() => rpc('hotel_book', { p_slug: slug, p: { ...f, guests: Number(f.guests), type_id: pick.id, arrive: from, leave: to }, p_key: key }))) navigate(`/room/${key}`); else reload() }
  return (
    <PublicFrame>
      <header className="mb-6"><h1 className="font-display text-[30px] font-semibold leading-tight">{shop.name}</h1>{shop.store?.address && <Muted className="block mt-1">{shop.store.address}</Muted>}{shop.message && <p className="text-[14.5px] mt-3 p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">{shop.message}</p>}</header>
      <div className="grid grid-cols-2 gap-3 mb-6"><Field label="Arrive"><Input type="date" min={today()} value={from} onChange={(e) => { const v = e.target.value; if (!v) return; setFrom(v); if (v >= to) setTo(addDays(v, 1)) }} /></Field><Field label="Leave"><Input type="date" min={addDays(from, 1)} value={to} onChange={(e) => e.target.value > from && setTo(e.target.value)} /></Field></div>
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-4" aria-live="polite">{shop.types.map((t) => (
        <article key={t.id} className="panel overflow-hidden">{t.image_url && <img src={t.image_url} alt={`${t.name} room`} className="w-full aspect-[16/9] object-cover" />}
          <div className="p-5"><div className="flex justify-between gap-3"><h2 className="font-display text-[18px] font-semibold">{t.name}</h2><span className="text-right text-[15px] font-semibold">{naira(t.price)}<Muted className="block font-normal">a night</Muted></span></div>
            <p className="text-[14.5px] text-[var(--ink-text-muted)] mb-4">{t.description ? `${t.description}. ` : ''}Sleeps {t.sleeps}.{t.free > 0 && t.free <= 2 && <span className="text-[var(--warning)] font-medium"> Only {t.free} left for these days.</span>}</p>
            {t.free > 0 ? <Button variant="primary" className="w-full" onClick={() => { setError(null); setPick(t) }}>Book, {naira(cost(t))} for {n === 1 ? '1 night' : `${n} nights`}</Button> : <Muted>Not free for these days.</Muted>}</div></article>))}
        {!shop.types.length && <Muted>No rooms are listed yet.</Muted>}</div>
      <Muted className="block mt-6">Check in from {time(shop.check_in)}. Check out by {time(shop.check_out)}.{Number(shop.vat_rate) > 0 && ' Totals include VAT.'}</Muted>
      {pick && <Modal title={`${pick.name}, ${n === 1 ? '1 night' : `${n} nights`}`} onClose={() => setPick(null)}><form onSubmit={submit} className="grid gap-4">
        <p className="text-[14px]">{longDay(from)} to {longDay(to)}. <span className="font-semibold">{naira(cost(pick))}</span>, paid at the hotel.</p>
        <Field label="Your name"><Input value={f.name} minLength={2} maxLength={60} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Phone number"><Input type="tel" value={f.phone} autoComplete="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field><Field label="Guests"><Select value={f.guests} onChange={(e) => setF({ ...f, guests: e.target.value })}>{Array.from({ length: pick.sleeps }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select></Field></div>
        <Field label="Anything we should know?"><Input value={f.note} maxLength={300} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional, e.g. arriving late" /></Field>
        <div><ErrorText>{saveError}</ErrorText><SaveBar busy={busy} label="Book this room" onCancel={() => setPick(null)} /></div></form></Modal>}
    </PublicFrame>
  )
}
export function StayPage() {
  const { token } = useParams()
  const { data: s, error, loading } = useLoad(() => rpc('stay_view', { p_token: token }), [token])
  if (loading) return <Gone>Loading…</Gone>
  if (!s) return <Gone>{error || 'We could not find this booking.'}</Gone>
  return (
    <PublicFrame>
      <Muted>{s.business}, booking {s.number}</Muted>
      <h1 className="font-display text-[30px] font-semibold leading-tight mt-1 mb-5">{{ booked: 'Your room is booked', in: 'Enjoy your stay', out: 'Thank you for staying with us', cancelled: 'This booking is cancelled', no_show: 'You missed this booking' }[s.status]}</h1>
      <dl className="panel p-5 grid gap-3 text-[14.5px]">{[['Name', s.name], ['Room', `${s.type}, ${s.guests === 1 ? '1 guest' : `${s.guests} guests`}`], ['Arrive', `${longDay(s.arrive)}, from ${time(s.check_in)}`], ['Leave', longDay(s.leave)], [s.nights === 1 ? '1 night' : `${s.nights} nights`, naira(s.total)]].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-[var(--ink-text-muted)]">{k}</dt><dd className="font-medium text-right">{v}</dd></div>)}</dl>
      {s.address && <p className="text-[14px] mt-4">{s.address}</p>}
      {s.phone && <><a className={`${linkButton} mt-4`} href={`tel:${s.phone}`}>Call {s.business}</a><Muted className="block mt-3">To change or cancel, call the hotel.</Muted></>}
    </PublicFrame>
  )
}
