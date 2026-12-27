import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { downloadCsv, fmtDate, fmtMonth, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, PageIntro, Panel, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { PayslipDialog } from '@/components/Payslip'

const STATUS = { draft: ['Draft', 'warning'], approved: ['Approved', 'info'], paid: ['Paid', 'success'] }

export default function Payroll() {
  const { staff } = useAuth()
  const [openId, setOpenId] = useState(null)
  const [month, setMonth] = useState(today().slice(0, 7))
  const [nsitf, setNsitf] = useState(false)
  const { busy, error: saveError, save } = useSave()
  const { data: runs, error, loading, reload } = useLoad(() => get(supabase.from('payroll_runs').select('id, month, status, paid_on, nsitf_on, payslips(net)').eq('tenant_id', staff.tenant_id).order('month', { ascending: false })), [staff.tenant_id])
  if (loading) return <Loading />
  const run = runs?.find((r) => r.id === openId)
  if (run) return <Run run={run} onBack={() => setOpenId(null)} onChanged={reload} />
  async function build(e) {
    e.preventDefault()
    let id
    if (await save(async () => { id = await rpc('build_payroll', { p_tenant_id: staff.tenant_id, p_month: `${month}-01`, p_nsitf: nsitf }) })) { await reload(); setOpenId(id) }
  }
  return (
    <div>
      <PageIntro>Work out everyone’s pay for a month, check it, then approve and pay. Tax follows the Nigeria Tax Act rates that began in January 2026. Have your accountant check your first payroll before you rely on it.</PageIntro>
      <form onSubmit={build} className="mb-7"><Panel className="p-5 max-w-[520px]">
        <Field label="Month" className="mb-3"><Input type="month" min="2026-01" value={month} onChange={(e) => setMonth(e.target.value)} required /></Field>
        <ToggleRow title="Include NSITF" desc="1% of pay, paid by you, for employee injury cover." checked={nsitf} onChange={setNsitf} />
        <ErrorText>{saveError}</ErrorText>
        <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Working it out…' : 'Work out payroll'}</Button>
      </Panel></form>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={runs || []} onRow={(r) => setOpenId(r.id)} empty="No payroll yet." columns={[
        { label: 'Month', get: (r) => fmtMonth(r.month) }, { label: 'People', right: true, get: (r) => r.payslips.length }, { label: 'Status', get: (r) => <Badge tone={STATUS[r.status][1]}>{STATUS[r.status][0]}</Badge> },
        { label: 'Total to staff', right: true, get: (r) => naira(r.payslips.reduce((s, p) => s + Number(p.net), 0)) },
      ]} />
    </div>
  )
}

function Run({ run, onBack, onChanged }) {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [paying, setPaying] = useState(false)
  const { busy, error: saveError, save } = useSave()
  const { data, error, loading, reload } = useLoad(() => get(supabase.from('payslips').select('*').eq('run_id', run.id)), [run.id, run.status])
  const boss = ['owner', 'administrator'].includes((staff.roleName || staff.role || '').toLowerCase())
  if (loading) return <Loading />
  const slips = [...(data || [])].sort((a, b) => a.employee.name.localeCompare(b.employee.name))
  const sum = (k) => slips.reduce((s, x) => s + Number(x[k]), 0)
  const act = async (fn) => { if (await save(fn)) { await onChanged(); reload() } }
  const status = (s, day, method) => act(() => rpc('set_payroll_status', { p_run_id: run.id, p_status: s, ...(day && { p_paid_on: day, p_method: method }) }))
  const tag = run.month.slice(0, 7)
  const cost = sum('gross') + sum('pension_employer') + sum('nsitf')
  return (
    <div>
      <button onClick={onBack} className="text-[14px] text-[var(--violet)] mb-4">Back to all months</button>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h2 className="font-display text-[18px] font-semibold flex items-center gap-3">{fmtMonth(run.month)} <Badge tone={STATUS[run.status][1]}>{STATUS[run.status][0]}{run.paid_on ? ` ${fmtDate(run.paid_on)}` : ''}</Badge></h2>
        <div className="flex flex-wrap gap-2">
          {run.status === 'draft' && <><Button disabled={busy} onClick={() => act(() => rpc('build_payroll', { p_tenant_id: staff.tenant_id, p_month: run.month, p_nsitf: run.nsitf_on }))}>Refresh from records</Button>
            {boss ? <Button variant="primary" disabled={busy} onClick={() => window.confirm(`Approve ${fmtMonth(run.month)}? Pay of ${naira(sum('net'))} will be locked and shown to staff.`) && status('approved')}>Approve</Button> : <Muted className="self-center">The owner must approve this.</Muted>}</>}
          {run.status === 'approved' && <>{boss && <Button disabled={busy} onClick={() => status('draft')}>Reopen</Button>}<Button variant="primary" disabled={busy} onClick={() => setPaying(true)}>Mark as paid</Button></>}
        </div>
      </div>
      <ErrorText>{saveError || error}</ErrorText>
      <DataTable rows={slips} onRow={run.status === 'draft' ? setEditing : setViewing} empty="No one worked this month." columns={[
        { label: 'Employee', get: (s) => <>{s.employee.name}{s.fraction < 1 && <Muted className="block">{Math.round(s.fraction * 100)}% of the month</Muted>}</> },
        { label: 'Gross', right: true, get: (s) => naira(s.gross) }, { label: 'PAYE', right: true, get: (s) => naira(s.paye) }, { label: 'Pension', right: true, get: (s) => naira(s.pension) },
        { label: 'Other', right: true, get: (s) => naira(Number(s.nhf) + Number(s.loan) + Number(s.other_deduction)) }, { label: 'To pay', right: true, get: (s) => <b>{naira(s.net)}</b> },
      ]} foot={['Total', naira(sum('gross')), naira(sum('paye')), naira(sum('pension')), naira(sum('nhf') + sum('loan') + sum('other_deduction')), naira(sum('net'))]} />
      <p className="text-[14px] text-[var(--ink-text-muted)] mt-3">Full cost to the business: {naira(cost)}, including {naira(sum('pension_employer'))} employer pension{sum('nsitf') > 0 ? ` and ${naira(sum('nsitf'))} NSITF` : ''}.</p>
      {run.status !== 'draft' && (
        <div className="flex flex-wrap gap-2 mt-6">
          <Button onClick={() => downloadCsv(`bank-payments-${tag}.csv`, ['Name', 'Bank', 'Account number', 'Account name', 'Amount', 'Narration'], slips.filter((s) => s.net > 0).map((s) => [s.employee.name, s.employee.bank_name, { digits: s.employee.bank_account || '' }, s.employee.account_name, Number(s.net), `${fmtMonth(run.month)} salary`]))}>Bank payment list</Button>
          <Button onClick={() => downloadCsv(`paye-${tag}.csv`, ['Name', 'Tax ID', 'State', 'Gross pay', 'Pension', 'NHF', 'PAYE'], slips.map((s) => [s.employee.name, s.employee.tax_id, s.employee.tax_state, Number(s.gross), Number(s.pension), Number(s.nhf), Number(s.paye)]))}>PAYE list</Button>
          <Button onClick={() => downloadCsv(`pension-${tag}.csv`, ['Name', 'Pension PIN', 'Pension company', 'Employee 8%', 'Employer 10%', 'Total'], slips.filter((s) => s.pension > 0).map((s) => [s.employee.name, s.employee.pension_pin, s.employee.pension_provider, Number(s.pension), Number(s.pension_employer), Number(s.pension) + Number(s.pension_employer)]))}>Pension list</Button>
        </div>
      )}
      {editing && <SlipForm slip={editing} onClose={() => setEditing(null)} onView={() => { setViewing(editing); setEditing(null) }} onDone={() => { setEditing(null); reload(); onChanged() }} />}
      {viewing && <PayslipDialog slip={viewing} month={run.month} businessName={staff.businessName} onClose={() => setViewing(null)} />}
      {paying && <PaidForm total={sum('net')} busy={busy} onClose={() => setPaying(false)} onSave={(d, m) => { setPaying(false); status('paid', d, m) }} />}
    </div>
  )
}
function SlipForm({ slip, onClose, onDone, onView }) {
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ share: Math.round(slip.fraction * 10000) / 100, bonus: Number(slip.bonus) || '', off: Number(slip.other_deduction) || '', skip: slip.skip_loan, note: slip.note || '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('adjust_payslip', { p_id: slip.id, p_fraction: Number(f.share) / 100, p_bonus: Number(f.bonus) || 0, p_deduction: Number(f.off) || 0, p_skip_loan: f.skip, p_note: f.note }))) onDone()
  }
  return (
    <Modal title={slip.employee.name} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Share of the month worked (%)" className="col-span-2" hint="Lower this for unpaid leave or absence"><Input type="number" min="0" max="100" step="0.01" value={f.share} onChange={on('share')} required /></Field>
        <Field label="Bonus or overtime" hint="Taxed with this month’s pay"><Input type="number" min="0" step="0.01" value={f.bonus} onChange={on('bonus')} placeholder="0" /></Field>
        <Field label="Other deduction" hint="Taken after tax"><Input type="number" min="0" step="0.01" value={f.off} onChange={on('off')} placeholder="0" /></Field>
        <Field label="Note on the payslip" className="col-span-2"><Input value={f.note} onChange={on('note')} placeholder="Optional" /></Field>
        <div className="col-span-2"><ToggleRow title="Skip the loan repayment this month" checked={f.skip} onChange={(v) => setF({ ...f, skip: v })} />
          <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
          <button type="button" onClick={onView} className="text-[14px] text-[var(--violet)]">See the payslip as it stands</button></div>
      </form>
    </Modal>
  )
}
function PaidForm({ total, busy, onClose, onSave }) {
  const [day, setDay] = useState(today())
  const [method, setMethod] = useState('transfer')
  return (
    <Modal title={`Mark ${naira(total)} as paid`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(day, method) }} className="grid grid-cols-2 gap-4">
        <p className="col-span-2 text-[14px] text-[var(--ink-text-muted)]">Do this after you have sent the money. Sellaris does not move money itself, and this cannot be undone.</p>
        <Field label="Date paid"><Input type="date" max={today()} value={day} onChange={(e) => setDay(e.target.value)} required /></Field>
        <Field label="Paid by"><Select value={method} onChange={(e) => setMethod(e.target.value)}><option value="transfer">Transfer</option><option value="cash">Cash</option></Select></Field>
        <div className="col-span-2"><SaveBar busy={busy} label="Mark as paid" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}
