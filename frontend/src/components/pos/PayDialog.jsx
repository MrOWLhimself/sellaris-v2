import { useState } from 'react'
import { naira } from '@/lib/format'
import { TipField, takesTip } from '@/components/OrderNotes'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Modal, Muted } from '@/components/ui/Kit'
import { PayExtras } from '@/components/ReceiptSheet'

// Takes one or several payments for a new sale. Cash works out the change.
export function PayDialog({ total, methods: usual, bank, customer, pointValue, online, giftCards, tips, busy, error, onPay, onClose }) {
  const wallet = online ? Number(customer?.wallet || 0) : 0
  const methods = [...usual, ...(wallet > 0 ? ['wallet'] : []), ...(giftCards && online ? ['gift card'] : [])]
  const [rows, setRows] = useState([{ method: methods[0], amount: '' }])
  const [points, setPoints] = useState('')
  const canUsePoints = online && customer?.points > 0 && pointValue > 0
  const pointsOff = canUsePoints ? Math.round(Number(points || 0) * pointValue * 100) / 100 : 0
  const due = Math.max(total - pointsOff, 0)

  // A blank amount on a single payment means "the exact amount".
  const typed = rows.map((r) => (r.amount === '' && rows.length === 1 ? due : Number(r.amount) || 0))
  const given = typed.reduce((s, n) => s + n, 0)
  const cashAt = rows.findIndex((r) => r.method === 'cash')
  const over = Math.round((given - due) * 100) / 100
  const change = over > 0 && cashAt >= 0 && typed[cashAt] >= over ? over : 0
  const tooMuch = (over > 0 && !change) || pointsOff > total
  const left = Math.max(Math.round((due - given) * 100) / 100, 0)

  const set = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  function submit(e) {
    e.preventDefault()
    const payments = rows.map((r, i) => ({ method: r.method, amount: Math.round((typed[i] - (i === cashAt ? change : 0)) * 100) / 100, ...(r.reference ? { reference: r.reference } : {}), ...(tips && takesTip(r.method) && Number(r.tip) > 0 ? { tip: Number(r.tip) } : {}) })).filter((p) => p.amount > 0)
    onPay({ payments, points: pointsOff > 0 ? Number(points) : 0, change })
  }
  const notes = [...new Set([500, 1000, 5000, 10000].map((n) => Math.ceil(due / n) * n))].filter((n) => n > due).slice(0, 3)

  return (
    <Modal title={`Take ${naira(total)}`} onClose={onClose}>
      <form onSubmit={submit}>
        {canUsePoints && (
          <Field className="mb-4" label={`Points to spend (${customer.name} has ${Number(customer.points)})`} hint={`Each point is worth ${naira(pointValue)}`}>
            <Input type="number" min="0" step="1" max={Math.min(customer.points, Math.floor(total / pointValue))} value={points} onChange={(e) => setPoints(e.target.value)} placeholder="0" />
          </Field>
        )}
        {rows.map((r, i) => (
          <div key={i} className="mb-3"><div className="flex gap-2 items-end">
            <Field label="Paid by" className="flex-1"><Select value={r.method} onChange={(e) => set(i, { method: e.target.value, reference: '', ...(e.target.value === 'wallet' && wallet < due ? { amount: String(wallet) } : {}) })} className="capitalize h-12">{methods.map((m) => <option key={m} value={m}>{m}</option>)}</Select></Field>
            <Field label={r.method === 'cash' ? 'Cash given' : 'Amount'} className="flex-1"><Input type="number" min="0" step="any" inputMode="decimal" className="h-12" value={r.amount} placeholder={rows.length === 1 ? String(due) : '0'} onChange={(e) => set(i, { amount: e.target.value })} /></Field>
            {rows.length > 1 && <Button type="button" variant="ghost" className="h-12" aria-label="Remove this payment" onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</Button>}
          </div><PayExtras method={r.method} bank={bank} wallet={wallet} reference={r.reference || ''} onReference={(v) => set(i, { reference: v })} onBalance={(left) => set(i, { amount: String(Math.min(left, Math.max(due - typed.reduce((s, n, j) => (j === i ? s : s + n), 0), 0))) })} />{tips && takesTip(r.method) && <div className="mt-3"><TipField value={r.tip || ''} onChange={(v) => set(i, { tip: v })} amount={typed[i]} /></div>}</div>
        ))}
        {rows.length === 1 && rows[0].method === 'cash' && notes.length > 0 && (
          <div className="flex gap-2 mb-3">{notes.map((n) => <Button key={n} type="button" size="sm" onClick={() => set(0, { amount: String(n) })}>{naira(n)}</Button>)}</div>
        )}
        <button type="button" className="text-[14px] text-[var(--brand)] mb-4" onClick={() => setRows([...rows.map((r, i) => ({ ...r, amount: String(typed[i] || '') })), { method: methods.find((m) => !rows.some((r) => r.method === m)) || methods[0], amount: '' }])}>+ Split between payment types</button>

        {change > 0 && <p className="flex justify-between items-baseline text-[20px] font-medium mb-3"><span>Change to give</span><span>{naira(change)}</span></p>}
        {left > 0 && <p className="text-[14px] text-[var(--warning)] mb-3">{naira(left)} will stay unpaid on this ticket.</p>}
        {tooMuch && <p className="text-[14px] text-[var(--danger)] mb-3">That is {naira(pointsOff > total ? pointsOff - total : over)} more than the total.</p>}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy || tooMuch || rows.some((r) => r.method === 'gift card' && !r.reference) || (given <= 0 && pointsOff <= 0 && total > 0)}>{busy ? 'Saving…' : 'Complete sale'}</Button>
        {!online && <Muted className="block mt-3">You are offline. The sale is kept on this device and sent when the internet returns.</Muted>}
      </form>
    </Modal>
  )
}
