import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate, fmtMonth, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export const LEAVE_TONE = { pending: 'warning', approved: 'success', declined: 'danger', cancelled: 'neutral' }
export const LEAVE_NAME = { pending: 'Waiting', approved: 'Approved', declined: 'Declined', cancelled: 'Cancelled' }
const KINDS = ['annual', 'sick', 'maternity', 'paternity', 'compassionate', 'unpaid']

export default function Leave() {
  const { staff } = useAuth()
  const seesRecords = can(staff, 'payroll')
  const [adding, setAdding] = useState(false)
  const { data, error, loading, reload } = useLoad(async () => {
    const [leave, employees] = await Promise.all([
      rpc('list_leave', { p_tenant_id: staff.tenant_id }),
      seesRecords ? get(supabase.from('employees').select('id, name').eq('tenant_id', staff.tenant_id).or(`end_date.is.null,end_date.gte.${today()}`).order('name')) : [],
    ])
    return { leave, employees }
  }, [staff.tenant_id, seesRecords])
  const { busy, error: saveError, save } = useSave()
  if (loading) return <Loading />
  const { leave = [], employees = [] } = data || {}
  const decide = async (l, status) => { if (await save(() => rpc('decide_leave', { p_id: l.id, p_status: status }))) reload() }
  return (
    <div>
      <PageIntro action={employees.length > 0 && <Button variant="primary" onClick={() => setAdding(true)}>Add leave</Button>}>Staff ask for leave from their My work page. Unpaid leave does not change pay by itself: set the share of the month worked in Payroll.</PageIntro>
      <ErrorText>{saveError || error}</ErrorText>
      <DataTable rows={leave} empty="No leave requests yet." columns={[
        { label: 'Employee', get: (l) => <>{l.employee}{l.reason && <Muted className="block">{l.reason}</Muted>}</> }, { label: 'Type', get: (l) => <span className="capitalize">{l.kind}</span> },
        { label: 'Dates', get: (l) => <span className="whitespace-nowrap">{fmtDate(l.start_date)} to {fmtDate(l.end_date)}</span> }, { label: 'Days', right: true, get: (l) => Number(l.days) },
        { label: 'Status', get: (l) => (l.status === 'pending'
          ? <span className="flex gap-1.5"><Button size="sm" variant="primary" disabled={busy} onClick={() => decide(l, 'approved')}>Approve</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => decide(l, 'declined')}>Decline</Button></span>
          : <span className="flex gap-2 items-center"><Badge tone={LEAVE_TONE[l.status]}>{LEAVE_NAME[l.status]}</Badge>{l.status === 'approved' && l.start_date > today() && <button className="text-[14px] text-[var(--violet)]" onClick={() => decide(l, 'cancelled')}>Cancel</button>}</span>) },
      ]} />
      <LeaveCalendar leave={leave.filter((l) => ['approved', 'pending'].includes(l.status))} />
      {adding && <LeaveForm employees={employees} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload() }} />}
    </div>
  )
}

function LeaveCalendar({ leave }) {
  const [month, setMonth] = useState(today().slice(0, 7))
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate(); const first = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const shift = (n) => { const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  return (
    <section className="mt-8">
      <div className="flex justify-between items-center mb-3"><h2 className="font-display text-[19px] font-semibold">Who is away, {fmtMonth(`${month}-01`)}</h2><div className="flex gap-1"><Button size="sm" onClick={() => shift(-1)}>Earlier</Button><Button size="sm" onClick={() => shift(1)}>Later</Button></div></div>
      <div className="grid grid-cols-7 gap-px bg-[var(--line)] rounded-[var(--radius)] overflow-hidden border border-[var(--line)] text-[13px]">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="bg-[var(--surface-2)] px-2 py-1.5 text-[var(--ink-text-muted)]">{d}</div>)}
        {Array.from({ length: first }, (_, i) => <div key={`x${i}`} className="bg-[var(--surface)]" />)}
        {Array.from({ length: days }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, '0')}`; const away = leave.filter((l) => l.start_date <= day && l.end_date >= day)
          return <div key={day} className={`bg-[var(--surface)] min-h-16 p-1.5 ${day === today() ? 'outline-2 -outline-offset-2 outline-[var(--violet)]' : ''}`}><span>{i + 1}</span>{away.slice(0, 3).map((l) => <div key={l.id} title={`${l.employee}, ${l.kind}`} className={`mt-0.5 px-1 rounded truncate ${l.status === 'approved' ? 'bg-[var(--success-bg)] text-[var(--success)]' : 'bg-[var(--warning-bg)] text-[var(--warning)]'}`}>{l.employee}</div>)}{away.length > 3 && <div className="mt-0.5">+{away.length - 3}</div>}</div>
        })}
        {Array.from({ length: (7 - ((first + days) % 7)) % 7 }, (_, i) => <div key={`y${i}`} className="bg-[var(--surface)]" />)}
      </div>
    </section>
  )
}

// Counts Monday to Friday as a starting point; people on shifts can change it.
function weekdays(from, to) {
  let n = 0
  for (const d = new Date(`${from}T12:00:00`), end = new Date(`${to}T12:00:00`); d <= end && n < 400; d.setDate(d.getDate() + 1)) if (d.getDay() % 6) n++
  return n
}

export function LeaveForm({ employees, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ employee: employees[0]?.id || '', kind: 'annual', start: today(), end: today(), reason: '' })
  const [days, setDays] = useState('')
  const guess = f.start && f.end >= f.start ? weekdays(f.start, f.end) : 0
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('request_leave', { p_employee_id: f.employee, p_kind: f.kind, p_start: f.start, p_end: f.end, p_days: Number(days || guess), p_reason: f.reason }))) onDone()
  }
  return (
    <Modal title="Leave" onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        {employees.length > 1 && <Field label="Employee" className="col-span-2"><Select value={f.employee} onChange={on('employee')}>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></Field>}
        <Field label="Type"><Select value={f.kind} onChange={on('kind')} className="capitalize">{KINDS.map((k) => <option key={k}>{k}</option>)}</Select></Field>
        <Field label="Working days" hint="Change this if they work weekends"><Input type="number" min="0.5" step="0.5" value={days} placeholder={String(guess)} onChange={(e) => setDays(e.target.value)} /></Field>
        <Field label="First day"><Input type="date" value={f.start} onChange={on('start')} required /></Field>
        <Field label="Last day"><Input type="date" min={f.start} value={f.end} onChange={on('end')} required /></Field>
        <Field label="Reason" className="col-span-2"><Input value={f.reason} onChange={on('reason')} placeholder="Optional" /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Send request" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}
