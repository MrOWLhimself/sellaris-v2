import { useState } from 'react'
import { Paperclip } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, rpc, updateRow } from '@/lib/api'
import { openPrivate, uploadPrivate, WAITING } from '@/lib/actions'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, Panel, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { ExpenseForm } from '@/components/ExpenseForm'

const EVERY = { week: 'Every week', month: 'Every month', quarter: 'Every three months', year: 'Every year' }

export default function Expenses() {
  const { staff } = useAuth()
  const [adding, setAdding] = useState(null)
  const [editing, setEditing] = useState(null)
  const [regular, setRegular] = useState(null)
  const [said, setSaid] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const t = staff.tenant_id
    const [categories, expenses, repeats, owed] = await Promise.all([
      get(supabase.from('expense_categories').select('id, name').eq('tenant_id', t).order('name')),
      get(supabase.from('expenses').select('*, expense_categories(name), suppliers(name), jobs(number, title), claimant:staff!expenses_paid_by_staff_fkey(name)').eq('tenant_id', t).order('expense_date', { ascending: false }).order('created_at', { ascending: false }).limit(200)),
      get(supabase.from('recurring_expenses').select('*').eq('tenant_id', t).order('next_on')),
      get(supabase.from('expenses').select('id, amount').eq('tenant_id', t).not('paid_by_staff', 'is', null).is('repaid_on', null)),
    ])
    return { categories, expenses, repeats, owed }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { categories = [], expenses = [], repeats = [], owed = [] } = data || {}
  const due = repeats.filter((r) => r.active && r.next_on <= today())
  const close = () => { setAdding(null); setEditing(null); setRegular(null); reload() }
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => { setSaid(null); setAdding({}) }}>Add expense</Button>}>
        Rent, power, repairs and other running costs. Stock goes in Inventory and wages in Staff, so nothing is counted twice. The latest 200 are shown.
      </PageIntro>
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      {due.length > 0 && <div className="mb-7"><Heading>Due now</Heading><Panel className="divide-y divide-[var(--line)]">{due.map((r) => (
        <div key={r.id} className="p-4 flex justify-between items-center gap-3 text-[14px]"><span><span className="font-medium">{r.description}</span><Muted className="block">Due {fmtDate(r.next_on)}</Muted></span>
          <span className="flex items-center gap-3">{naira(r.amount)}<Button size="sm" onClick={() => setAdding({ category_id: r.category_id || '', amount: r.amount, method: r.method, description: r.description, recurring_id: r.id, due: r.next_on, expense_date: today() })}>Record payment</Button></span></div>))}</Panel></div>}
      {owed.length > 0 && <p className="text-[14px] mb-4">You owe staff {naira(owed.reduce((s, e) => s + Number(e.amount), 0))} for things they paid for. Open an expense marked “Owed to” to pay it back.</p>}
      <DataTable rows={expenses} onRow={setEditing} empty="No expenses recorded yet." columns={[
        { label: 'Expense', get: (e) => e.expense_categories?.name || 'Other' },
        { label: 'Details', get: (e) => <>{e.description || '—'}{e.suppliers && <Muted className="block">{e.suppliers.name}</Muted>}{e.jobs && <Muted className="block">Job {e.jobs.number}, {e.jobs.title}</Muted>}</> },
        { label: 'Receipt', get: (e) => (e.receipt_path ? <span className="inline-flex items-center gap-1.5 text-[14px]"><Paperclip size={15} aria-hidden="true" />Attached</span> : <Muted>None</Muted>) },
        { label: 'Date', get: (e) => fmtDate(e.expense_date) },
        { label: 'Paid by', get: (e) => (e.paid_by_staff ? <Badge tone={e.repaid_on ? 'success' : 'warning'}>{e.repaid_on ? `Paid back to ${e.claimant?.name}` : `Owed to ${e.claimant?.name}`}</Badge> : <span className="capitalize">{e.method}</span>) },
        { label: 'Amount', right: true, get: (e) => naira(e.amount) },
      ]} />
      <div className="flex justify-between items-center mt-8 mb-3"><Heading className="mb-0!">Regular expenses</Heading><Button size="sm" onClick={() => setRegular({})}>Add regular expense</Button></div>
      <DataTable rows={repeats} onRow={setRegular} empty="Add rent, internet and other bills that repeat. Sellaris reminds you when each one is due." columns={[
        { label: 'What', get: (r) => r.description }, { label: 'How often', get: (r) => (r.active ? EVERY[r.every] : 'Stopped') }, { label: 'Next', get: (r) => (r.active ? fmtDate(r.next_on) : '—') }, { label: 'Amount', right: true, get: (r) => naira(r.amount) },
      ]} />
      {adding && <ExpenseForm preset={adding} onClose={() => setAdding(null)} onDone={(now) => { setSaid(now ? null : WAITING); close() }} />}
      {editing && <EditExpense expense={editing} categories={categories} onClose={() => setEditing(null)} onDone={close} />}
      {regular && <RegularForm row={regular} categories={categories} onClose={() => setRegular(null)} onDone={close} />}
    </div>
  )
}

function RegularForm({ row, categories, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ description: row.description || '', amount: row.amount || '', every: row.every || 'month', next_on: row.next_on || today(), category_id: row.category_id || categories[0]?.id || '', method: row.method || 'transfer', active: row.active ?? true })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const values = { ...f, amount: Number(f.amount), category_id: f.category_id || null }
    if (await save(() => (row.id ? updateRow('recurring_expenses', row.id, values) : get(supabase.from('recurring_expenses').insert({ ...values, tenant_id: staff.tenant_id, branch_id: activeBranchId }))))) onDone()
  }
  return (
    <Modal title={row.id ? row.description : 'Add regular expense'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="What is it?" className="col-span-2"><Input value={f.description} onChange={on('description')} placeholder="e.g. Shop rent" required /></Field>
        <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={f.amount} onChange={on('amount')} required /></Field>
        <Field label="How often"><Select value={f.every} onChange={on('every')}>{Object.entries(EVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Next due"><Input type="date" value={f.next_on} onChange={on('next_on')} required /></Field>
        <Field label="Paid by"><Select value={f.method} onChange={on('method')}><option value="transfer">Transfer</option><option value="cash">Cash</option><option value="card">Card</option></Select></Field>
        <Field label="Category" className="col-span-2"><Select value={f.category_id} onChange={on('category_id')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        {row.id && <div className="col-span-2"><ToggleRow title="Still paying this" checked={f.active} onChange={(v) => setF({ ...f, active: v })} /></div>}
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

function Claim({ expense, onDone }) {
  const { busy, error, save } = useSave()
  const who = expense.claimant?.name
  if (expense.repaid_on) return <p className="col-span-2 text-[14px]">Paid back to {who} on {fmtDate(expense.repaid_on)}.</p>
  const pay = async (method) => { if (await save(() => rpc('repay_expense', { p_id: expense.id, p_method: method }))) onDone() }
  return (
    <div className="col-span-2 p-4 bg-[var(--surface-2)] rounded-[var(--radius)]">
      <p className="text-[14px] mb-3">{who} paid this with their own money. Record it once you have paid them back.</p>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2"><Button type="button" size="sm" disabled={busy} onClick={() => pay('transfer')}>Paid back by transfer</Button><Button type="button" size="sm" disabled={busy} onClick={() => pay('cash')}>Paid back in cash</Button></div>
    </div>
  )
}

function EditExpense({ expense, categories, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({
    category_id: expense.category_id || categories[0]?.id || '', amount: expense.amount || '', expense_date: expense.expense_date || today(), method: expense.method || 'cash', description: expense.description || '',
  })
  const [newCategory, setNewCategory] = useState('')
  const [file, setFile] = useState(null)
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
      if (file) row.receipt_path = await uploadPrivate(staff, 'claims', file)
      await updateRow('expenses', expense.id, row)
    })
    if (ok) onDone()
  }
  async function remove() {
    if (!window.confirm('Delete this expense?')) return
    if (await save(async () => { if (!(await get(supabase.from('expenses').delete().eq('id', expense.id).select('id'))).length) throw new Error('Not deleted: you don’t have permission.') })) onDone()
  }
  return (
    <Modal title="Edit expense" onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        {expense.paid_by_staff && <Claim expense={expense} onDone={onDone} />}
        {expense.receipt_path && <button type="button" className="col-span-2 text-left text-[14px] text-[var(--brand)]" onClick={() => save(() => openPrivate(expense.receipt_path))}>Open the receipt</button>}
        <Field label="Category"><Select value={f.category_id} onChange={on('category_id')}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="new">+ New category</option></Select></Field>
        <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={f.amount} onChange={on('amount')} required /></Field>
        {f.category_id === 'new' && <Field label="New category" className="col-span-2"><Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required /></Field>}
        <Field label="Date"><Input type="date" max={today()} value={f.expense_date} onChange={on('expense_date')} required /></Field>
        {!expense.paid_by_staff && <Field label="Paid by"><Select value={f.method} onChange={on('method')}><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="card">Card</option></Select></Field>}
        <Field label="Details" className="col-span-2"><Input value={f.description} onChange={on('description')} placeholder="Optional" /></Field>
        {!expense.receipt_path && <Field label="Photo or PDF of the receipt" className="col-span-2" hint="Once it is saved it stays with this expense."><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files[0] || null)} className="text-[14px]" /></Field>}
        <div className="col-span-2"><ErrorText>{error}</ErrorText>
          <SaveBar busy={busy} onCancel={onClose} />
          {!expense.repaid_on && <button type="button" onClick={remove} className="text-[14px] text-[var(--danger)]">Delete expense</button>}</div>
      </form>
    </Modal>
  )
}
