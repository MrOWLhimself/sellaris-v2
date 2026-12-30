import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get } from '@/lib/api'
import { lockedBy } from '@/lib/plans'
import { hasTool } from '@/lib/tools'
import { can } from '@/lib/permissions'
import { submitAction, uploadPrivate } from '@/lib/actions'
import { today } from '@/lib/format'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Modal, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

// A new expense, or money of their own that someone wants back. preset fills it from a regular expense.
export function ExpenseForm({ preset, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const money = can(staff, 'finance')
  const byJob = money && hasTool(staff, 'jobs') && !lockedBy(staff, 'job_profit')
  const { busy, error, save } = useSave()
  const { data } = useLoad(async () => {
    const [categories, suppliers, jobs] = await Promise.all([
      get(supabase.from('expense_categories').select('id, name').eq('tenant_id', staff.tenant_id).order('name')),
      money ? get(supabase.from('suppliers').select('id, name').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name')) : [],
      byJob ? get(supabase.from('jobs').select('id, number, title').eq('tenant_id', staff.tenant_id).neq('status', 'cancelled').order('number', { ascending: false }).limit(100)) : [],
    ])
    return { categories, suppliers, jobs }
  }, [staff.tenant_id, money, byJob])
  const [f, setF] = useState({ category_id: '', supplier_id: '', job_id: '', amount: '', expense_date: today(), method: 'cash', description: '', own: !money, note: '', ...preset })
  const [file, setFile] = useState(null)
  const [newCategory, setNewCategory] = useState('')
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const { categories = [], suppliers = [], jobs = [] } = data || {}
  async function submit(e) {
    e.preventDefault()
    let done
    if (await save(async (key) => {
      let category = f.category_id || categories[0]?.id || null
      if (category === 'new') {
        category = (await get(supabase.from('expense_categories').insert({ tenant_id: staff.tenant_id, name: newCategory.trim() }).select('id').single())).id
        setF((x) => ({ ...x, category_id: category }))
      }
      const receipt_path = file ? await uploadPrivate(staff, 'claims', file) : null
      done = await submitAction(staff, 'expense', {
        category_id: category, supplier_id: f.supplier_id || null, ...(f.job_id ? { job_id: f.job_id } : {}), amount: Number(f.amount), expense_date: f.expense_date, method: f.method, description: f.description, branch_id: activeBranchId, receipt_path,
        ...(f.own ? { own_money: true } : {}), ...(preset?.recurring_id ? { recurring_id: preset.recurring_id, due: preset.due } : {}),
      }, f.note, key)
    })) onDone(done)
  }
  return (
    <Modal title={money ? 'Add expense' : 'Claim money back'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Category"><Select value={f.category_id || categories[0]?.id || ''} onChange={on('category_id')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}{money && <option value="new">+ New category</option>}</Select></Field>
        <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={f.amount} onChange={on('amount')} required /></Field>
        {f.category_id === 'new' && <Field label="New category" className="col-span-2"><Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required /></Field>}
        <Field label="Date"><Input type="date" max={today()} value={f.expense_date} onChange={on('expense_date')} required /></Field>
        {!f.own && <Field label="Paid by"><Select value={f.method} onChange={on('method')}><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="card">Card</option></Select></Field>}
        {suppliers.length > 0 && <Field label="Paid to"><Select value={f.supplier_id} onChange={on('supplier_id')}><option value="">Not a supplier</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        {jobs.length > 0 && <Field label="For a job" className="col-span-2"><Select value={f.job_id} onChange={on('job_id')}><option value="">No job</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.number}. {j.title}</option>)}</Select></Field>}
        <Field label="Details" className="col-span-2"><Input value={f.description} onChange={on('description')} placeholder={money ? 'Optional' : 'What was it for?'} required={!money} /></Field>
        <Field label="Photo or PDF of the receipt" className="col-span-2"><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files[0] || null)} className="text-[14px]" /></Field>
        {money && !preset?.recurring_id && <label className="col-span-2 text-[14px] flex gap-2 items-center"><input type="checkbox" checked={f.own} onChange={(e) => setF({ ...f, own: e.target.checked })} className="w-4 h-4 accent-[var(--brand)]" />I paid with my own money and want it back</label>}
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} label={money ? 'Save' : 'Send claim'} onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}
