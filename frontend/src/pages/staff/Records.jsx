import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, updateRow } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmployeeExtras } from '@/pages/staff/EmployeeExtras'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const BLANK = {
  staff_id: '', name: '', phone: '', email: '', address: '', department: '', job_title: '', employment_type: 'full_time', start_date: today(), end_date: '',
  next_of_kin_name: '', next_of_kin_phone: '', bank_name: '', bank_account: '', account_name: '', tax_id: '', tax_state: '', pension_pin: '', pension_provider: '',
  basic: '', housing: '', transport: '', other_allowance: '', annual_rent: '', paye_on: true, pension_on: true, nhf_on: false, leave_days: 6, notes: '',
}
const NUMBERS = ['basic', 'housing', 'transport', 'other_allowance', 'annual_rent', 'leave_days']
const monthly = (e) => ['basic', 'housing', 'transport', 'other_allowance'].reduce((s, k) => s + Number(e[k] || 0), 0)

export default function Records() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [employees, logins, departments] = await Promise.all([
      get(supabase.from('employees').select('*').eq('tenant_id', staff.tenant_id).order('name')),
      get(supabase.from('staff').select('id, name').eq('tenant_id', staff.tenant_id).order('name')),
      get(supabase.from('departments').select('name').eq('tenant_id', staff.tenant_id).order('name')),
    ])
    return { employees, logins, departments }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { employees = [], logins = [], departments = [] } = data || {}
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>Add employee</Button>}>Everyone you pay, including people with no Sellaris login. Only people with the Payroll right see this page.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={employees} onRow={setEditing} empty="Add your first employee to run payroll." columns={[
        { label: 'Name', get: (e) => e.name }, { label: 'Job', get: (e) => [e.job_title, e.department].filter(Boolean).join(', ') || '—' }, { label: 'Started', get: (e) => fmtDate(e.start_date) },
        { label: 'Status', get: (e) => <Badge tone={e.end_date && e.end_date < today() ? 'neutral' : 'success'}>{e.end_date ? (e.end_date < today() ? 'Left' : `Leaves ${fmtDate(e.end_date)}`) : 'Working'}</Badge> },
        { label: 'Monthly pay', right: true, get: (e) => naira(monthly(e)) },
      ]} />
      {editing && <EmployeeForm employee={editing} departments={departments} logins={logins.filter((l) => l.id === editing.staff_id || !employees.some((e) => e.staff_id === l.id))} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function EmployeeForm({ employee, logins, departments, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState(() => Object.fromEntries(Object.keys(BLANK).map((k) => [k, employee[k] ?? BLANK[k]])))
  const field = (k, label, props = {}, hint) => <Field label={label} hint={hint}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></Field>
  const money = (k, label, hint) => field(k, label, { type: 'number', min: 0, step: '0.01', placeholder: '0' }, hint)
  async function submit(e) {
    e.preventDefault()
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, NUMBERS.includes(k) ? Number(v) || 0 : typeof v === 'string' ? v.trim() || null : v]))
    if (await save(() => (employee.id ? updateRow('employees', employee.id, row) : get(supabase.from('employees').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  const pickLogin = (e) => setF({ ...f, staff_id: e.target.value, name: f.name || logins.find((l) => l.id === e.target.value)?.name || '' })
  return (
    <Modal title={employee.id ? employee.name : 'Add employee'} onClose={onClose} wide>
      {employee.id && <EmployeeExtras employee={employee} />}
      <form onSubmit={submit}>
        <Heading>Work</Heading>
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          {field('name', 'Full name', { required: true })}
          <Field label="Sellaris login" hint="Links hours, leave and payslips to their login"><Select value={f.staff_id} onChange={pickLogin}><option value="">No login</option>{logins.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          {field('job_title', 'Job title')}
          <Field label="Department" hint={departments.length ? undefined : 'Add departments in their own tab'}><Select value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })}><option value="">None</option>{[...new Set([...departments.map((d) => d.name), f.department].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</Select></Field>
          <Field label="Type of work"><Select value={f.employment_type} onChange={(e) => setF({ ...f, employment_type: e.target.value })}><option value="full_time">Full time</option><option value="part_time">Part time</option><option value="contract">Contract</option></Select></Field>
          {field('leave_days', 'Annual leave days a year', { type: 'number', min: 0 })}
          {field('start_date', 'Started', { type: 'date', required: true })}{field('end_date', 'Last day', { type: 'date', min: f.start_date }, 'Fill in when they leave')}
        </div>
        <Heading>Monthly pay: {naira(monthly(f))}</Heading>
        <div className="grid grid-cols-2 gap-4 mb-3">
          {money('basic', 'Basic')}{money('housing', 'Housing')}{money('transport', 'Transport')}{money('other_allowance', 'Other allowances')}
          <div className="col-span-2">{money('annual_rent', 'Rent they pay in a year', 'Lowers their tax. Ask for proof, such as a rent receipt.')}</div>
        </div>
        <ToggleRow title="Take off PAYE tax" desc="Turn off only if they are not taxed as your employee." checked={f.paye_on} onChange={(v) => setF({ ...f, paye_on: v })} />
        <ToggleRow title="Take off pension" desc="8% from them and 10% from you, on basic, housing and transport." checked={f.pension_on} onChange={(v) => setF({ ...f, pension_on: v })} />
        <div className="mb-6"><ToggleRow title="Take off NHF" desc="2.5% of basic for the National Housing Fund." checked={f.nhf_on} onChange={(v) => setF({ ...f, nhf_on: v })} /></div>
        <Heading>Bank and tax details</Heading>
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          {field('bank_name', 'Bank')}{field('bank_account', 'Account number', { inputMode: 'numeric', pattern: '[0-9]{10}', title: 'Ten digits' })}{field('account_name', 'Name on the account')}
          {field('tax_id', 'Tax ID')}{field('tax_state', 'State they pay tax to')}{field('pension_provider', 'Pension company')}{field('pension_pin', 'Pension PIN')}
        </div>
        <Heading>Contact</Heading>
        <div className="grid sm:grid-cols-2 gap-4">
          {field('phone', 'Phone', { type: 'tel' })}{field('email', 'Email', { type: 'email' })}
          <div className="sm:col-span-2">{field('address', 'Address')}</div>
          {field('next_of_kin_name', 'Next of kin')}{field('next_of_kin_phone', 'Next of kin phone', { type: 'tel' })}
          <div className="sm:col-span-2">{field('notes', 'Notes')}</div>
        </div>
        <div className="mt-4"><ErrorText>{error}</ErrorText></div>
        <SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}
