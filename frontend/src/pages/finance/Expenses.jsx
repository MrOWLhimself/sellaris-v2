import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, updateRow } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Expenses() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [categories, expenses] = await Promise.all([
      get(supabase.from('expense_categories').select('id, name').eq('tenant_id', staff.tenant_id).order('name')),
      get(supabase.from('expenses').select('id, amount, description, expense_date, category_id, method, expense_categories(name)').eq('tenant_id', staff.tenant_id).order('expense_date', { ascending: false }).order('created_at', { ascending: false }).limit(200)),
    ])
    return { categories, expenses }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { categories = [], expenses = [] } = data || {}
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>Add expense</Button>}>
        Rent, power, repairs and other running costs. Stock goes in Inventory and wages in Staff, so nothing is counted twice. The latest 200 are shown.
      </PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={expenses} onRow={setEditing} empty="No expenses recorded yet." columns={[
        { label: 'Expense', get: (e) => e.expense_categories?.name || 'Other' },
        { label: 'Details', get: (e) => e.description || '—' },
        { label: 'Date', get: (e) => fmtDate(e.expense_date) },
        { label: 'Paid by', get: (e) => <span className="capitalize">{e.method}</span> },
        { label: 'Amount', right: true, get: (e) => naira(e.amount) },
      ]} />
      {editing && <ExpenseForm expense={editing} categories={categories} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function ExpenseForm({ expense, categories, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({
    category_id: expense.category_id || categories[0]?.id || '', amount: expense.amount || '', expense_date: expense.expense_date || today(), method: expense.method || 'cash', description: expense.description || '',
  })
  const [newCategory, setNewCategory] = useState('')
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const ok = await save(async () => {
      let category_id = f.category_id || null
      if (category_id === 'new') {
        category_id = (await get(supabase.from('expense_categories').insert({ tenant_id: staff.tenant_id, name: newCategory.trim() }).select('id').single())).id
        setF((x) => ({ ...x, category_id }))
      }
      const row = { ...f, category_id, amount: Number(f.amount) }
      if (expense.id) await updateRow('expenses', expense.id, row)
      else await get(supabase.from('expenses').insert({ ...row, tenant_id: staff.tenant_id, branch_id: activeBranchId, recorded_by: staff.id }))
    })
    if (ok) onDone()
  }
  async function remove() {
    if (!window.confirm('Delete this expense?')) return
    if (await save(async () => { if (!(await get(supabase.from('expenses').delete().eq('id', expense.id).select('id'))).length) throw new Error('Not deleted: you don’t have permission.') })) onDone()
  }
  return (
    <Modal title={expense.id ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Category"><Select value={f.category_id} onChange={on('category_id')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="new">+ New category</option></Select></Field>
        <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={f.amount} onChange={on('amount')} required /></Field>
        {f.category_id === 'new' && <Field label="New category" className="col-span-2"><Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required /></Field>}
        <Field label="Date"><Input type="date" max={today()} value={f.expense_date} onChange={on('expense_date')} required /></Field>
        <Field label="Paid by"><Select value={f.method} onChange={on('method')}><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="card">Card</option></Select></Field>
        <Field label="Details" className="col-span-2"><Input value={f.description} onChange={on('description')} placeholder="Optional" /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText>
          <SaveBar busy={busy} onCancel={onClose} />
          {expense.id && <button type="button" onClick={remove} className="text-[13px] text-[var(--danger)]">Delete expense</button>}</div>
      </form>
    </Modal>
  )
}
