import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { downloadCsv, fmtTime } from '@/lib/format'
import { toLocalInput } from '@/lib/hours'
import { daysAgo } from '@/components/ui/DateRangePicker'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { ClockRules } from '@/components/ClockRules'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Hours() {
  const { staff } = useAuth()
  const [from, setFrom] = useState(daysAgo(29))
  const [to, setTo] = useState(daysAgo(0))
  const [editing, setEditing] = useState(null)
  const [rules, setRules] = useState(false)
  const { data, error, loading, reload } = useLoad(() => rpc('hours_report', { p_tenant_id: staff.tenant_id, p_from: from, p_to: to }), [staff.tenant_id, from, to])
  const { rows = [], totals = [] } = data || {}
  return (
    <div>
      <PageIntro action={<div className="flex gap-2"><Button onClick={() => setRules(true)}>Clock-in rules</Button><Button disabled={!rows.length} onClick={() => downloadCsv(`hours-${from}-to-${to}.csv`, ['Name', 'Clock in', 'Clock out', 'Break minutes', 'Hours', 'Minutes late', 'Store', 'Note'], rows.map((r) => [r.name, fmtTime(r.clock_in), r.clock_out ? fmtTime(r.clock_out) : '', r.break_minutes, r.hours ?? '', r.late, r.branch, r.note]))}>Download</Button></div>}>
        Staff clock in and out from My work. Breaks are taken off. To see lateness, overtime and missed days, set each person’s work times in Logins. Hours do not change pay by themselves.
      </PageIntro>
      <div className="flex gap-3 mb-5 max-w-[360px]"><Field label="From"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="To"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field></div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <>
        {totals.length > 0 && <div className="mb-7"><Heading>Totals</Heading><DataTable rows={totals} empty="" columns={[{ label: 'Name', get: (s) => s.name }, { label: 'Days', right: true, get: (s) => s.days || 0 }, { label: 'Hours', right: true, get: (s) => s.hours || 0 },
          { label: 'Days late', right: true, get: (s) => (s.planned ? <>{s.late_days || 0}{s.late_minutes > 0 && <Muted> ({s.late_minutes} min)</Muted>}</> : '—') }, { label: 'Overtime hours', right: true, get: (s) => (s.planned ? s.overtime || 0 : '—') }, { label: 'Days missed', right: true, get: (s) => (s.planned ? s.missed : '—') }]} /></div>}
        <Heading>Each day</Heading>
        <DataTable rows={rows} onRow={can(staff, 'staff') ? setEditing : undefined} empty="No hours in these dates." columns={[
          { label: 'Name', get: (r) => <>{r.name}{r.late > 0 && <Badge tone="warning">{r.late} min late</Badge>}{r.proof && <Muted className="block">{{ fingerprint: 'Fingerprint', place: 'At the store', both: 'Fingerprint, at the store' }[r.proof]}</Muted>}{r.note && <Muted className="block">Changed: {r.note}</Muted>}</> }, { label: 'In', get: (r) => fmtTime(r.clock_in) }, { label: 'Out', get: (r) => (r.clock_out ? fmtTime(r.clock_out) : 'Still in') },
          { label: 'Break', right: true, get: (r) => (r.break_minutes ? `${r.break_minutes} min` : '—') }, { label: 'Hours', right: true, get: (r) => (r.hours == null ? '' : Number(r.hours).toFixed(1)) },
        ]} /></>}
      {rules && <ClockRules onClose={() => setRules(false)} />}
      {editing && <HoursForm row={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function HoursForm({ row, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [a, setA] = useState(toLocalInput(row.clock_in))
  const [b, setB] = useState(toLocalInput(row.clock_out))
  const [note, setNote] = useState(row.note || '')
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('edit_attendance', { p_id: row.id, p_in: new Date(a).toISOString(), p_out: b ? new Date(b).toISOString() : null, p_note: note }))) onDone()
  }
  return (
    <Modal title={`${row.name}'s hours`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="In"><Input type="datetime-local" value={a} onChange={(e) => setA(e.target.value)} required /></Field>
        <Field label="Out"><Input type="datetime-local" min={a} value={b} onChange={(e) => setB(e.target.value)} /></Field>
        <Field label="Why are you changing it?"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Forgot to clock out" required /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}
