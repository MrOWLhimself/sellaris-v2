import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, patchSettings, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { appLink } from '@/lib/tools'
import { clock12, dayIn, fmtDate, longDay, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Label, Loading, Modal, Muted, PageIntro, SaveBar, Stage, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { DayPicker, WeekDays } from '@/components/DayPicker'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { ShareBox } from '@/components/ShareBox'
import { ShareLink } from '@/components/ShareLink'

export const VISIT = { booked: ['Booked', 'info'], arrived: ['Here', 'warning'], done: ['Done', 'success'], cancelled: ['Cancelled', 'neutral'], no_show: ['Did not come', 'danger'] }
const names = (v) => v.services.map((s) => s.name).join(', ')
const priceOf = (v) => v.services.reduce((s, x) => s + Number(x.price), 0)
const mins = (at) => { const [h, m] = new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return h * 60 + m }

export default function Appointments() {
  const { staff } = useAuth()
  const [tab, setTab] = useState('day')
  const tabs = [['day', 'Bookings'], ['earned', 'Commission'], ...(can(staff, 'staff') ? [['people', 'People']] : []), ...(can(staff, 'settings') ? [['online', 'Online booking']] : [])]
  return (
    <div>
      <Stage title="Appointments" tabs={<div className="flex flex-wrap gap-2">{tabs.map(([k, l]) => <Button key={k} aria-pressed={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => setTab(k)}>{l}</Button>)}</div>} />
      {tab === 'day' ? <Day onPeople={() => setTab('people')} /> : tab === 'earned' ? <Earned /> : tab === 'people' ? <People /> : <Online />}
    </div>
  )
}

const PX = 1.15 // pixels for each minute
function Day({ onPeople }) {
  const { staff } = useAuth()
  const [day, setDay] = useState(today())
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(() => rpc('visit_day', { p_tenant_id: staff.tenant_id, p_from: day, p_to: day }), [staff.tenant_id, day])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const visits = data.visits.filter((v) => !['cancelled', 'no_show'].includes(v.status)); const dropped = data.visits.filter((v) => ['cancelled', 'no_show'].includes(v.status))
  const cols = [...data.people, ...(visits.some((v) => !data.people.some((p) => p.id === v.staff_id)) ? [{ id: null, name: 'Not given to anyone' }] : [])]
  const first = Math.floor(Math.min(540, ...visits.map((v) => mins(v.starts_at)), ...data.people.filter((p) => p.from).map((p) => mins(p.from))) / 60) * 60
  const last = Math.min(1440, Math.ceil(Math.max(1080, ...visits.map((v) => mins(v.starts_at) + (new Date(v.ends_at) - new Date(v.starts_at)) / 60000), ...data.people.filter((p) => p.to).map((p) => mins(p.to))) / 60) * 60)
  const hours = Array.from({ length: (last - first) / 60 }, (_, i) => first + i * 60)
  const colour = (v) => (v.status === 'done' ? 'bg-[var(--success-bg)] border-[var(--success)]' : v.status === 'arrived' ? 'bg-[var(--warning-bg)] border-[var(--warning)]' : 'bg-[var(--surface-3)] border-[var(--brand)]')
  const now = data.visits.find((v) => v.id === open)
  if (!data.services.length || !data.people.length) return (
    <div className="panel p-6 max-w-[620px]"><h2 className="font-display text-[17px] font-semibold mb-3">Two things to set up first</h2>
      <ol className="list-decimal pl-5 grid gap-2 text-[14px]"><li className={data.services.length ? 'line-through text-[var(--ink-text-muted)]' : ''}>Add your services in Inventory. Open an item, turn on “This is a service” and say how long it takes.</li><li className={data.people.length ? 'line-through text-[var(--ink-text-muted)]' : ''}>Choose who takes bookings, and their commission. {can(staff, 'staff') && <button type="button" className="text-[var(--brand)]" onClick={onPeople}>Choose people</button>}</li></ol></div>)
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-3 mb-5"><DayPicker day={day} onChange={setDay} /><Button variant="primary" onClick={() => setEditing({ day })}>New booking</Button></div>
      <h2 className="font-display text-[19px] font-semibold mb-3">{longDay(day)} <Muted className="font-normal">{visits.length === 1 ? '1 booking' : `${visits.length} bookings`}</Muted></h2>
      <div className="hidden md:block panel overflow-x-auto"><div className="grid min-w-fit" style={{ gridTemplateColumns: `60px repeat(${cols.length}, minmax(170px, 1fr))` }}>
        <div />{cols.map((c) => <div key={c.id || 'none'} className="px-3 py-3 text-[14.5px] font-semibold border-l border-[var(--line)]">{c.name}{c.id && !c.from && <Muted className="block font-normal">Not working</Muted>}</div>)}
        <div className="relative border-t border-[var(--line)]" style={{ height: (last - first) * PX }}>{hours.map((h) => <span key={h} className="absolute right-2 text-[13px] text-[var(--ink-text-muted)] tabular-nums" style={{ top: (h - first) * PX + 3 }}>{h / 60 % 12 || 12} {h < 720 ? 'am' : 'pm'}</span>)}</div>
        {cols.map((c) => (
          <div key={c.id || 'none'} className="relative border-l border-t border-[var(--line)]" style={{ height: (last - first) * PX }}>
            {hours.map((h) => c.id ? <button key={h} type="button" aria-label={`Book ${c.name} at ${h / 60 % 12 || 12} ${h < 720 ? 'am' : 'pm'}`} className="absolute inset-x-0 border-b border-[var(--line)] hover:bg-[var(--surface-2)]" style={{ top: (h - first) * PX, height: 60 * PX }} onClick={() => setEditing({ day, staff_id: c.id, time: `${String(h / 60).padStart(2, '0')}:00` })} /> : <span key={h} className="absolute inset-x-0 border-b border-[var(--line)]" style={{ top: (h - first) * PX, height: 60 * PX }} />)}
            {visits.filter((v) => (c.id ? v.staff_id === c.id : !data.people.some((p) => p.id === v.staff_id))).map((v) => (
              <button key={v.id} type="button" onClick={() => setOpen(v.id)} className={`absolute left-1 right-1 flex flex-col justify-start rounded-[var(--radius-sm)] border-l-4 px-2 py-1 text-left overflow-hidden text-[13.5px] leading-tight ${colour(v)}`} style={{ top: (mins(v.starts_at) - first) * PX + 1, height: Math.max((new Date(v.ends_at) - new Date(v.starts_at)) / 60000 * PX - 2, 26) }}><span><span className="font-semibold">{v.name}</span> {clock12(v.starts_at)}</span><span className="block text-[var(--ink-text-muted)]">{names(v)}</span></button>))}
          </div>))}
      </div></div>
      <div className="md:hidden grid gap-2.5">{!visits.length && <Muted>No bookings this day.</Muted>}{visits.map((v) => (
        <button key={v.id} type="button" onClick={() => setOpen(v.id)} className="panel p-4 text-left flex justify-between gap-3"><span><span className="block text-[14.5px] font-semibold">{clock12(v.starts_at)}, {v.name}</span><Muted>{names(v)}{v.staff && ` with ${v.staff}`}</Muted></span><Badge tone={VISIT[v.status][1]}>{VISIT[v.status][0]}</Badge></button>))}</div>
      {dropped.length > 0 && <div className="mt-6"><Muted className="block mb-1">Cancelled or did not come</Muted>{dropped.map((v) => <button key={v.id} type="button" className="block text-[14.5px] text-[var(--brand)] py-1" onClick={() => setOpen(v.id)}>{clock12(v.starts_at)}, {v.name}</button>)}</div>}
      {editing && <VisitForm visit={editing} services={data.services} people={data.people} onClose={() => setEditing(null)} onDone={(d) => { setEditing(null); if (d !== day) setDay(d); else reload() }} />}
      {now && !editing && <Visit v={now} reload={reload} onClose={() => setOpen(null)} onEdit={() => setEditing(now)} />}
    </div>
  )
}

function Visit({ v, reload, onClose, onEdit }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [receipt, setReceipt] = useState(null)
  const [taking, setTaking] = useState(false)
  const paid = Number(v.deposit_paid) || 0; const owe = Math.max(0, Number(v.deposit) - paid)
  const keepIt = async () => { let id; if (window.confirm(`Keep the ${naira(paid)} deposit? It counts as a sale. Otherwise it stays in their wallet to spend or be given back.`) && await save(async () => { id = await rpc('visit_keep', { p_id: v.id }) })) { await reload(); setReceipt(id) } }
  const go = async (s) => { if (await save(() => rpc('visit_status', { p_id: v.id, p_status: s }))) reload() }
  const bill = async () => { let id; if (await save(async () => { id = await rpc('visit_bill', { p_id: v.id }) })) { await reload(); setReceipt(id) } }
  return (
    <Modal title={v.name} onClose={onClose}>
      <div className="flex justify-between gap-3 mb-4 text-[14px]"><div><div className="font-medium">{longDay(dayIn(v.starts_at))}, {clock12(v.starts_at)} to {clock12(v.ends_at)}</div><Muted>{v.staff ? `With ${v.staff}` : 'Not given to anyone'}{v.phone && `, ${v.phone}`}{v.source === 'online' && ', booked online'}</Muted></div><Badge tone={VISIT[v.status][1]}>{VISIT[v.status][0]}</Badge></div>
      <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[14.5px] mb-3">{v.services.map((s, i) => <li key={i} className="py-2 flex justify-between"><span>{s.name} <Muted>{s.minutes} min</Muted></span><span>{naira(s.price)}</span></li>)}</ul>
      {v.note && <p className="text-[14.5px] mb-3">“{v.note}”</p>}
      {(Number(v.deposit) > 0 || paid > 0) && <p className="text-[14.5px] mb-3">{owe > 0 ? <>Deposit of {naira(v.deposit)}{paid > 0 && `, ${naira(paid)} paid`}. {v.hold_until ? `Not kept if unpaid by ${clock12(v.hold_until)}.` : 'Not paid yet.'}</> : <>Deposit of {naira(paid)} paid. {v.order_id ? '' : 'It comes off the bill.'}</>}</p>}
      <ErrorText>{error}</ErrorText>
      {taking && <DepositForm owe={owe || Math.max(0, priceOf(v) - paid)} busy={busy} onCancel={() => setTaking(false)} onSave={async (amount, method) => { if (await save((key) => rpc('visit_deposit', { p_id: v.id, p_amount: amount, p_method: method, p_key: String(key) }))) { setTaking(false); reload() } }} />}
      <div className="flex flex-wrap gap-2 mb-4">
        {v.order_id ? <Button variant="primary" onClick={() => setReceipt(v.order_id)}>{v.order_status === 'settled' ? 'See the receipt' : 'Open the bill'}</Button> : <>
          {v.status === 'booked' && <Button disabled={busy} onClick={() => go('arrived')}>They are here</Button>}
          {!['cancelled', 'no_show'].includes(v.status) && <Button variant="primary" disabled={busy} onClick={bill}>Take payment, {naira(Math.max(0, priceOf(v) - paid))}</Button>}
          {['booked', 'arrived'].includes(v.status) && !taking && <Button onClick={() => setTaking(true)}>Take a deposit</Button>}
          {['cancelled', 'no_show'].includes(v.status) && paid > 0 && can(staff, 'finance') && <Button variant="primary" disabled={busy} onClick={keepIt}>Keep the deposit, {naira(paid)}</Button>}
          {['cancelled', 'no_show'].includes(v.status) && <Button disabled={busy} onClick={() => go('booked')}>Put it back</Button>}
          {['booked', 'arrived'].includes(v.status) && <Button onClick={onEdit}>Change</Button>}</>}
      </div>
      {v.status === 'booked' && <><ShareLink url={appLink(`/visit/${v.token}`)} phone={v.phone} text={`Hello ${v.name}, your booking at ${staff.businessName}:`} whatsapp="Send booking on WhatsApp" />
        <div className="flex gap-5 mt-4 text-[14px]"><button type="button" className="text-[var(--danger)]" disabled={busy} onClick={() => go('cancelled')}>Cancel booking</button><button type="button" className="text-[var(--brand)]" disabled={busy} onClick={() => go('no_show')}>They did not come</button></div></>}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); reload() }} />}
    </Modal>
  )
}

function DepositForm({ owe, busy, onSave, onCancel }) {
  const [amount, setAmount] = useState(owe ? String(owe) : '')
  const [method, setMethod] = useState('transfer')
  return <form className="p-4 mb-4 rounded-[var(--radius)] bg-[var(--surface-2)]" onSubmit={(e) => { e.preventDefault(); onSave(Number(amount), method) }}><div className="grid grid-cols-2 gap-3"><Field label="Deposit received"><Input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus /></Field><Field label="Paid by"><Select value={method} onChange={(e) => setMethod(e.target.value)}><option value="transfer">Transfer</option><option value="cash">Cash</option><option value="pos">POS</option></Select></Field></div><SaveBar busy={busy} label="Record deposit" onCancel={onCancel} /></form>
}

function VisitForm({ visit: v, services, people, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, setError, save } = useSave()
  const [customer, setCustomer] = useState(v.id ? { id: v.customer_id, name: v.name, phone: v.phone } : null)
  const [items, setItems] = useState(v.services?.map((s) => s.item_id) || [])
  const [who, setWho] = useState(v.staff_id || (people.length === 1 ? people[0].id : ''))
  const [day, setDay] = useState(v.id ? dayIn(v.starts_at) : v.day)
  const [time, setTime] = useState(v.id ? new Date(v.starts_at).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }) : v.time || '')
  const [note, setNote] = useState(v.note || '')
  const { data: times } = useLoad(() => (items.length && who ? rpc('visit_times', { p_tenant_id: staff.tenant_id, p_items: items, p_staff_id: who, p_day: day }) : null), [items.join(), who, day])
  const picked = services.filter((s) => items.includes(s.id))
  async function submit(e) {
    e.preventDefault()
    if (!customer) { setError('Choose the customer.'); return }
    if (!items.length) { setError('Choose at least one service.'); return }
    if (await save(() => rpc('save_visit', { p_tenant_id: staff.tenant_id, p_id: v.id || null, p: { branch_id: v.branch_id || activeBranchId, customer_id: customer.id || '', name: customer.name, phone: customer.phone || '', staff_id: who, items, starts_at: `${day}T${time}:00+01:00`, note } }))) onDone(day)
  }
  return (
    <Modal title={v.id ? 'Change booking' : 'New booking'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <CustomerPicker value={customer} onChange={setCustomer} />
        <fieldset><legend className="text-[14px] font-medium mb-1.5">Services</legend><div className="grid gap-1 max-h-[220px] overflow-y-auto">{services.map((s) => (
          <label key={s.id} className="flex items-center gap-3 py-1.5 text-[14px]"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={items.includes(s.id)} onChange={(e) => setItems(e.target.checked ? [...items, s.id] : items.filter((x) => x !== s.id))} /><span className="flex-1">{s.name} <Muted>{s.minutes} min</Muted></span>{naira(s.price)}</label>))}</div></fieldset>
        <div className="grid grid-cols-2 gap-4"><Field label="With"><Select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Decide later</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field><Field label="Day"><Input type="date" value={day} onChange={(e) => setDay(e.target.value)} required /></Field></div>
        <div><Field label="Time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></Field>
          {times?.length > 0 && <div className="flex gap-1.5 flex-wrap mt-2.5"><Label className="w-full mb-0">Free times</Label>{times.map((t) => { const hm = new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }); return <button key={t} type="button" aria-pressed={hm === time} onClick={() => setTime(hm)} className={`h-9 px-2.5 rounded-[var(--radius-sm)] text-[14px] ${hm === time ? 'bg-[var(--fill)] text-[var(--on-fill)]' : 'bg-[var(--surface-2)]'}`}>{clock12(t)}</button> })}</div>}
          {times?.length === 0 && <Muted className="block mt-2">No free time that day. You can still type a time outside their hours.</Muted>}</div>
        <Field label="Note"><Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></Field>
        {picked.length > 0 && <p className="text-[14.5px]">{picked.reduce((s, x) => s + x.minutes, 0)} minutes, {naira(picked.reduce((s, x) => s + Number(x.price), 0))}</p>}
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save booking" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

export function Earned({ mine }) {
  const { staff } = useAuth()
  const [from, setFrom] = useState(`${today().slice(0, 8)}01`)
  const [to, setTo] = useState(today())
  const { data, error, loading } = useLoad(async () => { const r = await rpc('commission_report', { p_tenant_id: staff.tenant_id, p_from: from, p_to: to }); return mine ? { people: r.people.filter((p) => p.id === staff.id), rows: r.rows.filter((x) => x.staff_id === staff.id) } : r }, [staff.tenant_id, from, to])
  return (
    <div>
      <PageIntro>Commission counts work that has been paid for, after discounts and before VAT. It is added to payslips when you work out payroll.</PageIntro>
      <div className="flex gap-3 mb-5"><Field label="From"><Input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field><Field label="To"><Input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field></div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <><DataTable rows={data?.people || []} empty="Nothing earned in this period." columns={[{ label: 'Name', get: (p) => p.name }, { label: 'Jobs', right: true, get: (p) => p.jobs }, { label: 'Paid work', right: true, get: (p) => naira(p.sales) }, { label: 'Commission', right: true, get: (p) => <b>{naira(p.amount)}</b> }]} />
        {data?.rows.length > 0 && <div className="mt-7"><DataTable rows={data.rows.map((r, i) => ({ ...r, id: i }))} columns={[{ label: 'Day', get: (r) => fmtDate(r.day) }, { label: 'Name', get: (r) => data.people.find((p) => p.id === r.staff_id)?.name }, { label: 'Work', get: (r) => r.work }, { label: 'Receipt', get: (r) => r.receipt_no }, { label: 'Rate', right: true, get: (r) => `${Number(r.pct)}%` }, { label: 'Commission', right: true, get: (r) => naira(r.amount) }]} /></div>}</>}
    </div>
  )
}

function People() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(() => get(supabase.from('staff').select('id, name, takes_bookings, commission_pct, work_times').eq('tenant_id', staff.tenant_id).eq('active', true).order('name')), [staff.tenant_id])
  const [editing, setEditing] = useState(null)
  if (loading) return <Loading />
  return (
    <div>
      <PageIntro>Choose who takes bookings and the share of each job they earn. Their hours come from Staff, or from your opening hours when none are set.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={data || []} onRow={setEditing} columns={[{ label: 'Name', get: (p) => p.name }, { label: 'Takes bookings', get: (p) => (p.takes_bookings ? <Badge tone="success">Yes</Badge> : <Muted>No</Muted>) }, { label: 'Hours', get: (p) => (p.work_times ? `${p.work_times.start} to ${p.work_times.end}` : 'Opening hours') }, { label: 'Commission', right: true, get: (p) => `${Number(p.commission_pct)}%` }]} />
      {editing && <PersonForm p={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}
function PersonForm({ p, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [takes, setTakes] = useState(p.takes_bookings)
  const [pct, setPct] = useState(String(Number(p.commission_pct)))
  return (
    <Modal title={p.name} onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('set_commission', { p_staff_id: p.id, p_takes: takes, p_pct: Number(pct) }))) onDone() }}>
      <ToggleRow title="Takes bookings" checked={takes} onChange={setTakes} />
      <Field label="Commission, percent" className="mt-4" hint="A service with its own commission uses that instead. A change counts for new work only."><Input type="number" min="0" max="100" step="any" value={pct} onChange={(e) => setPct(e.target.value)} required /></Field>
      <div className="mt-4"><ErrorText>{error}</ErrorText></div><SaveBar busy={busy} onCancel={onClose} /></form></Modal>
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
  const { busy, error, setError, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({ on: false, open: '09:00', close: '18:00', days: [1, 2, 3, 4, 5, 6], message: '', deposit_type: '', deposit_value: '', ...t.settings?.booking })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  return (
    <div className="max-w-[640px]">
      <PageIntro>Customers choose a service, a person and a free time. The booking goes straight into your day, and staff are told.</PageIntro>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (!f.days.length) { setError('Choose at least one day.'); return } if (await save(() => patchSettings(staff.tenant_id, { booking: { ...f, deposit_value: f.deposit_type ? Number(f.deposit_value) || 0 : 0 } }))) setSaved(true) }}>
        <ToggleRow title="Take bookings online" checked={f.on} onChange={(v) => set('on', v)} />
        <div><Label>Days you open</Label><WeekDays value={f.days} onChange={(v) => set('days', v)} /></div>
        <div className="grid grid-cols-2 gap-4"><Field label="Opens"><Input type="time" value={f.open} onChange={(e) => set('open', e.target.value)} required /></Field><Field label="Closes"><Input type="time" value={f.close} onChange={(e) => set('close', e.target.value)} required /></Field></div>
        <div className="grid grid-cols-2 gap-4"><Field label="Deposit when they book"><Select value={f.deposit_type || ''} onChange={(e) => setF({ ...f, deposit_type: e.target.value, deposit_value: e.target.value === 'percent' ? 30 : e.target.value ? 5000 : '' })}><option value="">No deposit</option><option value="percent">Part of the price</option><option value="flat">The same amount every time</option></Select></Field>{f.deposit_type && <Field label={f.deposit_type === 'percent' ? 'Percent' : 'Naira'}><Input type="number" min="1" max={f.deposit_type === 'percent' ? 100 : undefined} step="any" value={f.deposit_value} onChange={(e) => set('deposit_value', e.target.value)} required /></Field>}</div>
        {f.deposit_type && <Muted>With online payments on, the time is kept for one hour while they pay. Without it, they see your bank details and you record the deposit when it lands.</Muted>}
        <Field label="Message at the top"><Input value={f.message} maxLength={200} onChange={(e) => set('message', e.target.value)} placeholder="Optional, e.g. Please come with your hair washed." /></Field>
        <div><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText><SaveBar busy={busy} label="Save changes" /></div>
      </form>
      {f.on && <ShareBox link={appLink(`/book/${t.slug}`)} title="Your booking link" text={`Book with ${staff.businessName}:`} />}
    </div>
  )
}
