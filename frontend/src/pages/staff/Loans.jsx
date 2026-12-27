import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Loans() {
  const { staff } = useAuth()
  const [giving, setGiving] = useState(false)
  const [paying, setPaying] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [loans, employees] = await Promise.all([rpc('list_staff_loans', { p_tenant_id: staff.tenant_id }), get(supabase.from('employees').select('id, name').eq('tenant_id', staff.tenant_id).order('name'))])
    return { loans, employees }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { loans = [], employees = [] } = data || {}
  return (
    <div>
      <PageIntro action={<Button variant="primary" disabled={!employees.length} onClick={() => setGiving(true)}>Give a loan</Button>}>Loans and salary advances. The monthly repayment comes out of payroll by itself.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={loans} onRow={(l) => l.balance > 0 && setPaying(l)} empty={employees.length ? 'No staff loans.' : 'Add an employee record first.'} columns={[
        { label: 'Employee', get: (l) => l.employee }, { label: 'Given', get: (l) => fmtDate(l.issued_on) }, { label: 'Loan', right: true, get: (l) => naira(l.amount) }, { label: 'Each month', right: true, get: (l) => naira(l.monthly) },
        { label: 'Still owed', right: true, get: (l) => (l.balance > 0 ? naira(l.balance) : <Badge tone="success">Paid off</Badge>) },
      ]} />
      {giving && <LoanForm employees={employees} onClose={() => setGiving(false)} onDone={() => { setGiving(false); reload() }} />}
      {paying && <RepayForm loan={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload() }} />}
    </div>
  )
}
const Method = (p) => <Select {...p}><option value="transfer">Transfer</option><option value="cash">Cash</option></Select>

function LoanForm({ employees, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ e: employees[0].id, amount: '', monthly: '', day: today(), method: 'transfer', note: '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); if (await save((p_key) => rpc('give_staff_loan', { p_employee_id: f.e, p_amount: Number(f.amount), p_monthly: Number(f.monthly), p_issued: f.day, p_method: f.method, p_note: f.note, p_key }))) onDone() }
  return (
    <Modal title="Give a loan" onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Employee" className="col-span-2"><Select value={f.e} onChange={on('e')}>{employees.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
        <Field label="Amount"><Input type="number" min="1" step="0.01" value={f.amount} onChange={on('amount')} required /></Field>
        <Field label="Take back each month"><Input type="number" min="1" step="0.01" value={f.monthly} onChange={on('monthly')} required /></Field>
        <Field label="Date given"><Input type="date" max={today()} value={f.day} onChange={on('day')} required /></Field>
        <Field label="Paid by"><Method value={f.method} onChange={on('method')} /></Field>
        <Field label="Note" className="col-span-2"><Input value={f.note} onChange={on('note')} placeholder="Optional" /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save loan" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}
function RepayForm({ loan, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [amount, setAmount] = useState(loan.balance)
  const [method, setMethod] = useState('cash')
  const submit = async (e) => { e.preventDefault(); if (await save((p_key) => rpc('repay_staff_loan', { p_loan_id: loan.id, p_amount: Number(amount), p_method: method, p_key }))) onDone() }
  return (
    <Modal title={`${loan.employee} owes ${naira(loan.balance)}`} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <p className="col-span-2 text-[14px] text-[var(--ink-text-muted)]">Use this for money paid back outside payroll.</p>
        <Field label="Amount paid back"><Input type="number" min="0.01" step="0.01" max={loan.balance} value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
        <Field label="Paid by"><Method value={method} onChange={(e) => setMethod(e.target.value)} /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Record repayment" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}
