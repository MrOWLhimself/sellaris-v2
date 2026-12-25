import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { fmtDate, fmtMonth, fmtTime, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Heading, Loading, Muted, PageIntro, Panel, useLoad, useSave } from '@/components/ui/Kit'
import { LeaveForm, LEAVE_NAME, LEAVE_TONE } from '@/pages/staff/Leave'
import { PayslipDialog } from '@/components/Payslip'
import { hoursBetween } from '@/lib/hours'

// What each person can see and do about their own work.
export default function MyWork() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { data: w, error, loading, reload } = useLoad(() => rpc('my_work', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const { busy, error: saveError, save } = useSave()
  const [asking, setAsking] = useState(false)
  const [slip, setSlip] = useState(null)
  if (loading) return <Loading />
  if (!w) return <ErrorText>{error}</ErrorText>
  const act = async (fn) => { if (await save(fn)) reload() }
  return (
    <div className="max-w-[760px]">
      <PageIntro title="My work">Your hours, leave and payslips. Only you and the people who run payroll can see your pay.</PageIntro>
      <ErrorText>{saveError || error}</ErrorText>
      <Panel className="p-5 mb-7 flex flex-wrap items-center justify-between gap-4">
        <div><div className="text-[17px] font-medium">{w.open_since ? 'You are clocked in' : 'You are not clocked in'}</div>{w.open_since && <Muted>Since {fmtTime(w.open_since)}</Muted>}</div>
        <Button variant="primary" size="lg" disabled={busy} onClick={() => act(() => rpc('clock', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId }))}>{w.open_since ? 'Clock out' : 'Clock in'}</Button>
      </Panel>
      <Heading>Recent hours</Heading>
      <div className="mb-7"><DataTable rows={w.attendance} empty="No hours recorded yet." columns={[
        { label: 'In', get: (a) => fmtTime(a.clock_in) }, { label: 'Out', get: (a) => (a.clock_out ? fmtTime(a.clock_out) : 'Still in') }, { label: 'Hours', right: true, get: (a) => (a.clock_out ? hoursBetween(a.clock_in, a.clock_out).toFixed(1) : '') },
      ]} /></div>
      {!w.employee ? <Muted>Leave and payslips appear here once your employee record is linked to this login.</Muted> : (
        <>
          <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Leave ({w.employee.leave_days - w.employee.leave_used} of {w.employee.leave_days} annual days left this year)</Heading><Button size="sm" onClick={() => setAsking(true)}>Ask for leave</Button></div>
          <div className="mb-7"><DataTable rows={w.leave} empty="No leave yet." columns={[
            { label: 'Type', get: (l) => <span className="capitalize">{l.kind}</span> }, { label: 'Dates', get: (l) => `${fmtDate(l.start_date)} to ${fmtDate(l.end_date)}` }, { label: 'Days', right: true, get: (l) => Number(l.days) },
            { label: 'Status', get: (l) => <span className="flex gap-2 items-center"><Badge tone={LEAVE_TONE[l.status]}>{LEAVE_NAME[l.status]}</Badge>{l.status === 'pending' && <button className="text-[13px] text-[var(--violet)]" onClick={() => act(() => rpc('decide_leave', { p_id: l.id, p_status: 'cancelled' }))}>Cancel</button>}</span> },
          ]} /></div>
          <Heading>Payslips</Heading>
          <DataTable rows={w.payslips} onRow={setSlip} empty="No payslips yet." columns={[
            { label: 'Month', get: (s) => fmtMonth(s.month) }, { label: 'Status', get: (s) => <Badge tone={s.status === 'paid' ? 'success' : 'warning'}>{s.status === 'paid' ? 'Paid' : 'Approved'}</Badge> }, { label: 'Pay received', right: true, get: (s) => naira(s.net) },
          ]} />
        </>
      )}
      {asking && <LeaveForm employees={[w.employee]} onClose={() => setAsking(false)} onDone={() => { setAsking(false); reload() }} />}
      {slip && <PayslipDialog slip={slip} month={slip.month} businessName={staff.businessName} onClose={() => setSlip(null)} />}
    </div>
  )
}
