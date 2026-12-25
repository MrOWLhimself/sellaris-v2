import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { fmtDate, fmtMonth, fmtTime, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ExpenseForm } from '@/components/ExpenseForm'
import { Review } from '@/pages/staff/EmployeeExtras'
import { WAITING } from '@/lib/actions'
import { DataTable, ErrorText, GoodText, Heading, Loading, Muted, PageIntro, Panel, useLoad, useSave } from '@/components/ui/Kit'
import { LeaveForm, LEAVE_NAME, LEAVE_TONE } from '@/pages/staff/Leave'
import { PayslipDialog } from '@/components/Payslip'
import { hoursBetween } from '@/lib/hours'

// What each person can see and do about their own work.
export default function MyWork() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { data: w, error, loading, reload } = useLoad(async () => { const [work, day] = await Promise.all([rpc('my_work', { p_tenant_id: staff.tenant_id }), rpc('my_day', { p_tenant_id: staff.tenant_id })]); return { ...work, day } }, [staff.tenant_id])
  const { busy, error: saveError, save } = useSave()
  const [asking, setAsking] = useState(false)
  const [slip, setSlip] = useState(null)
  const [claiming, setClaiming] = useState(false)
  const [said, setSaid] = useState(null)
  if (loading) return <Loading />
  if (!w) return <ErrorText>{error}</ErrorText>
  const act = async (fn) => { if (await save(fn)) reload() }
  return (
    <div className="max-w-[760px]">
      <PageIntro title="My work">Your hours, leave and payslips. Only you and the people who run payroll can see your pay.</PageIntro>
      <ErrorText>{saveError || error}</ErrorText>
      <Panel className="p-5 mb-7 flex flex-wrap items-center justify-between gap-4">
        <div><div className="text-[17px] font-medium">{w.day.break_since ? 'You are on a break' : w.open_since ? 'You are clocked in' : 'You are not clocked in'}</div>{w.open_since && <Muted>Since {fmtTime(w.day.break_since || w.open_since)}</Muted>}{w.day.work_times && <Muted className="block">Your work time is {w.day.work_times.start} to {w.day.work_times.end}</Muted>}</div>
        <div className="flex gap-2">{w.open_since && <Button size="lg" disabled={busy} onClick={() => act(() => rpc('take_break', { p_tenant_id: staff.tenant_id }))}>{w.day.break_since ? 'Back to work' : 'Take a break'}</Button>}
        <Button variant="primary" size="lg" disabled={busy} onClick={() => act(() => rpc('clock', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId }))}>{w.open_since ? 'Clock out' : 'Clock in'}</Button></div>
      </Panel>
      <GoodText>{said}</GoodText>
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
      <div className="flex justify-between items-center mt-7 mb-3"><Heading className="mb-0!">Money you claimed back</Heading><Button size="sm" onClick={() => setClaiming(true)}>Claim money back</Button></div>
      <DataTable rows={w.day.claims} empty="If you pay for something for the business, claim it here with a photo of the receipt." columns={[
        { label: 'What', get: (c) => c.description || c.category || 'Expense' }, { label: 'Date', get: (c) => fmtDate(c.expense_date) }, { label: 'Status', get: (c) => <Badge tone={c.repaid_on ? 'success' : 'warning'}>{c.repaid_on ? `Paid back ${fmtDate(c.repaid_on)}` : 'Approved, not paid yet'}</Badge> }, { label: 'Amount', right: true, get: (c) => naira(c.amount) },
      ]} />
      {w.day.reviews.length > 0 && <div className="mt-7"><Heading>Your reviews</Heading><ul className="divide-y divide-[var(--line)] text-[13px]">{w.day.reviews.map((r) => <li key={r.id} className="py-3"><Review r={r} /></li>)}</ul></div>}
      {claiming && <ExpenseForm preset={{ own: true }} onClose={() => setClaiming(false)} onDone={(now) => { setClaiming(false); setSaid(now ? 'Saved. It is now owed to you.' : WAITING); reload() }} />}
      {asking && <LeaveForm employees={[w.employee]} onClose={() => setAsking(false)} onDone={() => { setAsking(false); reload() }} />}
      {slip && <PayslipDialog slip={slip} month={slip.month} businessName={staff.businessName} onClose={() => setSlip(null)} />}
    </div>
  )
}
