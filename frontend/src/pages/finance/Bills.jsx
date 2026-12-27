import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Bills() {
  const { staff } = useAuth()
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(() => rpc('supplier_bills', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (loading) return <Loading />
  const left = (b) => b.amount - b.paid
  const owing = (data || []).filter((b) => left(b) > 0)
  return (
    <div>
      <PageIntro>Every delivery you receive in Inventory becomes a bill here. You owe suppliers {naira(owing.reduce((s, b) => s + left(b), 0))}.</PageIntro>
      <label className="text-[14px] flex gap-2 items-center mb-4"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="w-4 h-4 accent-[var(--violet)]" />Show paid bills too</label>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={all ? data || [] : owing} onRow={setOpen} empty="Nothing to pay." columns={[
        { label: 'Supplier', get: (b) => b.supplier }, { label: 'Received', get: (b) => fmtDate(b.received) }, { label: 'Bill number', get: (b) => b.bill_no || '—' },
        { label: 'Pay by', get: (b) => (b.due_date ? <span className="flex gap-2 items-center">{fmtDate(b.due_date)}{left(b) > 0 && b.due_date < today() && <Badge tone="danger">Overdue</Badge>}</span> : '—') },
        { label: 'Bill', right: true, get: (b) => naira(b.amount) }, { label: 'Left to pay', right: true, get: (b) => (left(b) > 0 ? naira(left(b)) : <Badge tone="success">Paid</Badge>) },
      ]} />
      {open && <BillForm bill={open} left={left(open)} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}
    </div>
  )
}

function BillForm({ bill, left, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [d, setD] = useState({ no: bill.bill_no || '', due: bill.due_date || '' })
  const [p, setP] = useState({ amount: left, method: 'transfer', day: today(), note: '' })
  const details = async (e) => { e.preventDefault(); if (await save(() => rpc('set_bill_details', { p_grn_id: bill.id, p_bill_no: d.no, p_due: d.due || null }))) onDone() }
  const pay = async (e) => { e.preventDefault(); if (await save((p_key) => rpc('pay_supplier_bill', { p_grn_id: bill.id, p_amount: Number(p.amount), p_method: p.method, p_paid_on: p.day, p_note: p.note, p_key }))) onDone() }
  return (
    <Modal title={`${bill.supplier}, ${naira(bill.amount)}`} onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      {left > 0 && (
        <form onSubmit={pay} className="grid grid-cols-2 gap-4 mb-7">
          <Field label="Amount paid" hint={`${naira(left)} left`}><Input type="number" min="0.01" step="0.01" max={left} value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} required /></Field>
          <Field label="Paid by"><Select value={p.method} onChange={(e) => setP({ ...p, method: e.target.value })}><option value="transfer">Transfer</option><option value="cash">Cash</option><option value="card">Card</option></Select></Field>
          <Field label="Date"><Input type="date" max={today()} value={p.day} onChange={(e) => setP({ ...p, day: e.target.value })} required /></Field>
          <Field label="Note"><Input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="Optional" /></Field>
          <div className="col-span-2 -mt-3"><SaveBar busy={busy} label="Record payment" /></div>
        </form>
      )}
      <form onSubmit={details} className="grid grid-cols-2 gap-4">
        <Field label="Supplier's bill number"><Input value={d.no} onChange={(e) => setD({ ...d, no: e.target.value })} /></Field>
        <Field label="Pay by"><Input type="date" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} /></Field>
        <div className="col-span-2 -mt-3"><SaveBar busy={busy} label="Save details" /></div>
      </form>
    </Modal>
  )
}
