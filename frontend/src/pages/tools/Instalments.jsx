import { useState } from 'react'
import { Check } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { addDays, fmtDate, naira, today, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Select } from '@/components/ui/Input'
import { MetricCard } from '@/components/ui/Card'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, SaveBar, Stage, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { linkButton } from '@/components/ShareLink'

const STATE = { late: ['Late', 'danger'], on_time: ['On time', 'success'], collect: ['Paid, waiting to be collected', 'info'], done: ['Finished', 'neutral'], ended: ['Cancelled', 'neutral'] }
const EVERY = { week: 'every week', fortnight: 'every two weeks', month: 'every month' }
const nice = (n) => Math.round(Number(n) * 100) / 100

export default function Instalments() {
  const { staff } = useAuth()
  const [tab, setTab] = useState('now')
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(() => rpc('plan_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const live = (data || []).filter((p) => !['done', 'ended'].includes(p.state)); const old = (data || []).filter((p) => ['done', 'ended'].includes(p.state))
  const sum = (f) => live.reduce((s, p) => s + f(p), 0)
  const plan = data?.find((p) => p.id === open)
  return (
    <div>
      <Stage title="Paying in parts" note="Who is paying bit by bit, what comes next and who is late. To start one, open a receipt and choose “Pay in parts”." />
      <ErrorText>{error}</ErrorText>
      {loading && !data ? <Loading /> : data && <>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 mb-6"><MetricCard label="Still to come" value={naira(sum((p) => nice(p.total - p.paid)))} /><MetricCard label="Late now" value={naira(sum((p) => Number(p.late)))} /><MetricCard label="People paying" value={live.filter((p) => p.state !== 'collect').length} /></div>
        <div className="flex gap-2 mb-4">{[['now', 'Being paid'], ['old', 'Finished']].map(([k, l]) => <Button key={k} aria-pressed={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => setTab(k)}>{l}</Button>)}</div>
        <DataTable rows={tab === 'now' ? live : old} onRow={(p) => setOpen(p.id)} empty={tab === 'now' ? 'Nobody is paying in parts now.' : 'Nothing finished yet.'} columns={[
          { label: 'Customer', get: (p) => <>{p.customer}<Muted className="block max-w-[260px] truncate font-normal">{p.what}</Muted></> }, { label: 'Status', get: (p) => (p.waiting > 0 ? <Badge tone="warning">Payment to confirm</Badge> : <Badge tone={STATE[p.state][1]}>{STATE[p.state][0]}</Badge>) },
          { label: 'Next payment', get: (p) => (p.next_on && !p.ended_at ? fmtDate(p.next_on) : '') }, { label: 'Late', right: true, get: (p) => (p.state === 'late' ? naira(p.late) : '') }, { label: 'Paid', right: true, get: (p) => naira(p.paid) }, { label: 'Total', right: true, get: (p) => naira(p.total) },
        ]} /></>}
      {plan && <Plan p={plan} onClose={() => setOpen(null)} reload={reload} />}
    </div>)
}

export function PartsList({ parts: list, paid }) {
  // A receipt knows only the total paid, so it is spread over the parts, oldest first.
  const parts = paid == null ? list : list.map((x, i) => ({ ...x, paid: Math.max(0, Math.min(x.amount, paid - list.slice(0, i).reduce((s, y) => s + Number(y.amount), 0))) }))
  const late = (x) => x.due_on < today() && Number(x.paid) < Number(x.amount)
  return <ol className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[15px]">{parts.map((x, i) => { const full = Number(x.paid) >= Number(x.amount); return <li key={x.n} className="py-2.5 flex items-center gap-3"><span className={`w-7 h-7 shrink-0 rounded-full grid place-items-center text-[13px] ${full ? 'bg-[var(--brand)] text-white' : `border-2 ${late(x) ? 'border-[var(--danger)] text-[var(--danger)]' : 'border-[var(--line-strong)]'}`}`}>{full ? <Check size={15} strokeWidth={3} aria-label="Paid" /> : i + 1}</span><span className="flex-1">{fmtDate(x.due_on)}{late(x) && <span className="ml-2 text-[var(--danger)]">late</span>}{!full && Number(x.paid) > 0 && <Muted className="block">{naira(x.paid)} of it paid</Muted>}</span><span className="tabular-nums">{naira(x.amount)}</span></li> })}</ol>
}

function Plan({ p, onClose, reload }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [receipt, setReceipt] = useState(false)
  const [ending, setEnding] = useState(null)
  const left = nice(p.total - p.paid); const [state, tone] = STATE[p.state]
  const run = async (fn) => { if (await save(fn)) { setEnding(null); reload() } }
  const words = p.state === 'late' ? `Hello ${p.customer}, a reminder from ${staff.businessName}. ${naira(p.late)} of your payment plan is due now. You have paid ${naira(p.paid)} of ${naira(p.total)}. Thank you.` : `Hello ${p.customer}, from ${staff.businessName}. Your next payment is on ${fmtDate(p.next_on)}. You have paid ${naira(p.paid)} of ${naira(p.total)}. Thank you.`
  return (
    <Modal title={p.customer} onClose={onClose}>
      <div className="flex justify-between items-start gap-3 mb-4"><p className="text-[15px]">{p.what}<Muted className="block">Pays {EVERY[p.every]}. {p.held ? (p.handed_at ? `Collected on ${fmtDate(p.handed_at)}.` : 'You keep the goods until it is all paid.') : 'They already have the goods.'}</Muted></p><Badge tone={tone}>{state}</Badge></div>
      <div className="h-3 rounded-full bg-[var(--surface-3)] overflow-hidden" role="img" aria-label={`${naira(p.paid)} of ${naira(p.total)} paid`}><span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${Math.min(100, (p.paid / p.total) * 100)}%` }} /></div>
      <div className="flex justify-between text-[15px] mt-2 mb-5"><span>Paid {naira(p.paid)}</span><b>{left > 0 ? `${naira(left)} left` : 'All paid'}</b></div>
      {p.waiting > 0 && <div className="mb-5 p-4 rounded-[var(--radius)] bg-[var(--surface-3)] text-[15px]"><p className="mb-3">{naira(p.waiting)} was taken and is waiting for a manager to confirm it. It counts here once they do.</p><Button size="sm" onClick={() => setReceipt(true)}>Open receipt to confirm</Button></div>}
      <PartsList parts={p.parts} />
      {p.ended_at && <p className="text-[15px] mt-4">Cancelled on {fmtDate(p.ended_at)}. {p.end_reason}</p>}
      <div className="mt-4"><ErrorText>{error}</ErrorText></div>
      {!ending && <div className="flex flex-wrap gap-2">{!p.ended_at && left > 0 && <Button size="sm" variant="primary" onClick={() => setReceipt(true)}>Take a payment</Button>}{p.state === 'collect' && <Button size="sm" variant="primary" disabled={busy} onClick={() => run(() => rpc('plan_hand_over', { p_id: p.id }))}>They collected it</Button>}{!p.ended_at && left > 0 && !(p.waiting > 0) && p.phone && <a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(p.phone, words)}>Remind on WhatsApp</a>}{(p.ended_at || left <= 0) && <Button size="sm" onClick={() => setReceipt(true)}>Open receipt</Button>}{!p.ended_at && left > 0 && !(p.waiting > 0) && can(staff, 'finance') && <Button size="sm" variant="ghost" onClick={() => setEnding({ back: String(p.paid), method: 'cash', reason: '', returned: true })}>Cancel the plan</Button>}</div>}
      {ending && <form className="p-4 rounded-[var(--radius)] bg-[var(--surface-2)] grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => rpc('plan_end', { p_id: p.id, p_give_back: Number(ending.back), p_method: ending.method, p_reason: ending.reason, p_returned: ending.returned })) }}>
        <div className="grid grid-cols-2 gap-3"><Field label="Money to give back" hint={`They paid ${naira(p.paid)}. What you keep stays as a sale.`}><Input type="number" min="0" max={Number(p.paid)} step="0.01" value={ending.back} onChange={(e) => setEnding({ ...ending, back: e.target.value })} required /></Field><Field label="Given back by"><Select value={ending.method} onChange={(e) => setEnding({ ...ending, method: e.target.value })}><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="wallet">Their wallet</option></Select></Field></div>
        <Field label="Reason"><Input value={ending.reason} maxLength={200} onChange={(e) => setEnding({ ...ending, reason: e.target.value })} required placeholder="e.g. They changed their mind" /></Field>
        <ToggleRow title="The goods are back in stock" desc="Turn off if they kept them." checked={ending.returned} onChange={(returned) => setEnding({ ...ending, returned })} />
        <SaveBar busy={busy} danger label="Cancel the plan" onCancel={() => setEnding(null)} /></form>}
      {receipt && <ReceiptSheet orderId={p.order_id} onClose={() => { setReceipt(false); reload() }} />}
    </Modal>)
}

// Splits what is left of one receipt. Whole naira each time, and the last payment takes the remainder, as the database does.
export function PlanForm({ r, left, methods, busy, onSave, onCancel }) {
  const [who, setWho] = useState(r.customer?.id ? r.customer : null)
  const [f, setF] = useState({ first: String(Math.ceil((left * 0.3) / 100) * 100), method: methods[0], count: 3, every: 'month', start_on: addDays(today(), 30), held: false })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const every = (v) => setF({ ...f, every: v, start_on: addDays(today(), { week: 7, fortnight: 14, month: 30 }[v]) })
  const n = Number(f.count) || 0; const rest = nice(left - (Number(f.first) || 0)); const each = Math.ceil(rest / n); const last = nice(rest - each * (n - 1))
  const good = who && n >= 1 && n <= 24 && rest > 0 && last > 0
  return (
    <form className="mt-3 p-4 bg-[var(--surface-2)] rounded-[var(--radius)] grid gap-3.5" onSubmit={(e) => { e.preventDefault(); if (good) onSave(who.id, { ...f, first: Number(f.first) || 0, count: n }) }}>
      <CustomerPicker value={who} onChange={setWho} />
      <div className="grid grid-cols-2 gap-3"><Field label="Pays now"><Input type="number" min="0" max={left} step="0.01" value={f.first} onChange={set('first')} required /></Field><Field label="Paid by"><Select value={f.method} onChange={set('method')} className="capitalize">{methods.map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Then how many payments"><Input type="number" min="1" max="24" value={f.count} onChange={set('count')} required /></Field><Field label="How often"><Select value={f.every} onChange={(e) => every(e.target.value)}><option value="week">Every week</option><option value="fortnight">Every two weeks</option><option value="month">Every month</option></Select></Field>
        <Field label="Next payment on" className="col-span-2"><Input type="date" min={addDays(today(), 1)} max={addDays(today(), 92)} value={f.start_on} onChange={set('start_on')} required /></Field></div>
      <ToggleRow title="Keep the goods until it is all paid" desc="Turn off if they take them today." checked={f.held} onChange={(held) => setF({ ...f, held })} />
      {n > 0 && rest > 0 && <p className="text-[15px]">{last <= 0 ? 'That is too many payments for this amount.' : n === 1 ? `Then one payment of ${naira(rest)}.` : last === each ? `Then ${n} payments of ${naira(each)}.` : `Then ${n - 1} ${n === 2 ? 'payment' : 'payments'} of ${naira(each)} and a last one of ${naira(last)}.`}</p>}
      <SaveBar busy={busy} disabled={!good} label="Start the plan" onCancel={onCancel} />
    </form>)
}
