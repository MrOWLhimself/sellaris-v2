import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { fmtMonth, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Departments() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const t = staff.tenant_id
    const [departments, employees, runs] = await Promise.all([
      get(supabase.from('departments').select('id, name, manager_id').eq('tenant_id', t).order('name')),
      get(supabase.from('employees').select('id, name, department').eq('tenant_id', t).or(`end_date.is.null,end_date.gte.${today()}`).order('name')),
      get(supabase.from('payroll_runs').select('month, payslips(gross, pension_employer, nsitf, employee)').eq('tenant_id', t).neq('status', 'draft').order('month', { ascending: false }).limit(1)),
    ])
    return { departments, employees, run: runs[0] }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { departments = [], employees = [], run } = data || {}
  const cost = (name) => (run?.payslips || []).filter((p) => (p.employee?.department || null) === name).reduce((s, p) => s + Number(p.gross) + Number(p.pension_employer) + Number(p.nsitf), 0)
  const loose = employees.filter((e) => !departments.some((d) => d.name === e.department))
  const rows = [...departments, ...(loose.length ? [{ id: null, name: 'No department' }] : [])]
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>Add department</Button>}>Teams, who leads them, and what each one costs in pay{run ? `, from the ${fmtMonth(run.month)} payroll` : ''}. Choose each person’s department in their record.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={rows} onRow={(d) => d.id && setEditing(d)} empty="No departments yet." columns={[
        { label: 'Department', get: (d) => d.name }, { label: 'Led by', get: (d) => employees.find((e) => e.id === d.manager_id)?.name || '—' },
        { label: 'People', right: true, get: (d) => (d.id ? employees.filter((e) => e.department === d.name).length : loose.length) }, { label: 'Monthly pay cost', right: true, get: (d) => (run && d.id ? naira(cost(d.name)) : '—') },
      ]} />
      {editing && <DepartmentForm row={editing} employees={employees} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function DepartmentForm({ row, employees, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [name, setName] = useState(row.name || '')
  const [manager, setManager] = useState(row.manager_id || '')
  return (
    <Modal title={row.id ? row.name : 'Add department'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('save_department', { p_tenant_id: staff.tenant_id, p_id: row.id || null, p_name: name, p_manager: manager || null }))) onDone() }}>
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Led by"><Select value={manager} onChange={(e) => setManager(e.target.value)}><option value="">Nobody yet</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
        {row.id && !employees.some((e) => e.department === row.name) && <button type="button" disabled={busy} className="text-[13px] text-[var(--danger)] justify-self-start" onClick={async () => { if (await save(() => get(supabase.from('departments').delete().eq('id', row.id)))) onDone() }}>Remove department</button>}
      </form>
    </Modal>
  )
}
