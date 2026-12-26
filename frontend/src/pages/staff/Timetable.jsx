import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { addDays, dayIn, fmtDate, longDay, today } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export const hour = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}` }
const monday = (d) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7))
const short = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })

export default function Timetable() {
  const { staff } = useAuth()
  const [from, setFrom] = useState(monday(today()))
  const [editing, setEditing] = useState(null)
  const [last, setLast] = useState({ starts: '09:00', ends: '17:00', job: '', branch_id: '' })
  const [said, setSaid] = useState(null)
  const { busy, error: bad, save } = useSave()
  const { data, error, loading, reload } = useLoad(() => rpc('roster', { p_tenant_id: staff.tenant_id, p_from: from }), [staff.tenant_id, from])
  if (loading && !data) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i))
  const waiting = data.shifts.filter((s) => !s.published).length
  const hours = (id) => data.shifts.filter((s) => s.staff_id === id).reduce((n, s) => n + Number(s.hours), 0)
  const move = (n) => { setFrom(addDays(from, n)); setSaid(null) }
  const copy = async () => { let r; if (await save(async () => { r = await rpc('copy_week', { p_tenant_id: staff.tenant_id, p_from: addDays(from, -7), p_to: from }) })) { setSaid(r.added || r.left_out ? `${r.added} ${r.added === 1 ? 'shift' : 'shifts'} copied.${r.left_out ? ` ${r.left_out} left out, because the person is away or already busy.` : ''}` : 'Last week has nothing to copy.'); reload() } }
  const send = async () => { if (await save(() => rpc('publish_week', { p_tenant_id: staff.tenant_id, p_from: from }))) { setSaid('Sent. Each person sees their shifts in My work.'); reload() } }
  const chip = (s) => <button key={s.id} type="button" onClick={() => setEditing(s)} aria-label={`${hour(s.starts)} to ${hour(s.ends)}, change`} className={`w-full text-left rounded-[var(--radius-sm)] px-2 py-1.5 text-[12px] leading-tight ${s.wants_cover ? 'bg-[var(--warning-bg)]' : 'bg-[var(--surface-3)]'} ${s.published ? '' : 'outline-1 outline-dashed outline-[var(--violet)]'}`}><span className="font-semibold">{hour(s.starts)} to {hour(s.ends)}</span>{s.job && <span className="block">{s.job}</span>}{s.wants_cover && <span className="block font-semibold text-[var(--warning)]">Needs cover</span>}{s.published && s.staff_id && s.day <= today() && (s.came ? s.late > 10 && <span className="block text-[var(--warning)]">{s.late} min late</span> : (s.day < today()) && <span className="block text-[var(--danger)]">Did not clock in</span>)}</button>
  const rows = [...data.staff, { id: null, name: 'Anyone', away: [] }]
  return (
    <div>
      <PageIntro action={<div className="flex gap-2"><Button disabled={busy} onClick={copy}>Copy last week</Button><Button variant="primary" disabled={busy || !waiting} onClick={send}>{waiting ? `Send to staff (${waiting})` : 'Sent to staff'}</Button></div>}>Plan who works when. Staff see nothing until you send it. Shifts under Anyone can be taken by whoever is free.</PageIntro>
      <div className="flex items-center gap-2 mb-4"><Button className="px-3" aria-label="Week before" onClick={() => move(-7)}>‹</Button><span className="text-[14px] font-semibold min-w-[170px] text-center">{fmtDate(from)} to {fmtDate(days[6]).replace(/ \d+$/, '')}</span><Button className="px-3" aria-label="Week after" onClick={() => move(7)}>›</Button>{from !== monday(today()) && <Button variant="ghost" onClick={() => setFrom(monday(today()))}>This week</Button>}</div>
      <ErrorText>{bad || error}</ErrorText><GoodText>{said}</GoodText>
      <div className="hidden md:block panel overflow-x-auto"><table className="w-full border-collapse text-[13px] table-fixed min-w-[860px]"><thead><tr><th className="w-[130px] text-left font-medium p-3">Name</th>{days.map((d) => <th key={d} className={`text-left font-medium p-2 ${d === today() ? 'text-[var(--violet)] font-semibold' : ''}`}>{short(d)}</th>)}</tr></thead>
        <tbody>{rows.map((p) => <tr key={p.id || 'any'} className="border-t border-[var(--line)] align-top"><th scope="row" className="text-left font-semibold p-3">{p.name}{p.id && hours(p.id) > 0 && <Muted className="block font-normal">{hours(p.id)} hours</Muted>}</th>
          {days.map((d) => { const off = p.away.includes(d); return <td key={d} className="p-1.5 group"><div className="grid gap-1">{data.shifts.filter((s) => s.day === d && s.staff_id === p.id).map(chip)}{off ? <span className="text-[12px] text-[var(--ink-text-muted)] p-1.5">On leave</span> : <button type="button" aria-label={`Add a shift for ${p.name} on ${longDay(d)}`} onClick={() => setEditing({ ...last, staff_id: p.id || '', day: d })} className="h-7 rounded-[var(--radius-sm)] text-[var(--ink-text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--violet)] focus-visible:bg-[var(--surface-2)]">+</button>}</div></td> })}</tr>)}</tbody></table></div>
      <div className="md:hidden grid gap-5">{days.map((d) => <section key={d}><div className="flex justify-between items-center mb-2"><h2 className={`text-[15px] font-semibold ${d === today() ? 'text-[var(--violet)]' : ''}`}>{longDay(d)}</h2><Button size="sm" aria-label={`Add a shift on ${longDay(d)}`} onClick={() => setEditing({ ...last, staff_id: '', day: d })}>Add</Button></div>
        <div className="grid gap-2">{data.shifts.filter((s) => s.day === d).map((s) => <div key={s.id} className="flex items-center gap-3"><span className="w-[110px] shrink-0 text-[14px] truncate">{data.staff.find((p) => p.id === s.staff_id)?.name || 'Anyone'}</span><div className="flex-1">{chip(s)}</div></div>)}{!data.shifts.some((s) => s.day === d) && <Muted>Nobody planned.</Muted>}</div></section>)}</div>
      {waiting > 0 && <Muted className="block mt-3">A dashed line means staff have not been told yet.</Muted>}
      {editing && <ShiftForm shift={editing} people={data.staff} onClose={() => setEditing(null)} onDone={(f) => { if (f) setLast({ starts: f.starts, ends: f.ends, job: f.job, branch_id: f.branch_id }); setEditing(null); setSaid(null); reload() }} />}
    </div>
  )
}
function ShiftForm({ shift, people, onClose, onDone }) {
  const { staff } = useAuth()
  const { availableBranches } = useBranch()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ staff_id: shift.staff_id || '', day: shift.day, starts: shift.starts.slice(0, 5), ends: shift.ends.slice(0, 5), job: shift.job || '', note: shift.note || '', branch_id: shift.branch_id || (availableBranches.length === 1 ? availableBranches[0].id : '') })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); if (await save(() => rpc('save_shift', { p_tenant_id: staff.tenant_id, p: { ...f, id: shift.id || null } }))) onDone(f) }
  return (
    <Modal title={shift.id ? 'Change shift' : 'Add a shift'} onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      {shift.came && <p className="text-[13.5px]"><Badge tone="success">Clocked in</Badge> at {new Date(shift.came).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}{dayIn(shift.came) !== shift.day && `, ${fmtDate(dayIn(shift.came))}`}</p>}
      <Field label="Who"><Select value={f.staff_id} onChange={on('staff_id')}><option value="">Anyone who is free</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      <Field label="Day"><Input type="date" value={f.day} onChange={on('day')} required /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Starts"><Input type="time" value={f.starts} onChange={on('starts')} required /></Field><Field label="Ends" hint={f.ends <= f.starts ? 'The next morning' : undefined}><Input type="time" value={f.ends} onChange={on('ends')} required /></Field>
        <Field label="Doing what"><Input value={f.job} maxLength={60} onChange={on('job')} placeholder="e.g. Bar" /></Field>{availableBranches.length > 1 && <Field label="Store"><Select value={f.branch_id} onChange={on('branch_id')}><option value="">Any</option>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}</div>
      <Field label="Note"><Input value={f.note} maxLength={200} onChange={on('note')} placeholder="Optional" /></Field>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />{shift.id && <button type="button" disabled={busy} className="text-[13px] text-[var(--danger)]" onClick={async () => { if (await save(() => rpc('remove_shift', { p_id: shift.id }))) onDone() }}>Remove this shift</button>}</div></form></Modal>
  )
}
