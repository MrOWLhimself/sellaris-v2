import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, rpc, stockable } from '@/lib/api'
import { can } from '@/lib/permissions'
import { openPrivate, submitAction, WAITING } from '@/lib/actions'
import { fmtTime, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { ExpenseForm } from '@/components/ExpenseForm'
import { BLANK_LINE, goodLines, ItemLines } from '@/components/ItemLines'

export const KINDS = { expense: 'Expense', purchase: 'Purchase', refund: 'Refund', void: 'Void', discount: 'Discount', stock: 'Stock change', leave: 'Leave' }
const STATUS = { pending: ['Waiting', 'warning'], approved: ['Approved', 'success'], declined: ['Declined', 'danger'], cancelled: ['Cancelled', 'neutral'] }
const size = (a) => (a.kind === 'leave' ? `${Number(a.amount)} days` : naira(a.amount))

export default function Approvals() {
  const { staff } = useAuth()
  const [open, setOpen] = useState(null)
  const [asking, setAsking] = useState(null)
  const [said, setSaid] = useState(null)
  const { data, error, loading, reload } = useLoad(() => rpc('list_approvals', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (loading) return <Loading />
  const rows = data || []
  const todo = rows.filter((a) => a.can_decide && !a.is_mine)
  const rest = rows.filter((a) => !todo.includes(a))
  const canBuy = can(staff, 'sales') || can(staff, 'inventory')
  const columns = [
    { label: 'Request', get: (a) => <>{a.title}<Muted className="block font-normal">{KINDS[a.kind]}, {a.by_name}, {fmtTime(a.created_at)}</Muted></> },
    { label: 'Status', get: (a) => <><Badge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</Badge>{a.status === 'pending' && a.of_steps > 1 && <Muted className="block mt-1">Step {a.step} of {a.of_steps}{a.waiting_for ? `, ${a.waiting_for}` : ''}</Muted>}</> },
    { label: 'Amount', right: true, get: size },
  ]
  const done = (now) => { setAsking(null); setSaid(now ? 'Saved.' : WAITING); reload() }
  return (
    <div>
      <PageIntro title="Approvals" action={<div className="flex gap-2"><Button onClick={() => setAsking('expense')}>{can(staff, 'finance') ? 'Add expense' : 'Claim money back'}</Button>{canBuy && <Button variant="primary" onClick={() => setAsking('purchase')}>Ask to buy stock</Button>}</div>}>
        Requests that need a yes before they happen. Nothing changes in your records until one is approved.
      </PageIntro>
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      {todo.length > 0 && <div className="mb-7"><Heading>Waiting for you</Heading><DataTable rows={todo} onRow={setOpen} empty="" columns={columns} /></div>}
      <Heading>{todo.length ? 'Everything else' : 'All requests'}</Heading>
      <DataTable rows={rest} onRow={setOpen} empty="No requests yet." columns={columns} />
      {open && <Request a={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}
      {asking === 'expense' && <ExpenseForm onClose={() => setAsking(null)} onDone={done} />}
      {asking === 'purchase' && <PurchaseForm onClose={() => setAsking(null)} onDone={done} />}
    </div>
  )
}

function Request({ a, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [note, setNote] = useState('')
  const decide = async (yes) => { if (await save(() => rpc('decide_approval', { p_id: a.id, p_approve: yes, p_note: note }))) onDone() }
  return (
    <Modal title={a.title} onClose={onClose}>
      <div className="flex justify-between items-start mb-4"><div className="text-[22px] font-medium">{size(a)}</div><Badge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</Badge></div>
      <p className="text-[14px] mb-1">{a.by_name} asked on {fmtTime(a.created_at)}.</p>
      {(a.note || a.reason) && <p className="text-[14px] mb-1">“{a.note || a.reason}”</p>}
      {a.receipt_path && <button className="text-[14px] text-[var(--brand)] mb-2" onClick={() => save(() => openPrivate(a.receipt_path))}>Open the receipt</button>}
      {a.history.length > 0 && <ul className="mt-3 text-[14px] divide-y divide-[var(--line)] border-y border-[var(--line)]">{a.history.map((h, i) => <li key={i} className="py-2">{h.name} {h.approved ? 'approved' : 'declined'} on {fmtTime(h.at)}{h.note && <Muted className="block">“{h.note}”</Muted>}</li>)}</ul>}
      <div className="mt-4"><ErrorText>{error}</ErrorText></div>
      {a.can_decide ? (
        <>
          <Field label="Note to them"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></Field>
          <div className="flex gap-2 justify-end mt-5"><Button disabled={busy} onClick={() => decide(false)}>Decline</Button><Button variant="primary" disabled={busy} onClick={() => decide(true)}>{busy ? 'Saving…' : 'Approve'}</Button></div>
        </>
      ) : a.is_mine && a.status === 'pending' && <Button disabled={busy} onClick={async () => { if (await save(() => rpc('cancel_approval', { p_id: a.id }))) onDone() }}>Cancel my request</Button>}
    </Modal>
  )
}

export function PurchaseForm({ start, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, setError, save } = useSave()
  const [supplier, setSupplier] = useState('')
  const [lines, setLines] = useState(start?.length ? start : [{ ...BLANK_LINE }])
  const [note, setNote] = useState('')
  const { data } = useLoad(async () => {
    const [suppliers, items, stores, units] = await Promise.all([
      get(supabase.from('suppliers').select('id, name').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name')),
      getAll(() => supabase.from('items').select('id, name, parent_item_id, archived_at').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name').order('id')),
      get(supabase.from('branches').select('id').eq('tenant_id', staff.tenant_id).eq('is_warehouse', true).is('archived_at', null).limit(1)),
      getAll(() => supabase.from('item_units').select('id, item_id, name, size').eq('tenant_id', staff.tenant_id).order('size').order('id')),
    ])
    return { suppliers, units, items: stockable(items), store: stores[0]?.id || activeBranchId }
  }, [staff.tenant_id])
  const direct = can(staff, 'inventory')
  async function submit(e) {
    e.preventDefault()
    const good = goodLines(lines)
    if (!good.length) { setError('Add at least one item and how many.'); return }
    let done
    if (await save(async (key) => { done = await submitAction(staff, 'purchase', { branch_id: data.store, supplier_id: supplier || null, note, lines: good }, note, key) })) onDone(done)
  }
  return (
    <Modal title={direct ? 'New purchase order' : 'Ask to buy stock'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Supplier"><Select value={supplier} onChange={(e) => setSupplier(e.target.value)}><option value="">No supplier selected</option>{data?.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <ItemLines items={data?.items || []} units={data?.units} lines={lines} setLines={setLines} />
        <Muted>Leave the cost empty to use what you usually pay.</Muted>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={direct ? 'Optional' : 'Why is it needed?'} /></Field>
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} disabled={!data} label={direct ? 'Save order' : 'Send request'} onCancel={onClose} />
      </form>
    </Modal>
  )
}
