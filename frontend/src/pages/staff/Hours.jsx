import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { getAll, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { downloadCsv, fmtTime } from '@/lib/format'
import { hoursBetween, toLocalInput } from '@/lib/hours'
import { daysAgo } from '@/components/ui/DateRangePicker'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Hours() {
  const { staff } = useAuth()
  const [from, setFrom] = useState(daysAgo(29))
  const [to, setTo] = useState(daysAgo(0))
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(() => getAll(() => supabase.from('attendance').select('id, staff_id, clock_in, clock_out, note, staff:staff!attendance_staff_id_fkey(name), branches(name)')
    .eq('tenant_id', staff.tenant_id).gte('clock_in', new Date(`${from}T00:00:00`).toISOString()).lte('clock_in', new Date(`${to}T23:59:59`).toISOString()).order('clock_in', { ascending: false }).order('id')), [staff.tenant_id, from, to])
  const rows = data || []
  const sums = Object.values(rows.reduce((m, r) => {
    const s = (m[r.staff_id] ??= { id: r.staff_id, name: r.staff?.name, days: new Set(), hours: 0 })
    s.days.add(new Date(r.clock_in).toDateString()); if (r.clock_out) s.hours += hoursBetween(r.clock_in, r.clock_out)
    return m
  }, {}))
  return (
    <div>
      <PageIntro action={<Button disabled={!rows.length} onClick={() => downloadCsv(`hours-${from}-to-${to}.csv`, ['Name', 'Clock in', 'Clock out', 'Hours', 'Store', 'Note'], rows.map((r) => [r.staff?.name, fmtTime(r.clock_in), r.clock_out ? fmtTime(r.clock_out) : '', r.clock_out ? Number(hoursBetween(r.clock_in, r.clock_out).toFixed(2)) : '', r.branches?.name, r.note]))}>Download</Button>}>
        Staff clock in and out from My work. Hours do not change pay by themselves.
      </PageIntro>
      <div className="flex gap-3 mb-5 max-w-[360px]"><Field label="From"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="To"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field></div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <>
        {sums.length > 0 && <div className="mb-7"><Heading>Totals</Heading><DataTable rows={sums} empty="" columns={[{ label: 'Name', get: (s) => s.name }, { label: 'Days', right: true, get: (s) => s.days.size }, { label: 'Hours', right: true, get: (s) => s.hours.toFixed(1) }]} /></div>}
        <Heading>Each day</Heading>
        <DataTable rows={rows} onRow={can(staff, 'staff') ? setEditing : undefined} empty="No hours in these dates." columns={[
          { label: 'Name', get: (r) => <>{r.staff?.name}{r.note && <Muted className="block">Changed: {r.note}</Muted>}</> }, { label: 'In', get: (r) => fmtTime(r.clock_in) }, { label: 'Out', get: (r) => (r.clock_out ? fmtTime(r.clock_out) : 'Still in') },
          { label: 'Hours', right: true, get: (r) => (r.clock_out ? hoursBetween(r.clock_in, r.clock_out).toFixed(1) : '') },
        ]} /></>}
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
    <Modal title={`${row.staff?.name}'s hours`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="In"><Input type="datetime-local" value={a} onChange={(e) => setA(e.target.value)} required /></Field>
        <Field label="Out"><Input type="datetime-local" min={a} value={b} onChange={(e) => setB(e.target.value)} /></Field>
        <Field label="Why are you changing it?"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Forgot to clock out" required /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}
