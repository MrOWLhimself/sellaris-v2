import { useState } from 'react'
import { rpc } from '@/lib/api'
import { deviceKey, methodName } from '@/lib/floor'
import { naira } from '@/lib/format'
import { PayLink } from '@/components/PayLink'
import { TipField, takesTip } from '@/components/OrderNotes'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, Modal, useSave } from '@/components/ui/Kit'

const HELP = { transfer: 'Customer sends it to the business account', card: 'Customer pays on the machine', pos: 'Customer pays on the machine', cash: 'You take it to the cashier', online: 'Customer scans a code and it confirms itself' }

// The waitress records how the table paid. Someone else says the money is in.
export function CollectPayment({ r, left, home, business, onClose, onDone }) {
  const [how, setHow] = useState(null)
  const [amount, setAmount] = useState(String(left))
  const [ref, setRef] = useState('')
  const [tip, setTip] = useState('')
  const { busy, error, save } = useSave()
  const ways = [...home.methods.filter((m) => m !== 'card' || !home.methods.includes('pos')), ...(home.online ? ['online'] : [])]
  const bank = home.bank; const code = `R${r.receipt_no}`; const slip = ['card', 'pos'].includes(how)
  async function submit(e) {
    e.preventDefault()
    if (await save((p_key) => rpc('floor_pay', { p_order_id: r.id, p_method: how, p_amount: Number(amount), p_reference: ref || null, p_device: deviceKey(), p_key, p_tip: takesTip(how) ? Number(tip) || 0 : 0 }))) onDone(how === 'cash' ? `Take ${naira(amount)} to the cashier now.` : 'Recorded. The cashier has been told to check it.')
  }
  if (!how) return (
    <Modal title={`Collect ${naira(left)}`} onClose={onClose}>
      <div className="grid gap-2.5">{ways.map((m) => <button key={m} type="button" onClick={() => { setHow(m); setTip('') }} className="min-h-16 px-4 py-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-left hover:border-[var(--brand)]"><span className="block text-[17px] font-medium">{m === 'online' ? 'Pay online' : methodName(m)}</span>{HELP[m] && <span className="block text-[14px] text-[var(--ink-text-muted)]">{HELP[m]}</span>}</button>)}</div>
    </Modal>
  )
  if (how === 'online') return <Modal title="Pay online" onClose={onClose}><PayLink kind="order" id={r.id} phone={r.customer?.phone} business={business} onClose={onClose} /></Modal>
  return (
    <Modal title={methodName(how)} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        {how === 'transfer' && (bank?.number ? (
          <div className="p-4 rounded-[var(--radius)] bg-[var(--surface-2)] text-[16px]"><p>Show this to the customer</p><p className="text-[30px] font-semibold tracking-wide my-1.5 select-all">{bank.number}</p><p>{bank.bank}, {bank.name}</p>
            <dl className="mt-3 grid gap-1"><div className="flex justify-between"><dt>Amount</dt><dd className="font-medium">{naira(Number(amount || 0) + (Number(tip) || 0))}</dd></div><div className="flex justify-between"><dt>Write this in the description</dt><dd className="font-medium select-all">{code}</dd></div></dl></div>
        ) : <p className="p-4 rounded-[var(--radius)] bg-[var(--warning-bg)] text-[15px]">The owner has not added the business account yet. Ask the cashier for it.</p>)}
        <Field label="Amount" hint={Number(amount) < left ? `${naira(left - Number(amount || 0))} will still be left to pay` : 'Lower it if the table is splitting the bill'}><Input type="number" inputMode="decimal" min="1" step="any" max={left} value={amount} onChange={(e) => setAmount(e.target.value)} required className="h-13 text-[18px]" /></Field>
        {takesTip(how) && <TipField big value={tip} onChange={setTip} amount={amount} />}
        {how === 'transfer' && <Field label="Name on the sender’s account" hint="Helps the cashier find it in the bank"><Input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={60} placeholder="Optional" className="h-13 text-[16px]" /></Field>}
        {slip && <Field label="Number on the POS slip" hint="Look for RRN or Ref on the paper"><Input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={60} required className="h-13 text-[16px]" /></Field>}
        <div><ErrorText>{error}</ErrorText><Button type="submit" variant="primary" className="w-full h-14 text-[17px]" disabled={busy}>{busy ? 'Saving…' : how === 'transfer' ? 'Customer has sent it' : how === 'cash' ? `I have ${naira(amount)} cash` : 'Payment went through'}</Button><Button type="button" variant="ghost" className="w-full h-12 mt-1" onClick={() => setHow(null)}>Another way to pay</Button></div>
      </form>
    </Modal>
  )
}
