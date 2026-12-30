import { lockedBy } from '@/lib/plans'
import { daysAgo } from '@/components/ui/DateRangePicker'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { askHotel, HOTEL_METHOD } from '@/lib/hotel'
import { can } from '@/lib/permissions'
import { addDays, daysBetween, fmtDate, fmtTime, longDay, naira, today } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, Panel, SaveBar, Stage, useLoad, useSave } from '@/components/ui/Kit'
import { DayPicker } from '@/components/DayPicker'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { linkButton } from '@/components/ShareLink'

const STAY = { booked: ['Booked', 'info'], in: ['In the hotel', 'success'], out: ['Left', 'neutral'], cancelled: ['Cancelled', 'neutral'], no_show: ['Did not come', 'danger'] }
const ROOM = { available: ['Ready', 'success'], inspected: ['Ready', 'success'], occupied: ['Guest inside', 'brand'], dirty: ['To clean', 'warning'], cleaning: ['Being cleaned', 'warning'], maintenance: ['Being repaired', 'danger'] }
const nightText = (s) => { const n = daysBetween(s.arrive, s.leave); return n === 1 ? '1 night' : `${n} nights` }

export default function Hotel() {
  const { staff } = useAuth()
  const [q, setQ] = useSearchParams()
  const [open, setOpen] = useState(null)
  const [booking, setBooking] = useState(null)
  const [said, setSaid] = useState(null)
  const { data: d, error, loading, reload } = useLoad(async () => { const x = await rpc('hotel_page', { p_tenant_id: staff.tenant_id }); return { ...x, stays: x.stays || [], setup: x.setup || {} } }, [staff.tenant_id])
  const where = q.get('tab')
  useEffect(() => { reload() }, [where, reload])
  // Bookings, rooms and photos change on HotelPass, so this page looks again by itself.
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') reload() }
    const t = setInterval(look, 20000); document.addEventListener('visibilitychange', look)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look) }
  }, [reload])
  if (loading && !d) return <Loading />
  if (!d) return <ErrorText>{error}</ErrorText>
  const on = d.link?.status === 'on'
  const tabs = [['now', 'Today'], ['list', 'Bookings'], ...(on ? [['rooms', 'Rooms and prices'], ['about', 'Hotel details']] : []), ...(can(staff, 'finance') ? [['money', 'Money']] : [])]
  const tab = tabs.some(([k]) => k === q.get('tab')) ? q.get('tab') : 'now'
  const now = d.stays.find((s) => s.id === open)
  return (
    <div>
      <Stage title={d.link?.name || 'Hotel'} action={on && <><a className={`${linkButton} h-11!`} href={d.desk} target="_blank" rel="noreferrer">Open front desk</a>{can(staff, 'bookings') && <Button variant="primary" onClick={() => { setSaid(null); setBooking({}) }}>New booking</Button>}</>}
        tabs={<div className="flex flex-wrap gap-2">{tabs.map(([k, l]) => <Button key={k} aria-pressed={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => { setSaid(null); setQ(k === 'now' ? {} : { tab: k }) }}>{l}</Button>)}</div>} />
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      {!on && <Panel className="p-5 mb-5 text-[14.5px]">The hotel is not connected now. These are your past records.</Panel>}
      {on && d.link.error && <Panel className="p-5 mb-5 text-[14.5px]"><span className="font-semibold">HotelPass is not answering.</span> Since {fmtTime(d.link.error_since)}. {d.link.waiting > 0 ? `${d.link.waiting === 1 ? '1 room charge is' : `${d.link.waiting} room charges are`} waiting to reach the front desk. Tell reception about ${d.link.waiting === 1 ? 'it' : 'them'} until it is back.` : 'New bookings and payments will show here when it is back.'} We keep trying, and nothing is lost.</Panel>}
      {on && d.setup.live === false && <Panel className="p-5 mb-5 text-[15px]"><span className="font-semibold">Guests cannot book online yet.</span> {(d.setup.types || []).some((t) => t.active) ? 'Press Go live on HotelPass when you are ready.' : 'Add your rooms and prices, then press Go live on HotelPass.'}{d.edit && <a className="block mt-2 font-semibold text-[var(--brand)]" href={d.edit} target="_blank" rel="noreferrer">Open HotelPass</a>}</Panel>}
      {tab === 'now' ? <Now d={d} onOpen={setOpen} /> : tab === 'list' ? <List d={d} onOpen={setOpen} /> : tab === 'rooms' ? <Rooms d={d} reload={reload} /> : tab === 'about' ? <About d={d} /> : <Money d={d} onOpen={setOpen} />}
      {booking && <Book types={d.setup.types || []} onClose={() => setBooking(null)} onDone={(ref) => { setBooking(null); setSaid(`Booked. The front desk has it now, as ${ref}.`); reload() }} />}
      {now && <Stay s={now} on={on} reload={reload} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Now({ d, onOpen }) {
  const coming = d.stays.filter((s) => s.status === 'booked' && s.arrive <= d.today); const inside = d.stays.filter((s) => s.status === 'in'); const leaving = inside.filter((s) => s.leave <= d.today)
  const rooms = (d.setup.types || []).flatMap((t) => t.rooms.map((r) => ({ ...r, type: t.name }))).sort((a, b) => a.no.localeCompare(b.no, undefined, { numeric: true }))
  const count = (...s) => rooms.filter((r) => s.includes(r.status)).length
  const line = (s) => <button key={s.id} type="button" onClick={() => onOpen(s.id)} className="w-full flex justify-between items-center gap-3 px-4 py-3 text-left hover:bg-[var(--surface-2)]"><span><span className="block text-[14.5px] font-semibold">{s.name}</span><Muted>{s.rooms ? `Room ${s.rooms}` : s.type}, {nightText(s)}</Muted></span>{Number(s.owed) > 0 ? <span className="text-[14.5px] whitespace-nowrap">Owes {naira(s.owed)}</span> : <Badge tone="success">Paid</Badge>}</button>
  return (
    <div>
      <div className="grid md:grid-cols-2 gap-5 mb-8">
        <section><Heading>Arriving</Heading><div className="panel divide-y divide-[var(--line)]">{coming.length ? coming.map(line) : <Muted className="block p-4">Nobody else is expected today.</Muted>}</div></section>
        <section><Heading>Leaving</Heading><div className="panel divide-y divide-[var(--line)]">{leaving.length ? leaving.map(line) : <Muted className="block p-4">Nobody is due to leave today.</Muted>}</div></section>
      </div>
      {rooms.length > 0 && <><div className="flex flex-wrap items-baseline justify-between gap-2 mb-3"><Heading className="mb-0!">All rooms</Heading><Muted>{count('occupied')} with guests, {count('available', 'inspected')} ready, {count('dirty', 'cleaning')} to clean</Muted></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">{rooms.map((r) => {
          const s = inside.find((x) => (x.rooms || '').split(', ').includes(r.no)); const [text, tone] = ROOM[r.status] || [r.status, 'ink-text-muted']
          return <article key={r.no} className="panel p-4" style={{ borderLeft: `5px solid var(--${tone})` }}><div className="flex justify-between items-baseline gap-2"><span className="text-[19px] font-semibold">{r.no}</span><Muted className="truncate">{r.type}</Muted></div>{s ? <button type="button" className="text-left w-full mt-1" onClick={() => onOpen(s.id)}><span className="block text-[14.5px] font-medium truncate">{s.name}</span><Muted>{Number(s.owed) > 0 ? `Owes ${naira(s.owed)}` : `Until ${fmtDate(s.leave).replace(/ \d{4}$/, '')}`}</Muted></button> : <p className="text-[14.5px] mt-1">{text}</p>}</article>
        })}</div></>}
    </div>
  )
}

function List({ d, onOpen }) {
  const [q, setQ] = useState('')
  const s = q.trim().toLowerCase()
  const rows = [...d.stays].sort((a, b) => b.arrive.localeCompare(a.arrive)).filter((x) => !s || `${x.no} ${x.name} ${x.phone || ''} ${x.rooms || ''}`.toLowerCase().includes(s))
  return <div><Input className="max-w-[300px] mb-4" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bookings" placeholder="Name, phone, room or booking number" />
    <DataTable rows={rows} onRow={(x) => onOpen(x.id)} empty="No bookings yet. They show here as soon as the front desk or a guest makes one." columns={[{ label: 'Guest', get: (x) => <>{x.name}<Muted className="block">{x.no}</Muted></> }, { label: 'Room', get: (x) => (x.rooms ? `${x.rooms}, ${x.type}` : x.type) }, { label: 'Arrives', get: (x) => fmtDate(x.arrive) }, { label: 'Leaves', get: (x) => fmtDate(x.leave) }, { label: 'Status', get: (x) => <Badge tone={STAY[x.status][1]}>{STAY[x.status][0]}</Badge> }, { label: 'Owes', right: true, get: (x) => (['cancelled', 'no_show'].includes(x.status) ? '' : naira(x.owed)) }]} /></div>
}

function Stay({ s, on, reload, onClose }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [receipt, setReceipt] = useState(null)
  const paid = s.money.reduce((t, m) => t + (m.kind === 'payment' ? 1 : -1) * Number(m.amount), 0)
  const cancel = async () => { if (window.confirm(`Cancel ${s.name}’s booking? The room can be sold again at once.`) && await save((key) => askHotel(staff.tenant_id, 'cancel', { booking: s.booking }, key))) reload() }
  return (
    <Modal title={s.name} onClose={onClose}>
      <div className="flex justify-between gap-3 mb-4 text-[14.5px]"><div><div className="font-medium">{fmtDate(s.arrive)} to {fmtDate(s.leave)}</div><Muted className="block">{nightText(s)}, {s.guests === 1 ? '1 guest' : `${s.guests} guests`}</Muted><Muted className="block">{s.rooms ? `Room ${s.rooms}, ` : ''}{s.type}{s.phone && `, ${s.phone}`}</Muted><Muted className="block">{s.no}</Muted></div><Badge tone={STAY[s.status][1]}>{STAY[s.status][0]}</Badge></div>
      {s.note && <p className="text-[14.5px] mb-3">“{s.note}”</p>}
      {s.unpaid_note && Number(s.owed) > 0 && <p className="text-[14.5px] mb-3 text-[var(--danger)]">Left without paying everything: {s.unpaid_note}</p>}
      <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] mb-4 text-[14.5px]">
        {s.bills.length ? s.bills.map((b) => <li key={b.id}><button type="button" className="w-full flex justify-between gap-3 py-2.5 text-left" onClick={() => setReceipt(b.id)}><span className="text-[var(--brand)]">{b.room ? 'Room' : `Food and drinks, receipt ${b.no}`}</span><span>{naira(b.total)}</span></button></li>) : s.status !== 'cancelled' && <li className="flex justify-between py-2.5"><span>Room</span><span>{naira(s.gross)}</span></li>}
        {s.money.map((m, i) => <li key={i} className="flex justify-between gap-3 py-2.5 text-[var(--ink-text-muted)]"><span>{m.kind === 'payment' ? HOTEL_METHOD[m.method] : `Given back, ${HOTEL_METHOD[m.method].toLowerCase()}`}, {fmtDate(m.at)}{m.by && m.method !== 'ticketpass' && `, ${m.by}`}</span><span>{m.kind === 'payment' ? '-' : ''}{naira(m.amount)}</span></li>)}
        {s.history && s.status === 'out' && s.paid_status === 'paid' && Number(s.owed) === 0 && <li className="flex justify-between py-2.5 text-[var(--ink-text-muted)]"><span>Paid on HotelPass</span><span>-{naira(s.gross)}</span></li>}
        {['booked', 'in', 'out'].includes(s.status) && <li className="flex justify-between py-2.5 font-semibold"><span>Left to pay</span><span>{naira(s.owed)}</span></li>}
        {Number(s.extra) > 0 && <li className="flex justify-between py-2.5 font-semibold"><span>To give back to the guest</span><span>{naira(s.extra)}</span></li>}
      </ul>
      <ErrorText>{error}</ErrorText>
      <Muted className="block">{s.status === 'in' ? 'The guest pays at the front desk.' : s.status === 'booked' ? 'The front desk checks the guest in and gives the room.' : s.history ? 'This booking ended before the hotel was connected, so it is not counted under Money.' : ''}</Muted>
      {on && s.status === 'booked' && paid === 0 && can(staff, 'finance') && <Button className="mt-4" disabled={busy} onClick={cancel}>{busy ? 'Cancelling…' : 'Cancel booking'}</Button>}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); reload() }} />}
    </Modal>
  )
}

function Book({ types, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const live = (types || []).filter((t) => t.active)
  const [f, setF] = useState({ name: '', phone: '', type: live[0]?.id || '', from: today(), to: addDays(today(), 1), rooms: 1, guests: 1, note: '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const n = f.from && f.to > f.from ? daysBetween(f.from, f.to) : 0
  const { data: cal, error: calBad, loading } = useLoad(() => (n && n <= 45 ? askHotel(staff.tenant_id, 'calendar', { from: f.from, to: f.to }) : Promise.resolve(null)), [f.from, f.to, n, staff.tenant_id])
  const days = cal?.types.find((t) => t.id === f.type)?.days || []
  const free = days.length ? Math.min(...days.map((x) => x.available)) : null
  const total = days.reduce((t, x) => t + Number(x.price), 0) * Number(f.rooms || 0)
  async function submit(e) { e.preventDefault(); let r; if (await save(async (key) => { r = await askHotel(staff.tenant_id, 'book', { ...f, rooms: Number(f.rooms), guests: Number(f.guests) }, key) })) onDone(r.reference) }
  if (!live.length) return <Modal title="New booking" onClose={onClose}><p className="text-[14.5px]">Add a kind of room first, under Rooms and prices.</p></Modal>
  return (
    <Modal title="New booking" onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <div className="grid grid-cols-2 gap-4"><Field label="Guest name"><Input value={f.name} minLength={2} maxLength={80} onChange={on('name')} required /></Field><Field label="Phone number"><Input type="tel" value={f.phone} maxLength={20} onChange={on('phone')} required /></Field></div>
      <div className="grid grid-cols-2 gap-4"><Field label="Arrives"><Input type="date" value={f.from} min={today()} onChange={(e) => setF({ ...f, from: e.target.value, to: e.target.value >= f.to ? addDays(e.target.value, 1) : f.to })} required /></Field><Field label="Leaves"><Input type="date" value={f.to} min={addDays(f.from || today(), 1)} max={addDays(f.from || today(), 45)} onChange={on('to')} required /></Field></div>
      <Field label="Kind of room"><Select value={f.type} onChange={on('type')} required>{live.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Rooms"><Input type="number" min="1" max={free || 20} value={f.rooms} onChange={on('rooms')} required /></Field><Field label="Guests"><Input type="number" min="1" max="40" value={f.guests} onChange={on('guests')} required /></Field></div>
      <Field label="Note"><Input value={f.note} maxLength={500} onChange={on('note')} placeholder="Optional" /></Field>
      <p role="status" className="text-[14.5px]">{loading ? 'Checking free rooms…' : free === null ? calBad : free > 0 ? <><span className="font-semibold">{naira(total)}</span> for {n === 1 ? '1 night' : `${n} nights`}. {free} free on those days.</> : <span className="text-[var(--danger)]">No room of this kind is free on all those days.</span>}</p>
      <div><Muted className="block mb-2">The guest pays at the front desk.</Muted><ErrorText>{error}</ErrorText><SaveBar busy={busy} disabled={!free} label="Book" onCancel={onClose} /></div>
    </form></Modal>
  )
}

function Rooms({ d, reload }) {
  const { staff } = useAuth()
  const [from, setFrom] = useState(today())
  const [type, setType] = useState(null)
  const [days, setDays] = useState(null)
  const edit = can(staff, 'settings')
  const { data: cal, error, loading, reload: again } = useLoad(() => askHotel(staff.tenant_id, 'calendar', { from, to: addDays(from, 14) }), [staff.tenant_id, from])
  const types = d.setup.types || []
  const done = () => { setType(null); setDays(null); reload(); again() }
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Kinds of room</Heading>{edit && <Button size="sm" onClick={() => setType({})}>Add kind of room</Button>}</div>
      <div className="mb-9"><DataTable rows={types} onRow={edit ? setType : undefined} empty="Add your first kind of room, such as Standard." columns={[{ label: 'Name', get: (t) => <span className="flex items-center gap-3">{t.image && <img src={t.image} alt="" loading="lazy" className="w-12 h-12 rounded-[10px] object-cover shrink-0" />}<span>{t.name}{!t.active && <Muted className="block">Not on sale</Muted>}</span></span> }, { label: 'Sleeps', get: (t) => t.sleeps }, { label: 'Rooms', get: (t) => t.count }, { label: 'Room numbers', get: (t) => t.rooms.map((r) => r.no).join(', ') || 'None yet' }, { label: 'Price a night', right: true, get: (t) => naira(t.price) }]} /></div>
      {types.some((t) => t.active) && <><div className="flex flex-wrap justify-between items-center gap-3 mb-4"><Heading className="mb-0!">Free rooms and prices by day</Heading>{edit && <Button size="sm" onClick={() => setDays({ from: today() })}>Change prices for some days</Button>}</div>
        <div className="mb-4"><DayPicker day={from} onChange={setFrom} step={7} /></div><ErrorText>{error}</ErrorText>
        {loading && !cal ? <Loading /> : cal && <div className="panel overflow-x-auto"><table className="min-w-[1000px] w-full text-[13.5px]"><thead><tr><th className="p-3 text-left font-medium w-[130px]"><span className="sr-only">Kind of room</span></th>{cal.types[0]?.days.map((x) => <th key={x.date} className={`py-2.5 px-1 font-normal border-l border-[var(--line)] ${x.date === d.today ? 'text-[var(--brand)] font-semibold' : 'text-[var(--ink-text-muted)]'}`}>{new Date(`${x.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short' })}<span className="block text-[14px]">{Number(x.date.slice(8))}</span></th>)}</tr></thead>
          <tbody>{cal.types.map((t) => { const me = types.find((x) => x.id === t.id); return <tr key={t.id} className="border-t border-[var(--line)]"><th className="p-3 text-left text-[14.5px] font-semibold">{me?.name}</th>{t.days.map((x) => <td key={x.date} className="p-0 border-l border-[var(--line)] text-center"><button type="button" disabled={!edit || x.date < d.today} aria-label={`${me?.name}, ${longDay(x.date)}: ${x.closed ? 'closed' : `${x.available} free, ${naira(x.price)}`}`} onClick={() => setDays({ type: t.id, from: x.date, price: x.price, closed: x.closed })} className={`w-full px-1 py-2.5 enabled:hover:bg-[var(--surface-2)] ${x.closed || !x.available ? 'text-[var(--danger)]' : ''}`}><span className="block font-semibold text-[14.5px]">{x.closed ? 'Closed' : x.available ? `${x.available} free` : 'Full'}</span><span className={Number(x.price) !== Number(me?.price) ? 'font-medium text-[var(--brand)]' : 'text-[var(--ink-text-muted)]'}>{Number(x.price).toLocaleString('en-NG')}</span></button></td>)}</tr> })}</tbody></table></div>}</>}
      {type && <TypeForm t={type} onClose={() => setType(null)} onDone={done} />}
      {days && <DaysForm x={days} types={types.filter((t) => t.active)} onClose={() => setDays(null)} onDone={done} />}
    </div>
  )
}

// What guests see, exactly as it stands on HotelPass.
const words = (v) => (Array.isArray(v) ? v : []).map((x) => (typeof x === 'string' ? x : x?.name || x?.label)).filter(Boolean)
function About({ d }) {
  const a = d.setup.about || {}; const pics = [...new Set([a.cover_image, ...(Array.isArray(a.images) ? a.images : [])].filter((x) => typeof x === 'string'))]
  const lines = [['Address', [a.address, a.area, d.setup.city, a.state].filter(Boolean).join(', ')], ['Phone', a.front_desk_phone || a.contact_phone], ['WhatsApp', a.whatsapp_number], ['Check in', a.check_in_time && `From ${String(a.check_in_time).slice(0, 5)}`], ['Check out', a.check_out_time && `By ${String(a.check_out_time).slice(0, 5)}`], ['Breakfast', a.breakfast_hours], ['Pay at the hotel', a.allow_pay_on_arrival === undefined ? null : a.allow_pay_on_arrival ? 'Guests may book online and pay when they arrive' : 'Off, guests pay online'], ['Cancelling', a.cancellation_policy], ['Children', a.child_policy], ['Pets', a.pet_policy], ['House rules', a.house_rules], ['Guest rating', Number(a.total_reviews) > 0 && `${Number(a.average_rating).toFixed(1)} from ${a.total_reviews} ${Number(a.total_reviews) === 1 ? 'review' : 'reviews'}`]].filter(([, v]) => typeof v === 'string' && v)
  return (
    <div className="max-w-[920px]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5"><p className="text-[15px] max-w-[52ch]">This comes from HotelPass. Change it there and it changes here.</p><div className="flex flex-wrap gap-2.5">{d.web && <a className={`${linkButton} h-11!`} href={d.web} target="_blank" rel="noreferrer">See the booking page</a>}{d.edit && <a className={`${linkButton} h-11!`} href={`${d.edit}?tab=details`} target="_blank" rel="noreferrer">Change on HotelPass</a>}</div></div>
      {pics.length > 0 ? <div className="grid grid-cols-3 md:grid-cols-4 gap-2 mb-8">{pics.slice(0, 9).map((u, i) => <img key={u} src={u} alt={i ? '' : d.link.name} loading="lazy" className={`w-full h-full object-cover rounded-[12px] ${i ? 'aspect-square' : 'col-span-3 md:col-span-2 md:row-span-2 aspect-[16/10] md:aspect-auto'}`} />)}</div> : <Panel className="p-5 mb-8 text-[15px]">No photos yet. Hotels with photos get far more bookings.</Panel>}
      {a.description && <p className="text-[16px] leading-relaxed mb-8 max-w-[68ch] whitespace-pre-wrap">{a.description}</p>}
      {words(a.amenities).length > 0 && <section className="mb-8"><Heading>Facilities</Heading><p className="text-[15px] leading-relaxed">{words(a.amenities).join(', ')}</p></section>}
      {lines.length > 0 && <Panel className="divide-y divide-[var(--line)]">{lines.map(([k, v]) => <div key={k} className="grid sm:grid-cols-[170px_1fr] gap-x-5 gap-y-0.5 px-5 py-3.5 text-[15px]"><span className="text-[var(--ink-text-muted)]">{k}</span><span className="whitespace-pre-wrap">{v}</span></div>)}</Panel>}
    </div>
  )
}

function TypeForm({ t, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: t.name || '', price: t.price ?? '', count: t.count ?? '', sleeps: t.sleeps || 2, description: t.description || '', numbers: (t.rooms || []).map((r) => r.no).join(', '), active: t.active !== false })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const nos = f.numbers.split(/[,\n]+/).map((x) => x.trim()).filter(Boolean)
  async function submit(e) { e.preventDefault(); if (await save((key) => askHotel(staff.tenant_id, 'type', { ...f, type: t.id, price: Number(f.price), count: Number(f.count), sleeps: Number(f.sleeps), numbers: nos }, key))) onDone() }
  return (
    <Modal title={t.id ? t.name : 'Add kind of room'} onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <Field label="Name"><Input value={f.name} minLength={2} maxLength={80} onChange={on('name')} placeholder="e.g. Standard, Deluxe" required /></Field>
      <div className="grid grid-cols-3 gap-4"><Field label="Price a night"><Input type="number" min="1" step="any" value={f.price} onChange={on('price')} required /></Field><Field label="How many rooms?"><Input type="number" min="1" max="500" value={f.count} onChange={on('count')} required /></Field><Field label="Sleeps"><Input type="number" min="1" max="20" value={f.sleeps} onChange={on('sleeps')} required /></Field></div>
      <Field label="Room numbers" hint={nos.length && Number(f.count) !== nos.length ? `You typed ${nos.length} numbers for ${f.count || 0} rooms.` : 'With a comma between them.'}><Input value={f.numbers} onChange={on('numbers')} placeholder="101, 102, 103" /></Field>
      <Field label="About the room"><Textarea rows={2} maxLength={1000} value={f.description} onChange={on('description')} placeholder="e.g. Queen bed, AC, hot water, breakfast for two" /></Field>
      {t.id && <label className="flex items-center gap-3 text-[14.5px]"><input type="checkbox" className="w-5 h-5 accent-[var(--brand)]" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />On sale</label>}
      <div><Muted className="block">This is what guests pay, with any VAT inside it. Photos and room details are added on HotelPass.</Muted><div className="mt-3"><ErrorText>{error}</ErrorText></div><SaveBar busy={busy} onCancel={onClose} /></div>
    </form></Modal>
  )
}

function DaysForm({ x, types, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ type: x.type || types[0]?.id, from: x.from, to: x.from, price: x.price ?? types[0]?.price ?? '', min_stay: 1, how: x.closed ? 'closed' : 'price' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) { e.preventDefault(); if (await save((key) => askHotel(staff.tenant_id, 'prices', { type: f.type, from: f.from, to: f.to, ...(f.how === 'usual' ? { reset: true } : { price: f.how === 'price' ? Number(f.price) : null, closed: f.how === 'closed', min_stay: Number(f.min_stay) }) }, key))) onDone() }
  return (
    <Modal title="Prices for some days" onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <Field label="Kind of room"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, price: types.find((t) => t.id === e.target.value)?.price ?? '' })}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="First night"><Input type="date" min={today()} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: e.target.value > f.to ? e.target.value : f.to })} required /></Field><Field label="Last night"><Input type="date" min={f.from} value={f.to} onChange={on('to')} required /></Field></div>
      <Field label="What changes?"><Select value={f.how} onChange={on('how')}><option value="price">A different price</option><option value="closed">Closed, not on sale</option><option value="usual">Back to the usual price</option></Select></Field>
      {f.how === 'price' && <div className="grid grid-cols-2 gap-4"><Field label="Price a night"><Input type="number" min="1" step="any" value={f.price} onChange={on('price')} required /></Field><Field label="Shortest stay, nights"><Input type="number" min="1" max="60" value={f.min_stay} onChange={on('min_stay')} required /></Field></div>}
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div>
    </form></Modal>
  )
}

function Money({ d, onOpen }) {
  const { staff } = useAuth()
  const min = lockedBy(staff, 'history') ? daysAgo(29) : undefined
  const [r, setR] = useState(() => { const first = `${today().slice(0, 8)}01`; return { from: min && first < min ? min : first, to: today() } })
  const [paying, setPaying] = useState(false)
  const { data: m, error, loading, reload } = useLoad(() => rpc('hotel_income', { p_tenant_id: staff.tenant_id, p_from: r.from, p_to: r.to }), [staff.tenant_id, r.from, r.to])
  const owing = d.stays.filter((s) => !s.history && ['in', 'out'].includes(s.status) && Number(s.owed) > 0)
  const row = (label, v, note, strong) => <div className={`flex justify-between gap-4 px-5 py-3.5 text-[15px] ${strong ? 'font-semibold' : ''}`}><span>{label}{note && <Muted className="block font-normal">{note}</Muted>}</span><span className="tabular-nums whitespace-nowrap">{naira(v)}</span></div>
  return (
    <div className="max-w-[920px]">
      <div className="flex flex-wrap gap-4 mb-6"><Field label="From"><Input type="date" value={r.from} min={min} max={r.to} onChange={(e) => e.target.value && (!min || e.target.value >= min) && setR({ ...r, from: e.target.value })} /></Field><Field label="To"><Input type="date" value={r.to} min={r.from} onChange={(e) => e.target.value && setR({ ...r, to: e.target.value })} /></Field></div>
      <ErrorText>{error}</ErrorText>
      {loading && !m ? <Loading /> : m && <div className="grid md:grid-cols-2 gap-x-6 gap-y-8 items-start">
        <section><Heading>What you sold</Heading><Panel className="divide-y divide-[var(--line)]">{row('Rooms', m.rooms, 'Counted when the guest checks in')}{row('Bar', m.bar)}{row('Kitchen', m.kitchen)}{row('Total', m.total, m.charged > 0 ? `${naira(m.charged)} of it was charged to rooms` : null, true)}{Number(m.refunds) > 0 && row('Refunds', -m.refunds)}</Panel></section>
        <section><Heading>Taken at the front desk</Heading><Panel className="divide-y divide-[var(--line)]">{m.desk.filter((x) => x.method !== 'ticketpass').length ? m.desk.filter((x) => x.method !== 'ticketpass').map((x, i) => <div key={i}>{row(HOTEL_METHOD[x.method], x.amount, x.by)}</div>) : <Muted className="block p-5">No payment at the front desk in these days.</Muted>}</Panel></section>
        <section><Heading>{Number(m.held) < 0 ? 'Owed to TicketPass' : 'Held by TicketPass'}</Heading><Panel className="p-5"><p className="font-display text-[30px] font-semibold tracking-[-0.03em]">{naira(Math.abs(m.held))}</p><p className="text-[14.5px] text-[var(--ink-text-muted)] mt-1">{Number(m.held) < 0 ? 'You owe TicketPass this fee, for guests who booked online and paid you at the hotel. It comes off your next online payment.' : 'Guests paid this online. It is yours, after TicketPass fees, but it is not in your bank yet.'}</p>{Number(m.fees) > 0 && <p className="text-[14.5px] mt-3">Fees in these days: {naira(m.fees)}</p>}{Number(m.held) > 0 && <Button className="mt-4" onClick={() => setPaying(true)}>TicketPass paid me</Button>}
          {m.payouts.length > 0 && <ul className="mt-5 border-t border-[var(--line)] pt-3 text-[14.5px] grid gap-1.5">{m.payouts.slice(0, 5).map((p, i) => <li key={i} className="flex justify-between"><span>Paid to you, {fmtDate(p.paid_on)}</span><span>{naira(p.amount)}</span></li>)}</ul>}</Panel></section>
        <section><Heading>Guests who owe</Heading><Panel className="divide-y divide-[var(--line)]">{owing.length ? owing.map((s) => <button key={s.id} type="button" onClick={() => onOpen(s.id)} className="w-full flex justify-between gap-3 px-5 py-3.5 text-left text-[14.5px] hover:bg-[var(--surface-2)]"><span><span className="font-semibold">{s.name}</span><Muted className="block">{s.status === 'in' ? `In room ${s.rooms}` : `Left ${fmtDate(s.leave)}`}</Muted></span><span>{naira(s.owed)}</span></button>) : <Muted className="block p-5">Nobody owes you.</Muted>}</Panel></section>
      </div>}
      {paying && <Payout held={m.held} onClose={() => setPaying(false)} onDone={() => { setPaying(false); reload() }} />}
    </div>
  )
}
function Payout({ held, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ amount: held, on: today(), note: '' })
  return <Modal title="TicketPass paid me" onClose={onClose}><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save((key) => rpc('hotel_payout', { p_tenant_id: staff.tenant_id, p_amount: Number(f.amount), p_paid_on: f.on, p_note: f.note, p_key: key }))) onDone() }}>
    <p className="text-[14.5px]">Record this only when you see the money in your bank.</p>
    <div className="grid grid-cols-2 gap-4"><Field label="Amount"><Input type="number" min="1" step="any" max={held} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></Field><Field label="Day it arrived"><Input type="date" max={today()} value={f.on} onChange={(e) => setF({ ...f, on: e.target.value })} required /></Field></div>
    <Field label="Note"><Input value={f.note} maxLength={200} placeholder="Optional" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
    <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div></form></Modal>
}
