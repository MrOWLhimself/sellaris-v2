import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, patchSettings, rpc, updateRow } from '@/lib/api'
import { can } from '@/lib/permissions'
import { appLink } from '@/lib/tools'
import { shrinkPicture, uploadItemPicture } from '@/lib/image'
import { addDays, daysBetween, fmtDate, longDay, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { DayPicker } from '@/components/DayPicker'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { ShareBox } from '@/components/ShareBox'
import { ShareLink } from '@/components/ShareLink'

export const STAY = { booked: ['Booked', 'info'], in: ['In the hotel', 'success'], out: ['Left', 'neutral'], cancelled: ['Cancelled', 'neutral'], no_show: ['Did not come', 'danger'] }
const nights = (s) => daysBetween(s.arrive, s.leave)
const nightText = (n) => (n === 1 ? '1 night' : `${n} nights`)

export default function Rooms() {
  const { staff } = useAuth()
  const [tab, setTab] = useState('now')
  const [from, setFrom] = useState(today())
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const { data: d, error, loading, reload } = useLoad(() => rpc('hotel_board', { p_tenant_id: staff.tenant_id, p_from: from, p_days: 14 }), [staff.tenant_id, from])
  const setup = can(staff, 'settings')
  if (loading && !d) return <Loading />
  if (!d) return <ErrorText>{error}</ErrorText>
  const now = d.stays.find((s) => s.id === open)
  const tabs = [['now', 'Today'], ['calendar', 'Calendar'], ['list', 'Bookings'], ...(setup ? [['setup', 'Rooms and prices'], ['online', 'Online booking']] : [])]
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-3 mb-4"><h1 className="font-display text-[28px] leading-tight font-semibold">Rooms</h1>{d.rooms.length > 0 && <Button variant="primary" onClick={() => setEditing({})}>New booking</Button>}</div>
      <div className="flex flex-wrap gap-2 mb-6">{tabs.map(([k, l]) => <Button key={k} aria-pressed={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => setTab(k)}>{l}</Button>)}</div>
      <ErrorText>{error}</ErrorText>
      {!d.rooms.length && !['setup', 'online'].includes(tab) ? <div className="panel p-6 max-w-[560px] text-[14px]"><p className="mb-4">Add the kinds of room you have, then each room by its number.</p>{setup ? <Button variant="primary" onClick={() => setTab('setup')}>Add rooms</Button> : <Muted>Ask the owner to add them.</Muted>}</div>
        : tab === 'now' ? <Now d={d} reload={reload} onOpen={setOpen} /> : tab === 'calendar' ? <Calendar {...{ d, from, setFrom }} onOpen={setOpen} onNew={setEditing} /> : tab === 'list' ? <List onOpen={(s) => { setFrom(s.arrive); setOpen(s.id) }} /> : tab === 'setup' ? <Setup d={d} reload={reload} /> : <Online />}
      {editing && <StayForm stay={editing} types={d.types} rooms={d.rooms} onClose={() => setEditing(null)} onDone={(id) => { setEditing(null); setOpen(id); reload() }} />}
      {now && !editing && <Stay s={now} d={d} reload={reload} onClose={() => setOpen(null)} onEdit={() => setEditing(now)} />}
    </div>
  )
}

function Now({ d, reload, onOpen }) {
  const { busy, error, save } = useSave()
  const [block, setBlock] = useState(null)
  const live = d.stays.filter((s) => ['booked', 'in'].includes(s.status))
  const coming = live.filter((s) => s.status === 'booked' && s.arrive <= d.today); const leaving = live.filter((s) => s.status === 'in' && s.leave <= d.today)
  const set = async (r, status) => { if (await save(() => rpc('room_status', { p_id: r.id, p_status: status }))) reload() }
  const count = (fn) => d.rooms.filter(fn).length
  const line = (s, right) => <button key={s.id} type="button" onClick={() => onOpen(s.id)} className="w-full flex justify-between items-center gap-3 px-4 py-3 text-left hover:bg-[var(--surface-2)]"><span><span className="block text-[14px] font-semibold">{s.name}</span><Muted>{s.room ? `Room ${s.room}` : s.type}, {nightText(nights(s))}</Muted></span>{right}</button>
  return (
    <div>
      <ErrorText>{error}</ErrorText>
      <div className="grid md:grid-cols-2 gap-5 mb-8">
        <section><Heading>Arriving</Heading><div className="panel divide-y divide-[var(--line)]">{coming.length ? coming.map((s) => line(s, s.arrive < d.today ? <Badge tone="warning">Expected {fmtDate(s.arrive)}</Badge> : <span className="text-[13px] font-medium text-[var(--violet)]">Check in</span>)) : <Muted className="block p-4">Nobody else is expected today.</Muted>}</div></section>
        <section><Heading>Leaving</Heading><div className="panel divide-y divide-[var(--line)]">{leaving.length ? leaving.map((s) => line(s, s.leave < d.today ? <Badge tone="danger">Should have left</Badge> : Number(s.owed) > 0 ? <span className="text-[13px]">Owes {naira(s.owed)}</span> : <Badge tone="success">Paid</Badge>)) : <Muted className="block p-4">Nobody is due to leave today.</Muted>}</div></section>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3"><Heading className="mb-0!">All rooms</Heading><Muted>{count((r) => r.stay_id)} with guests, {count((r) => !r.stay_id && r.status === 'clean')} ready, {count((r) => !r.stay_id && r.status === 'dirty')} to clean{count((r) => r.status === 'blocked') > 0 && `, ${count((r) => r.status === 'blocked')} closed`}</Muted></div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">{d.rooms.map((r) => {
        const s = d.stays.find((x) => x.id === r.stay_id)
        return (
          <article key={r.id} className="panel p-4" style={{ borderLeft: `5px solid var(--${s ? 'violet' : { clean: 'success', dirty: 'warning', blocked: 'danger' }[r.status]})` }}>
            <div className="flex justify-between items-baseline"><span className="text-[19px] font-semibold">{r.name}</span><Muted>{r.type}</Muted></div>
            {s ? <button type="button" className="text-left w-full mt-1" onClick={() => onOpen(s.id)}><span className="block text-[14px] font-medium truncate">{s.name}</span><Muted>Until {fmtDate(s.leave).replace(/ \d{4}$/, '')}</Muted></button>
              : <p className="text-[13.5px] mt-1">{r.status === 'clean' ? 'Ready' : r.status === 'dirty' ? `To clean${r.cleaner ? `, ${r.cleaner}` : ''}` : `Closed${r.note ? `, ${r.note}` : ''}`}</p>}
            <div className="flex gap-3 mt-3 text-[13px] text-[var(--violet)]">{r.status !== 'clean' && <button type="button" disabled={busy} onClick={() => set(r, 'clean')}>{r.status === 'blocked' ? 'Open again' : 'Mark clean'}</button>}{r.status === 'clean' && <button type="button" disabled={busy} onClick={() => set(r, 'dirty')}>Needs cleaning</button>}{!s && r.status !== 'blocked' && <button type="button" onClick={() => setBlock(r)}>Close</button>}</div>
          </article>)
      })}</div>
      {block && <Block r={block} onClose={() => setBlock(null)} onDone={() => { setBlock(null); reload() }} />}
    </div>
  )
}
function Block({ r, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [why, setWhy] = useState('')
  return <Modal title={`Close room ${r.name}`} onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('room_status', { p_id: r.id, p_status: 'blocked', p_note: why }))) onDone() }}><Field label="Why?" hint="It will not be sold until you open it again."><Input value={why} maxLength={300} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. AC is being repaired" required /></Field><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Close room" onCancel={onClose} /></form></Modal>
}

function Calendar({ d, from, setFrom, onOpen, onNew }) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(from, i))
  const live = d.stays.filter((s) => ['booked', 'in', 'out'].includes(s.status) && s.leave > from && s.arrive <= days[13])
  // Bookings without a room yet sit in rows under their kind of room, one row each.
  const rows = d.types.flatMap((t) => [...d.rooms.filter((r) => r.type_id === t.id).map((r) => ({ key: r.id, name: r.name, type: t, room: r, stays: live.filter((s) => s.room_id === r.id) })), ...live.filter((s) => s.type_id === t.id && !s.room_id).map((s) => ({ key: s.id, name: 'No room yet', type: t, stays: [s] }))])
  const bar = (s) => { const a = Math.max(0, daysBetween(from, s.arrive)); const b = Math.min(14, daysBetween(from, s.leave)); return { gridColumn: `${a + 2} / ${b + 2}`, gridRow: 1 } }
  return (
    <div>
      <div className="mb-4"><DayPicker day={from} onChange={setFrom} step={7} /></div>
      <div className="panel overflow-x-auto"><div className="min-w-[900px] text-[12.5px]">
        <div className="grid" style={{ gridTemplateColumns: '120px repeat(14, 1fr)' }}><div />{days.map((x) => <div key={x} className={`py-2.5 text-center border-l border-[var(--line)] ${x === d.today ? 'font-semibold text-[var(--violet)]' : 'text-[var(--ink-text-muted)]'}`}>{new Date(`${x}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short' })}<span className="block text-[14px]">{Number(x.slice(8))}</span></div>)}</div>
        {rows.map((r) => (
          <div key={r.key} className="grid items-stretch border-t border-[var(--line)] min-h-11" style={{ gridTemplateColumns: '120px repeat(14, 1fr)' }}>
            <div className="px-3 py-2" style={{ gridColumn: 1, gridRow: 1 }}><span className="font-semibold text-[13.5px]">{r.name}</span><Muted className="block text-[12px]">{r.type.name}</Muted></div>
            {days.map((x, i) => <button key={x} type="button" disabled={!r.room || x < d.today} aria-label={`Book ${r.name} from ${longDay(x)}`} style={{ gridColumn: i + 2, gridRow: 1 }} className="border-l border-[var(--line)] enabled:hover:bg-[var(--surface-2)]" onClick={() => onNew({ type_id: r.type.id, room_id: r.room.id, arrive: x })} />)}
            {r.stays.map((s) => <button key={s.id} type="button" onClick={() => onOpen(s.id)} style={bar(s)} className={`z-10 m-1 px-2 rounded-[var(--radius-sm)] text-left truncate font-medium ${s.status === 'in' ? 'bg-[var(--violet)] text-white' : s.status === 'out' ? 'bg-[var(--surface-3)] text-[var(--ink-text-muted)]' : 'bg-[var(--info-bg)] text-[var(--info)]'}`}>{s.name}</button>)}
          </div>))}
      </div></div>
    </div>
  )
}

function List({ onOpen }) {
  const { staff } = useAuth()
  const [q, setQ] = useState('')
  const { data, error, loading } = useLoad(() => get(supabase.from('stays').select('id, number, name, phone, arrive, leave, status, source, price, room_types(name), rooms(name)').eq('tenant_id', staff.tenant_id).order('arrive', { ascending: false }).limit(500)), [staff.tenant_id])
  const s = q.trim().toLowerCase()
  if (loading) return <Loading />
  return (
    <div><Input className="max-w-[300px] mb-4" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bookings" placeholder="Name, phone or booking number" /><ErrorText>{error}</ErrorText>
      <DataTable rows={(data || []).filter((x) => !s || `${x.number} ${x.name} ${x.phone || ''} ${x.rooms?.name || ''}`.toLowerCase().includes(s))} onRow={onOpen} empty="No bookings." columns={[{ label: 'Guest', get: (x) => <>{x.name}<Muted className="block">Booking {x.number}{x.source !== 'staff' && ', online'}</Muted></> }, { label: 'Room', get: (x) => (x.rooms ? `${x.rooms.name}, ${x.room_types.name}` : x.room_types.name) }, { label: 'Arrives', get: (x) => fmtDate(x.arrive) }, { label: 'Leaves', get: (x) => fmtDate(x.leave) }, { label: 'Status', get: (x) => <Badge tone={STAY[x.status][1]}>{STAY[x.status][0]}</Badge> }, { label: 'Nights', right: true, get: nights }]} /></div>
  )
}

function Stay({ s, d, reload, onClose, onEdit }) {
  const { staff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const [receipt, setReceipt] = useState(null)
  const [act, setAct] = useState(null) // in | move | add
  const [room, setRoom] = useState('')
  const [extra, setExtra] = useState({ name: '', price: '' })
  const [said, setSaid] = useState(null)
  const run = async (fn, m) => { if (await save(fn)) { setAct(null); setSaid(m); await reload(); return true } return false }
  const free = d.rooms.filter((r) => !r.stay_id && r.status === 'clean')
  const bill = async () => { let id; if (await save(async () => { id = await rpc('stay_bill', { p_id: s.id }) })) { await reload(); setReceipt(id) } }
  const start = (k) => { setError(null); setSaid(null); setRoom(k === 'in' ? (free.find((r) => r.id === s.room_id) || free.find((r) => r.type_id === s.type_id))?.id || '' : ''); setAct(k) }
  const pick = <Field label="Room"><Select value={room} onChange={(e) => setRoom(e.target.value)} required><option value="">Choose a ready room…</option>{free.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.type}</option>)}</Select></Field>
  return (
    <Modal title={s.name} onClose={onClose}>
      <div className="flex justify-between gap-3 mb-4 text-[14px]"><div><div className="font-medium">{fmtDate(s.arrive)} to {fmtDate(s.leave)}</div><Muted className="block">{nightText(nights(s))}, {s.guests === 1 ? '1 guest' : `${s.guests} guests`}, {naira(s.price)} a night</Muted><Muted className="block">{s.room ? `Room ${s.room}, ` : ''}{s.type}{s.phone && `, ${s.phone}`}</Muted></div><Badge tone={STAY[s.status][1]}>{STAY[s.status][0]}</Badge></div>
      {s.note && <p className="text-[13.5px] mb-3">“{s.note}”</p>}
      {s.bills.length > 0 && <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] mb-4 text-[13.5px]">{s.bills.map((b) => <li key={b.id}><button type="button" className="w-full flex justify-between py-2.5 text-left" onClick={() => setReceipt(b.id)}><span className="text-[var(--violet)]">Receipt {b.receipt_no}</span><span>{b.status === 'settled' ? 'Paid' : b.status === 'on_account' ? 'On account' : 'Open'}, {naira(b.total)}</span></button></li>)}{Number(s.owed) > 0 && <li className="flex justify-between py-2.5 font-semibold"><span>Left to pay</span><span>{naira(s.owed)}</span></li>}</ul>}
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      {!act && <div className="flex flex-wrap gap-2">
        {s.status === 'booked' && <><Button variant="primary" onClick={() => start('in')}>Check in</Button><Button disabled={busy} onClick={bill}>{s.bills.length ? 'Open the bill' : 'Take a deposit'}</Button></>}
        {s.status === 'in' && <><Button variant="primary" disabled={busy} onClick={() => (Number(s.owed) > 0 ? setReceipt(s.bills.find((b) => !['settled', 'on_account'].includes(b.status))?.id) : window.confirm(`Check out ${s.name}?`) && run(() => rpc('stay_check_out', { p_id: s.id }), 'Checked out. The room now needs cleaning.'))}>{Number(s.owed) > 0 ? `Pay ${naira(s.owed)}` : 'Check out'}</Button><Button onClick={() => start('add')}>Add a charge</Button><Button onClick={() => start('move')}>Change room</Button></>}
        {['booked', 'in'].includes(s.status) && <Button onClick={onEdit}>{s.status === 'in' ? 'Change leaving day' : 'Change'}</Button>}
      </div>}
      {['in', 'move'].includes(act) && <form className="p-4 rounded-[var(--radius)] bg-[var(--surface-2)]" onSubmit={(e) => { e.preventDefault(); run(() => rpc(act === 'in' ? 'stay_check_in' : 'stay_move', { p_id: s.id, p_room_id: room }), act === 'in' ? 'Checked in.' : 'Moved to the new room.') }}>{pick}{!free.length && <Muted className="block mt-2">No room is clean and empty right now.</Muted>}{act === 'move' && <Muted className="block mt-2">The price for each night stays the same.</Muted>}<SaveBar busy={busy} label={act === 'in' ? 'Check in' : 'Move guest'} onCancel={() => setAct(null)} /></form>}
      {act === 'add' && <form className="p-4 rounded-[var(--radius)] bg-[var(--surface-2)]" onSubmit={(e) => { e.preventDefault(); run(() => rpc('stay_add', { p_id: s.id, p_name: extra.name, p_price: Number(extra.price) }), 'Added to the bill.').then((ok) => ok && setExtra({ name: '', price: '' })) }}><div className="grid grid-cols-2 gap-3"><Field label="What for?"><Input value={extra.name} minLength={2} maxLength={100} onChange={(e) => setExtra({ ...extra, name: e.target.value })} placeholder="e.g. Laundry" required /></Field><Field label="Amount"><Input type="number" min="1" step="any" value={extra.price} onChange={(e) => setExtra({ ...extra, price: e.target.value })} required /></Field></div><Muted className="block mt-2">For food and drinks, sell at the till and choose “Put on a room” on the receipt.</Muted><SaveBar busy={busy} label="Add to bill" onCancel={() => setAct(null)} /></form>}
      {s.status === 'booked' && !act && <div className="mt-4"><ShareLink url={appLink(`/room/${s.token}`)} phone={s.phone} text={`Hello ${s.name}, your booking at ${staff.businessName}:`} whatsapp="Send booking on WhatsApp" /><div className="flex gap-5 mt-4 text-[13px]"><button type="button" disabled={busy} className="text-[var(--danger)]" onClick={() => window.confirm('Cancel this booking?') && run(() => rpc('stay_status', { p_id: s.id, p_status: 'cancelled' }))}>Cancel booking</button>{s.arrive <= d.today && <button type="button" disabled={busy} className="text-[var(--violet)]" onClick={() => run(() => rpc('stay_status', { p_id: s.id, p_status: 'no_show' }))}>They did not come</button>}</div></div>}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); reload() }} />}
    </Modal>
  )
}

function StayForm({ stay: s, types, rooms, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const [customer, setCustomer] = useState(s.id ? { id: s.customer_id, name: s.name, phone: s.phone } : null)
  const first = types.find((t) => t.id === s.type_id) || types[0]
  const [f, setF] = useState({ type_id: first?.id || '', room_id: s.room_id || '', arrive: s.arrive || today(), leave: s.leave || addDays(s.arrive || today(), 1), guests: s.guests || 1, price: s.price ?? first?.price ?? '', note: s.note || '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const n = f.arrive && f.leave ? daysBetween(f.arrive, f.leave) : 0
  const staying = s.status === 'in'
  async function submit(e) {
    e.preventDefault()
    if (!customer) { setError('Choose the guest.'); return }
    let id
    if (await save(async () => { id = await rpc('save_stay', { p_tenant_id: staff.tenant_id, p_id: s.id || null, p: { ...f, customer_id: customer.id || '', name: customer.name, phone: customer.phone || '', guests: Number(f.guests), price: Number(f.price) } }) })) onDone(id)
  }
  return (
    <Modal title={staying ? 'Change this stay' : s.id ? 'Change booking' : 'New booking'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <CustomerPicker label="Guest" value={customer} onChange={setCustomer} />
        <div className="grid grid-cols-2 gap-4"><Field label="Arrives"><Input type="date" value={f.arrive} disabled={staying} onChange={(e) => setF({ ...f, arrive: e.target.value, leave: e.target.value >= f.leave ? addDays(e.target.value, 1) : f.leave })} required /></Field><Field label="Leaves"><Input type="date" value={f.leave} min={addDays(f.arrive || today(), 1)} onChange={on('leave')} required /></Field></div>
        <div className="grid grid-cols-2 gap-4"><Field label="Kind of room"><Select value={f.type_id} disabled={staying} onChange={(e) => setF({ ...f, type_id: e.target.value, room_id: '', price: types.find((t) => t.id === e.target.value)?.price ?? '' })} required>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
          <Field label="Room"><Select value={f.room_id} disabled={staying} onChange={on('room_id')}><option value="">Choose at check in</option>{rooms.filter((r) => r.type_id === f.type_id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field></div>
        <div className="grid grid-cols-2 gap-4"><Field label="Price a night"><Input type="number" min="0" step="any" value={f.price} disabled={!!s.order_id} onChange={on('price')} required /></Field><Field label="Guests"><Input type="number" min="1" max="40" value={f.guests} onChange={on('guests')} required /></Field></div>
        <Field label="Note"><Input value={f.note} maxLength={500} onChange={on('note')} placeholder="Optional" /></Field>
        {n > 0 && <p className="text-[14px]">{nightText(n)}, {naira(n * Number(f.price || 0))} before VAT</p>}
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save booking" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

function Setup({ d, reload }) {
  const [type, setType] = useState(null)
  const [room, setRoom] = useState(null)
  return (
    <div>
      <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Kinds of room</Heading><Button size="sm" onClick={() => setType({})}>Add kind of room</Button></div>
      <div className="mb-9"><DataTable rows={d.types} onRow={setType} empty="Add your first kind of room, such as Standard." columns={[{ label: 'Name', get: (t) => t.name }, { label: 'Sleeps', get: (t) => t.sleeps }, { label: 'Rooms', get: (t) => d.rooms.filter((r) => r.type_id === t.id).length }, { label: 'Free tonight', get: (t) => t.free }, { label: 'Price a night', right: true, get: (t) => naira(t.price) }]} /></div>
      {d.types.length > 0 && <><div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Rooms</Heading><Button size="sm" onClick={() => setRoom({})}>Add room</Button></div>
        <DataTable rows={d.rooms} onRow={setRoom} empty="Add each room by its number or name." columns={[{ label: 'Room', get: (r) => r.name }, { label: 'Kind', get: (r) => r.type }, { label: 'Cleaned by', get: (r) => r.cleaner || 'Not chosen' }]} /></>}
      {type && <TypeForm t={type} onClose={() => setType(null)} onDone={() => { setType(null); reload() }} />}
      {room && <RoomForm r={room} types={d.types} onClose={() => setRoom(null)} onDone={() => { setRoom(null); reload() }} />}
    </div>
  )
}
function TypeForm({ t, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, setError, save } = useSave()
  const [f, setF] = useState({ name: t.name || '', price: t.price ?? '', sleeps: t.sleeps || 2, description: t.description || '', image_url: t.image_url || null })
  const [file, setFile] = useState(null)
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    if (await save(async () => {
      const row = { ...f, name: f.name.trim(), price: Number(f.price), sleeps: Number(f.sleeps), description: f.description.trim() || null, image_url: file ? await uploadItemPicture(staff.tenant_id, file) : f.image_url }
      if (t.id) await updateRow('room_types', t.id, row); else await get(supabase.from('room_types').insert({ ...row, tenant_id: staff.tenant_id, branch_id: activeBranchId }))
    })) onDone()
  }
  return (
    <Modal title={t.id ? t.name : 'Add kind of room'} onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <Field label="Name"><Input value={f.name} minLength={2} maxLength={60} onChange={on('name')} placeholder="e.g. Standard, Deluxe" required /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Price a night"><Input type="number" min="0" step="any" value={f.price} onChange={on('price')} required /></Field><Field label="How many people?"><Input type="number" min="1" max="20" value={f.sleeps} onChange={on('sleeps')} required /></Field></div>
      <Field label="About the room"><Textarea rows={2} maxLength={500} value={f.description} onChange={on('description')} placeholder="e.g. Queen bed, AC, hot water, breakfast for two" /></Field>
      <Field label="Picture" hint="Shown to guests who book online. Up to 1 MB; bigger photos are made smaller."><input type="file" accept="image/jpeg,image/png,image/webp" className="text-[13.5px]" onChange={async (e) => { const x = e.target.files?.[0]; if (x) try { setFile(await shrinkPicture(x)) } catch (er) { setError(er.message) } }} /></Field>
      {f.image_url && !file && <img src={f.image_url} alt="" className="w-40 rounded-[var(--radius)]" />}
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div></form></Modal>
  )
}
function RoomForm({ r, types, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: r.name || '', type_id: r.type_id || types[0].id, cleaner_id: r.cleaner_id || '' })
  const { data: people } = useLoad(() => get(supabase.from('staff').select('id, name').eq('tenant_id', staff.tenant_id).eq('active', true).order('name')), [staff.tenant_id])
  async function submit(e) {
    e.preventDefault()
    if (await save(async () => {
      const row = { type_id: f.type_id, cleaner_id: f.cleaner_id || null }
      if (r.id) await updateRow('rooms', r.id, { ...row, name: f.name.trim() })
      else await get(supabase.from('rooms').insert(f.name.split(',').map((n) => n.trim()).filter(Boolean).map((name) => ({ ...row, name, tenant_id: staff.tenant_id }))))
    })) onDone()
  }
  const remove = async () => { if (window.confirm(`Take room ${r.name} off your list?`) && await save(() => updateRow('rooms', r.id, { archived_at: new Date().toISOString() }))) onDone() }
  return (
    <Modal title={r.id ? `Room ${r.name}` : 'Add rooms'} onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <Field label={r.id ? 'Number or name' : 'Numbers or names'} hint={r.id ? undefined : 'Put a comma between rooms to add many at once.'}><Input value={f.name} maxLength={r.id ? 30 : 400} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={r.id ? undefined : '101, 102, 103'} required /></Field>
      <Field label="Kind of room"><Select value={f.type_id} onChange={(e) => setF({ ...f, type_id: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
      <Field label="Who cleans it?" hint="They see it in My work when a guest leaves."><Select value={f.cleaner_id} onChange={(e) => setF({ ...f, cleaner_id: e.target.value })}><option value="">Nobody chosen</option>{(people || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label={r.id ? 'Save' : 'Add rooms'} onCancel={onClose} /></div>
      {r.id && <button type="button" className="text-left text-[13px] text-[var(--danger)]" disabled={busy} onClick={remove}>Take off the list</button>}</form></Modal>
  )
}

function Online() {
  const { staff } = useAuth()
  const { data, error, loading } = useLoad(() => get(supabase.from('tenants').select('slug, settings').eq('id', staff.tenant_id).single()), [staff.tenant_id])
  if (loading) return <Loading />
  return data ? <OnlineForm t={data} /> : <ErrorText>{error}</ErrorText>
}
function OnlineForm({ t }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({ on: false, check_in: '14:00', check_out: '12:00', message: '', ...t.settings?.hotel })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  return (
    <div className="max-w-[640px]"><PageIntro>Guests choose their days, see the rooms still free and book. They pay when they arrive.</PageIntro>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => patchSettings(staff.tenant_id, { hotel: f }))) setSaved(true) }}>
        <ToggleRow title="Take bookings online" checked={f.on} onChange={(v) => set('on', v)} />
        <div className="grid grid-cols-2 gap-4"><Field label="Check in from"><Input type="time" value={f.check_in} onChange={(e) => set('check_in', e.target.value)} required /></Field><Field label="Check out by"><Input type="time" value={f.check_out} onChange={(e) => set('check_out', e.target.value)} required /></Field></div>
        <Field label="Message at the top"><Input value={f.message} maxLength={200} onChange={(e) => set('message', e.target.value)} placeholder="Optional, e.g. Free breakfast and airport pickup." /></Field>
        <div><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText><SaveBar busy={busy} label="Save changes" /></div></form>
      {f.on && <ShareBox link={appLink(`/stay/${t.slug}`)} title="Your booking link" text={`Book a room at ${staff.businessName}:`} />}</div>
  )
}
