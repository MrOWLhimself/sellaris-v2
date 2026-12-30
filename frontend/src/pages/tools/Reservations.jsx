import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, patchSettings, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { appLink } from '@/lib/tools'
import { clock12, dayIn, longDay, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { ErrorText, Field, GoodText, Label, Loading, Modal, Muted, PageIntro, Panel, SaveBar, Stage, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { DayPicker, WeekDays } from '@/components/DayPicker'
import { ShareBox } from '@/components/ShareBox'
import { ShareLink } from '@/components/ShareLink'

const STATE = { booked: ['Expected', 'info'], seated: ['Seated', 'success'], done: ['Left', 'neutral'], cancelled: ['Cancelled', 'neutral'], no_show: ['Did not come', 'danger'] }
const hm = (at) => new Date(at).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' })
const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`

export default function Reservations() {
  const { staff } = useAuth()
  const [tab, setTab] = useState('day')
  return (
    <div>
      <Stage title="Reservations" tabs={can(staff, 'settings') && <div className="flex flex-wrap gap-2">{[['day', 'The day'], ['online', 'Online reservations']].map(([k, l]) => <Button key={k} aria-pressed={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => setTab(k)}>{l}</Button>)}</div>} />
      {tab === 'day' ? <Day /> : <Online />}
    </div>)
}

function Day() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const [day, setDay] = useState(today())
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(() => (activeBranchId ? rpc('reservation_day', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_day: day }) : null), [staff.tenant_id, activeBranchId, day])
  if (loading && !data) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  if (!data.tables.length) return <Panel className="p-6 max-w-[620px] text-[15px]"><p className="mb-3">Add your tables first, with how many people each one seats.</p>{can(staff, 'settings') && <Link className="font-semibold text-[var(--brand)]" to="/settings/tables">Add tables</Link>}</Panel>
  const live = data.rows.filter((r) => ['booked', 'seated', 'done'].includes(r.status)); const gone = data.rows.filter((r) => ['cancelled', 'no_show'].includes(r.status))
  const now = data.rows.find((r) => r.id === open)
  // Group by start time, the way a host reads the book.
  const times = [...new Set(live.map((r) => r.starts_at))]
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-3 mb-5"><DayPicker day={day} onChange={setDay} /><Button variant="primary" onClick={() => setEditing({ day })}>New reservation</Button></div>
      <h2 className="font-display text-[21px] font-semibold mb-3">{longDay(day)} <Muted className="font-normal">{live.length ? `${live.length} ${live.length === 1 ? 'table' : 'tables'}, ${people(live.reduce((s, r) => s + r.people, 0))}` : ''}</Muted></h2>
      <ErrorText>{error}</ErrorText>
      {!times.length ? <Panel className="px-6 py-8 text-[15px]">No reservations for this day.</Panel> : <Panel className="divide-y divide-[var(--line)]">{times.map((t) => <div key={t} className="grid grid-cols-[78px_1fr] sm:grid-cols-[104px_1fr]"><div className="px-4 sm:px-5 py-4 font-display text-[17px] font-semibold tabular-nums">{clock12(t)}</div><ul className="divide-y divide-[var(--line)] border-l border-[var(--line)]">{live.filter((r) => r.starts_at === t).map((r) => (
        <li key={r.id}><button type="button" onClick={() => setOpen(r.id)} className={`w-full text-left px-4 sm:px-5 py-3.5 flex flex-wrap items-center gap-x-5 gap-y-1 hover:bg-[var(--surface-2)] ${r.status === 'done' ? 'opacity-60' : ''}`}><span className="flex-1 min-w-[150px]"><span className="block text-[16px] font-semibold">{r.name}</span><Muted>{people(r.people)}{r.note && `. ${r.note}`}</Muted></span><span className="text-[15px]">{r.table || <span className="text-[var(--danger)]">No table yet</span>}</span><Badge tone={STATE[r.status][1]}>{STATE[r.status][0]}</Badge></button></li>))}</ul></div>)}</Panel>}
      {gone.length > 0 && <div className="mt-6"><Muted className="block mb-1">Cancelled or did not come</Muted>{gone.map((r) => <button key={r.id} type="button" className="block text-[14.5px] text-[var(--brand)] py-1" onClick={() => setOpen(r.id)}>{clock12(r.starts_at)}, {r.name}</button>)}</div>}
      {editing && <ReservationForm r={editing} data={data} onClose={() => setEditing(null)} onDone={(d) => { setEditing(null); setOpen(null); if (d !== day) setDay(d); else reload() }} />}
      {now && !editing && <One r={now} reload={reload} onClose={() => setOpen(null)} onEdit={() => setEditing(now)} />}
    </div>)
}

function One({ r, reload, onClose, onEdit }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const go = async (s) => { if (await save(() => rpc('reservation_status', { p_id: r.id, p_status: s }))) reload() }
  const [label, tone] = STATE[r.status]
  return (
    <Modal title={r.name} onClose={onClose}>
      <div className="flex justify-between gap-3 mb-4 text-[15px]"><div><div className="font-semibold">{longDay(dayIn(r.starts_at))}, {clock12(r.starts_at)} to {clock12(r.ends_at)}</div><Muted>{people(r.people)}, {r.table || 'no table yet'}{r.phone && `, ${r.phone}`}{r.source === 'online' && ', reserved online'}</Muted></div><Badge tone={tone}>{label}</Badge></div>
      {r.note && <p className="text-[15px] mb-4">“{r.note}”</p>}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2 mb-4">{r.status === 'booked' && <Button variant="primary" disabled={busy} onClick={() => go('seated')}>They are seated</Button>}{r.status === 'seated' && <Button variant="primary" disabled={busy} onClick={() => go('done')}>They have left</Button>}{['cancelled', 'no_show', 'done'].includes(r.status) && <Button disabled={busy} onClick={() => go('booked')}>Put it back</Button>}{['booked', 'seated'].includes(r.status) && <Button onClick={onEdit}>Change</Button>}</div>
      {r.status === 'booked' && <><ShareLink url={appLink(`/reservation/${r.token}`)} phone={r.phone} text={`Hello ${r.name}, your table at ${staff.businessName}:`} whatsapp="Send it on WhatsApp" />
        <div className="flex gap-5 mt-4 text-[14.5px]"><button type="button" className="text-[var(--danger)]" disabled={busy} onClick={() => go('cancelled')}>Cancel reservation</button><button type="button" className="text-[var(--brand)]" disabled={busy} onClick={() => go('no_show')}>They did not come</button></div></>}
    </Modal>)
}

function ReservationForm({ r, data, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: r.name || '', phone: r.phone || '', people: r.people || 2, day: r.id ? dayIn(r.starts_at) : r.day, time: r.id ? hm(r.starts_at) : '19:00', minutes: r.id ? Math.round((new Date(r.ends_at) - new Date(r.starts_at)) / 60000) : Number(data.rules.minutes), table_id: r.table_id || '', note: r.note || '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('save_reservation', { p_tenant_id: staff.tenant_id, p_id: r.id || null, p: { branch_id: r.branch_id || activeBranchId, table_id: f.table_id, name: f.name, phone: f.phone, people: Number(f.people), starts_at: `${f.day}T${f.time}:00+01:00`, minutes: Number(f.minutes), note: f.note } }))) onDone(f.day)
  }
  return (
    <Modal title={r.id ? 'Change reservation' : 'New reservation'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-4"><Field label="Name"><Input value={f.name} onChange={on('name')} minLength={2} maxLength={80} required /></Field><Field label="Phone"><Input type="tel" value={f.phone} onChange={on('phone')} placeholder="Optional" /></Field>
          <Field label="Day"><Input type="date" value={f.day} onChange={on('day')} required /></Field><Field label="Time"><Input type="time" value={f.time} onChange={on('time')} required /></Field>
          <Field label="People"><Input type="number" min="1" max="200" value={f.people} onChange={on('people')} required /></Field><Field label="How long, in minutes"><Input type="number" min="15" max="720" step="15" value={f.minutes} onChange={on('minutes')} required /></Field></div>
        <Field label="Table" hint="Sellaris can pick the smallest free table that fits them."><Select value={f.table_id} onChange={on('table_id')}><option value="">Pick one for me</option>{data.tables.map((t) => <option key={t.id} value={t.id}>{t.name}{t.seats ? `, seats ${t.seats}` : ''}{t.area && t.area !== 'Main' ? `, ${t.area}` : ''}</option>)}</Select></Field>
        <Field label="Note"><Input value={f.note} maxLength={300} onChange={on('note')} placeholder="e.g. Birthday, near the window" /></Field>
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save reservation" onCancel={onClose} /></div>
      </form>
    </Modal>)
}

function Online() {
  const { staff } = useAuth()
  const { data, error } = useLoad(() => get(supabase.from('tenants').select('slug, settings').eq('id', staff.tenant_id).single()), [staff.tenant_id])
  return data ? <OnlineForm t={data} /> : error ? <ErrorText>{error}</ErrorText> : <Loading />
}
function OnlineForm({ t }) {
  const { staff } = useAuth()
  const { availableBranches } = useBranch()
  const { busy, error, setError, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({ on: false, open: '12:00', close: '22:00', days: [1, 2, 3, 4, 5, 6, 7], minutes: 90, max_people: 12, branch_id: '', message: '', ...t.settings?.reservations })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  const submit = async (e) => { e.preventDefault(); if (!f.days.length) { setError('Choose at least one day.'); return } if (await save(() => patchSettings(staff.tenant_id, { reservations: { ...f, minutes: Number(f.minutes), max_people: Number(f.max_people) } }))) setSaved(true) }
  return (
    <div className="max-w-[640px]">
      <PageIntro>Guests choose a day, a time and how many they are. Sellaris gives them a free table that fits, and tells your staff.</PageIntro>
      <form className="grid gap-4" onSubmit={submit}>
        <ToggleRow title="Take reservations online" checked={f.on} onChange={(v) => set('on', v)} />
        <div><Label>Days</Label><WeekDays value={f.days} onChange={(v) => set('days', v)} /></div>
        <div className="grid grid-cols-2 gap-4"><Field label="From"><Input type="time" value={f.open} onChange={(e) => set('open', e.target.value)} required /></Field><Field label="Until" hint="After midnight is fine."><Input type="time" value={f.close} onChange={(e) => set('close', e.target.value)} required /></Field>
          <Field label="Minutes each table is kept"><Input type="number" min="30" max="480" step="15" value={f.minutes} onChange={(e) => set('minutes', e.target.value)} required /></Field><Field label="Biggest group online"><Input type="number" min="1" max="50" value={f.max_people} onChange={(e) => set('max_people', e.target.value)} required /></Field></div>
        {availableBranches.length > 1 && <Field label="Store"><Select value={f.branch_id || ''} onChange={(e) => set('branch_id', e.target.value)}><option value="">Main store</option>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
        <Field label="Message at the top"><Input value={f.message || ''} maxLength={200} onChange={(e) => set('message', e.target.value)} placeholder="Optional, e.g. We keep your table for 15 minutes." /></Field>
        <div><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText><SaveBar busy={busy} label="Save changes" /></div>
      </form>
      {f.on && saved || t.settings?.reservations?.on ? <ShareBox link={appLink(`/reserve/${t.slug}`)} title="Your reservation link" text={`Reserve a table at ${staff.businessName}:`} /> : null}
    </div>)
}
