import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { lockedBy } from '@/lib/plans'
import { fmtDate, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, useLoad, useSave } from '@/components/ui/Kit'
import { PlanNote } from '@/components/PlanGate'

const FROM = { invoice: 'Invoice, without VAT', quotation: 'Accepted quotation, without VAT', price: 'Agreed price' }
const KIND = { labour: 'Labour', material: 'Materials', other: 'Other', expense: 'Expense' }
const tone = (n) => (Number(n) < 0 ? 'text-[var(--danger)]' : '')

export function JobProfit() {
  const { staff } = useAuth()
  const locked = lockedBy(staff, 'job_profit')
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(() => (locked ? [] : rpc('job_profits', { p_tenant_id: staff.tenant_id })), [staff.tenant_id, locked])
  if (locked) return <PlanNote feature="job_profit" />
  if (loading) return <Loading />
  const now = data?.find((j) => j.id === open)
  return (
    <>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={data || []} onRow={(j) => setOpen(j.id)} empty="No jobs yet." columns={[
        { label: 'Job', get: (j) => <>{j.number}. {j.title}<Muted className="block">{j.customer}</Muted></> }, { label: 'Customer pays', right: true, get: (j) => (j.from_what ? naira(j.income) : 'No price yet') },
        { label: 'Costs', right: true, get: (j) => naira(Number(j.goods) + Number(j.expenses) + Number(j.own)) }, { label: 'Profit', right: true, get: (j) => (j.from_what ? <span className={`font-semibold ${tone(j.profit)}`}>{naira(j.profit)}</span> : '—') },
      ]} />
      {now && <One j={now} onClose={() => setOpen(null)} reload={reload} />}
    </>
  )
}

function One({ j, onClose, reload }) {
  const { data, error, reload: reloadLines } = useLoad(() => rpc('job_cost_lines', { p_job_id: j.id }), [j.id])
  const { busy, error: saveError, save } = useSave()
  const [f, setF] = useState({ kind: 'labour', what: '', amount: '' })
  const act = async (fn) => { if (await save(fn)) { await Promise.all([reload(), reloadLines()]); return true } return false }
  const row = (l, v, strong) => <div className={`flex justify-between gap-4 py-1.5 ${strong ? 'font-semibold text-[17px] border-t border-[var(--line-strong)] mt-1 pt-2.5' : ''}`}><span>{l}</span><span className={`tabular-nums ${strong ? tone(v) : ''}`}>{naira(v)}</span></div>
  return (
    <Modal title={`Job ${j.number}, ${j.title}`} onClose={onClose}>
      <div className="text-[14.5px] mb-6">
        {j.from_what ? row(FROM[j.from_what], j.income) : <p className="py-1.5">No price yet. Open the job and add the agreed price, or start the job from its quotation.</p>}
        {Number(j.goods) > 0 && row('Stock used on the invoice', -j.goods)}{Number(j.expenses) > 0 && row('Expenses for this job', -j.expenses)}{Number(j.own) > 0 && row('Costs you added', -j.own)}
        {row(Number(j.profit) < 0 ? 'Loss' : 'Profit', j.profit, true)}
        {j.shared > 1 && <Muted className="block mt-2">{j.shared} jobs share this {j.from_what}, so each counts an equal part.</Muted>}
      </div>
      <Heading>Costs</Heading>
      <ErrorText>{error || saveError}</ErrorText>
      {data?.length > 0 && <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[14.5px] mb-4">{data.map((c) => <li key={c.id} className="py-2.5 flex justify-between items-center gap-3"><span>{c.what}<Muted className="block">{KIND[c.kind]}, {fmtDate(c.day)}</Muted></span><span className="flex items-center gap-3 tabular-nums">{naira(c.amount)}{c.kind !== 'expense' && <button type="button" className="min-h-10 text-[14px] text-[var(--danger)]" disabled={busy} aria-label={`Remove ${c.what}`} onClick={() => act(() => rpc('remove_job_cost', { p_id: c.id }))}>Remove</button>}</span></li>)}</ul>}
      <form className="grid grid-cols-2 gap-3 p-4 rounded-[var(--radius)] bg-[var(--surface-2)]" onSubmit={async (e) => { e.preventDefault(); if (await act(() => rpc('add_job_cost', { p_job_id: j.id, p_kind: f.kind, p_what: f.what, p_amount: Number(f.amount) }))) setF({ ...f, what: '', amount: '' }) }}>
        <Field label="Kind of cost"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{['labour', 'material', 'other'].map((k) => <option key={k} value={k}>{KIND[k]}</option>)}</Select></Field>
        <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></Field>
        <Field label="What for?" className="col-span-2"><Input value={f.what} maxLength={160} onChange={(e) => setF({ ...f, what: e.target.value })} required placeholder="e.g. Tailor, two days" /></Field>
        <Button type="submit" variant="primary" className="col-span-2" disabled={busy}>Add cost</Button>
        <Muted className="col-span-2">For counting only: it does not touch your accounts. If you paid money out, record it in Finance, Expenses and choose this job there.</Muted>
      </form>
    </Modal>
  )
}
