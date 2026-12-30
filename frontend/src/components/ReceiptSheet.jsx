import { lockedBy } from '@/lib/plans'
import { PlanNote } from '@/components/PlanGate'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { submitAction, WAITING } from '@/lib/actions'
import { hasTool } from '@/lib/tools'
import { DeliveryForm } from '@/pages/tools/Deliveries'
import { MedicineLabels } from '@/components/MedicineLabels'
import { PartsList, PlanForm } from '@/pages/tools/Instalments'
import { SerialLine } from '@/components/SerialLine'
import { DoneBy, RoomPicker } from '@/components/LineExtras'
import { AllergyNote, ForLater, TipField, takesTip } from '@/components/OrderNotes'
import { ExchangeForm } from '@/components/ExchangeForm'
import { methodName } from '@/lib/floor'
import { PayLink } from '@/components/PayLink'
import { ConfirmButtons } from '@/components/floor/Alerts'
import { rpc, get, getSettings } from '@/lib/api'
import { naira, fmtDate, fmtTime, whatsappLink } from '@/lib/format'
import { buildReceiptBytes, printViaBluetooth, printViaSerial, receiptText } from '@/lib/printer'
import { Button } from '@/components/ui/Button'
import { EmailButton } from '@/components/EmailButton'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { ErrorText, Field, GoodText, Modal, Muted, SaveBar, ToggleRow, useSave } from '@/components/ui/Kit'

export const STATUS = {
  open: ['Open', 'warning'], sent_to_bar: ['Open', 'warning'], settled: ['Paid', 'success'],
  on_account: ['On account', 'info'], voided: ['Voided', 'danger'], merged: ['Moved', 'neutral'],
}

export function PrintButtons({ receipt, openDrawer }) {
  const { staff } = useAuth()
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  async function print(how) {
    setBusy(how); setError(null)
    try {
      let t = {}
      try { t = await getSettings(staff.tenant_id) } catch { /* offline: print without the custom header */ }
      const bytes = buildReceiptBytes(receipt, { businessName: staff.businessName, header: t.receipt_header, footer: t.receipt_footer, openDrawer })
      await (how === 'bluetooth' ? printViaBluetooth(bytes) : printViaSerial(bytes))
    } catch (e) {
      if (e.name !== 'NotFoundError') setError(e.message)
    } finally { setBusy(null) }
  }
  return (
    <div>
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-2">
        <Button size="sm" className="px-1.5 whitespace-nowrap" disabled={busy} onClick={() => print('bluetooth')}>{busy === 'bluetooth' ? 'Printing…' : 'Print, Bluetooth'}</Button>
        <Button size="sm" className="px-1.5 whitespace-nowrap" disabled={busy} onClick={() => print('serial')}>{busy === 'serial' ? 'Printing…' : 'Print, cable'}</Button>
        <a className="inline-flex items-center justify-center h-10 md:h-8 rounded-[var(--radius)] border border-[var(--line-strong)] text-[13px] font-medium hover:bg-[var(--surface-2)]"
          href={whatsappLink(receipt.customer?.phone, receiptText(receipt, staff.businessName))} target="_blank" rel="noreferrer">WhatsApp</a>
      </div>
    </div>
  )
}

export function ReceiptSheet({ orderId: first, onClose, onChanged }) {
  const [orderId, setOrderId] = useState(first) // an exchange moves on to the new receipt
  const { staff } = useAuth()
  const isFinance = can(staff, 'finance')
  const [r, setR] = useState(null)
  const [methods, setMethods] = useState(['cash', 'transfer', 'card'])
  const [bank, setBank] = useState(null)
  const [wallet, setWallet] = useState(0)
  const [online, setOnline] = useState(false)
  const [packs, setPacks] = useState([])
  const [action, setAction] = useState(null)
  const [done, setDone] = useState(null)
  const { busy, error, setError, save } = useSave()

  async function refresh() { const next = await rpc('till_receipt', { p_order_id: orderId }); setR(next); return next }
  useEffect(() => {
    refresh().catch((e) => setError(e.message))
    getSettings(staff.tenant_id).then((t) => { setMethods(t.payment_types); setBank(t.settings.bank_transfer) }).catch(() => {})
    rpc('pay_account', { p_tenant_id: staff.tenant_id }).then((a) => setOnline(!!a)).catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId])

  async function run(fn, message) {
    const work = async (key) => { await fn(key); const next = await refresh(); onChanged?.(next) }
    const ok = await save(fn.length ? (key) => work(key) : () => work()) // only a keyed action may be sent again
    if (ok) { setAction(null); setDone(message) }
    return ok
  }
  // Refunds, voids and discounts may need someone's yes first.
  async function ask(kind, payload, note, message) {
    let now
    if (await run(async (key) => { now = await submitAction(staff, kind, { order_id: r.id, ...payload }, note, key) }, message) && !now) setDone(WAITING)
  }
  async function decide(p, status) {
    if (status === 'rejected' && !window.confirm(`Reject this ${naira(p.amount)} payment? It becomes a debt for the staff member who opened the ticket.`)) return
    await run(async () => {
      const rows = await get(supabase.from('payments').update({ status, confirmed_by: staff.id }).eq('id', p.id).select('id'))
      if (!rows.length) throw new Error("Not saved: you don't have permission to do this.")
    }, status === 'confirmed' ? 'Payment confirmed.' : 'Payment rejected.')
  }

  const customerId = r?.customer?.id
  useEffect(() => { if (customerId) rpc('wallet_info', { p_customer_id: customerId }).then((w) => setWallet(Number(w.balance))).catch(() => {}) }, [customerId, r])
  const salon = hasTool(staff, 'appointments')
  useEffect(() => { if (customerId && salon) rpc('package_info', { p_customer_id: customerId }).then((d) => setPacks(d.filter((p) => p.state === 'active'))).catch(() => {}) }, [customerId, salon, r])

  if (!r) return <Modal title="Receipt" onClose={onClose}><ErrorText>{error}</ErrorText>{!error && <Muted>Loading…</Muted>}</Modal>

  const open = ['open', 'sent_to_bar'].includes(r.status)
  const owing = open || r.status === 'on_account'
  // A connected hotel takes the money for rooms once, at its front desk.
  const onRoom = hasTool(staff, 'hotelpass') && r.status === 'on_account' && !!r.table_label?.startsWith('Room ')
  const live = r.payments.filter((p) => p.status !== 'rejected')
  const left = r.total - live.reduce((s, p) => s + Number(p.amount), 0)
  const payWith = [...methods, ...(wallet > 0 ? ['wallet'] : []), ...(hasTool(staff, 'gift_cards') ? ['gift card'] : [])]; const refundWith = customerId ? [...methods, 'wallet'] : methods
  const medicines = hasTool(staff, 'pharmacy') ? r.lines.filter((l) => l.directions || l.reg_no) : []
  const covers = (l) => (open && !l.covered ? packs.find((p) => p.kind === 'visits' && [l.item_id, l.parent_id].includes(p.item_id) && Number(p.left) >= Number(l.qty)) : null)
  const member = open && !(r.discount > 0) && packs.find((p) => p.kind === 'member')
  const freed = open && left <= 0 && r.total <= 0 && r.lines.some((l) => l.covered)
  const [label, tone] = STATUS[r.status] || [r.status, 'neutral']

  return (
    <Modal title={`Receipt ${r.receipt_no}`} onClose={onClose}>
      <div className="flex justify-between items-start mb-3">
        <div className="text-[13px]">
          <div className="font-medium">{r.table_label || r.customer?.name || 'Sale'}</div>
          <Muted>{fmtTime(r.opened_at)}, {r.staff || 'staff'}{r.customer ? `, ${r.customer.name}` : ''}</Muted>
          {r.due_date && r.status === 'on_account' && <div className="text-[12px]">Due {fmtDate(r.due_date)}</div>}
        </div>
        <Badge tone={tone}>{label}</Badge>
      </div>

      <ForLater at={r.wanted_at} className="mb-2" />{r.allergy && <AllergyNote text={r.allergy} className="mb-3" />}
      <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] mb-3">
        {r.lines.map((l) => (
          <li key={l.id} className="py-2 flex justify-between gap-3 text-[13px]">
            <span>{Number(l.qty)} × {l.name}
              {l.modifiers.length > 0 && <Muted className="block">{l.modifiers.map((m) => m.name).join(', ')}</Muted>}
              {l.note && <Muted className="block">“{l.note}”</Muted>}
              {l.covered && <Muted className="block">Paid with their {l.covered}{open && <button type="button" disabled={busy} className="ml-2 text-[var(--brand)]" onClick={() => run(() => rpc('unuse_package', { p_line_id: l.id }), 'Back to the usual price.')}>Undo</button>}</Muted>}
              {covers(l) && can(staff, 'sales') && <button type="button" disabled={busy} className="block min-h-9 text-left text-[14px] font-semibold text-[var(--brand)]" onClick={() => run(() => rpc('use_package', { p_line_id: l.id, p_id: covers(l).id }), 'Taken from their package.')}>Use {covers(l).name}, {Number(covers(l).left)} left</button>}
              {l.returned > 0 && <Muted className="block">{Number(l.returned)} returned</Muted>}
              {l.service && !['voided', 'merged'].includes(r.status) && can(staff, 'sales') && hasTool(staff, 'appointments') && <DoneBy line={l} onSaved={(n) => { setR(n); onChanged?.(n) }} />}
              {l.track_serials && !['voided', 'merged'].includes(r.status) && <SerialLine line={l} canAdd={can(staff, 'sales')} onSaved={(n) => { setR(n); onChanged?.(n) }} />}
            </span>
            <span className="tabular-nums">{naira(l.qty * l.unit_price)}</span>
          </li>
        ))}
      </ul>
      <Sum label="Subtotal" value={r.subtotal} />
      {r.discount > 0 && <Sum label={`Discount${r.discount_reason ? `, ${r.discount_reason}` : ''}`} value={-r.discount} />}
      <Sum label={`VAT (${(r.vat_rate * 100).toFixed(1)}%)`} value={r.vat} />
      <Sum label="Total" value={r.total} strong />

      {r.payments.map((p) => (
        <div key={p.id} className="flex justify-between items-center gap-2 text-[13px] mt-2">
          <span>{p.method === 'hotel' ? 'Hotel desk' : methodName(p.method)}, {naira(p.amount)}{Number(p.tip) > 0 && `, and ${naira(p.tip)} tip`}{p.at_table && <Muted className="block normal-case">Taken at the table by {p.by}</Muted>}{p.reference && !p.reference.startsWith('pay_') && <Muted className="block normal-case">{p.method === 'exchange' ? 'From' : 'Reference'} {p.method === 'exchange' ? p.reference.toLowerCase() : p.reference}</Muted>}</span>
          {p.status === 'pending' && p.at_table ? <ConfirmButtons size="sm" payment={p} onError={setError} onDone={(ok) => run(async () => {}, ok ? 'Money received.' : 'Not received. The table is owing again.')} /> : p.status === 'pending' && isFinance ? (
            <span className="flex gap-1.5">
              <Button size="sm" variant="primary" disabled={busy} onClick={() => decide(p, 'confirmed')}>Confirm</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => decide(p, 'rejected')}>Reject</Button>
            </span>
          ) : <Badge tone={p.status === 'confirmed' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>{p.status === 'pending' ? 'Waiting for manager' : p.status}</Badge>}
        </div>
      ))}
      {r.refunds.map((f, i) => <Sum key={i} label={`${f.method === 'exchange' ? 'Exchanged for other goods' : `Refund, ${f.method}`}${f.reason ? `, ${f.reason}` : ''}`} value={-f.amount} />)}

      {onRoom && left > 0 && <p className="text-[14.5px] mt-3">The guest pays this at the front desk.</p>}
      {r.prescription && <p className="text-[14px] mt-3">Prescription {r.prescription.number} for {r.prescription.patient}, from {r.prescription.prescriber}.</p>}
      {r.plan && !r.plan.ended_at && <div className="mt-4"><p className="text-[14.5px] font-semibold mb-2">Paying in parts</p><PartsList parts={r.plan.parts} paid={Number(r.paid)} /></div>}
      <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{done}</GoodText></div>

      {!action && (
        <>
          <PrintButtons receipt={r} />
          <div className="flex flex-wrap gap-2 mt-3">
            {freed && <Button size="sm" variant="primary" disabled={busy} onClick={() => run(() => rpc('finish_free', { p_order_id: r.id }), 'Finished. Nothing was left to pay.')}>Finish, nothing to pay</Button>}
            {member && <Button size="sm" disabled={busy} onClick={() => run(() => rpc('use_membership', { p_order_id: r.id, p_id: member.id }), `${member.name} price given.`)}>Give {member.name} price, {Number(member.percent_off)}% off</Button>}
            {owing && !onRoom && left > 0 && <Button size="sm" variant="primary" onClick={() => setAction('pay')}>Take payment</Button>}
            {owing && !onRoom && left > 0 && online && <Button size="sm" onClick={() => setAction('link')}>Pay by QR or link</Button>}
            {open && <Button size="sm" onClick={() => setAction('discount')}>Discount</Button>}
            {open && live.length === 0 && <Button size="sm" onClick={() => setAction('move')}>Split or move</Button>}
            {open && <Button size="sm" onClick={() => setAction('rename')}>Rename</Button>}
            {open && isFinance && <Button size="sm" onClick={() => setAction('account')}>Pay later</Button>}
            {open && isFinance && left > 0 && hasTool(staff, 'instalments') && <Button size="sm" onClick={() => setAction('parts')}>Pay in parts</Button>}
            {r.status === 'settled' && (can(staff, 'sales') || isFinance) && <EmailButton key={r.id} kind="receipt" id={r.id} email={r.customer?.email} />}
            {medicines.length > 0 && !['voided', 'merged'].includes(r.status) && <Button size="sm" onClick={() => setAction('labels')}>Medicine labels</Button>}
            {owing && live.length === 0 && <Button size="sm" onClick={() => setAction('void')}>{isFinance ? 'Void' : 'Ask to void'}</Button>}
            {r.status === 'settled' && !hasTool(staff, 'bar_flow') && can(staff, 'sales') && r.lines.some((l) => l.qty > l.returned) && <Button size="sm" onClick={() => setAction('exchange')}>Exchange</Button>}
            {r.status === 'settled' && <Button size="sm" onClick={() => setAction('refund')}>{isFinance ? 'Refund' : 'Ask to refund'}</Button>}
            {open && (hasTool(staff, 'rooms') || hasTool(staff, 'hotelpass')) && can(staff, 'sales') && !r.table_label?.startsWith('Room ') && <Button size="sm" onClick={() => setAction('room')}>Put on a room</Button>}
            {hasTool(staff, 'deliveries') && can(staff, 'sales') && !['voided', 'merged'].includes(r.status) && <Button size="sm" onClick={() => setAction('deliver')}>Send for delivery</Button>}
          </div>
        </>
      )}
      {action === 'parts' && <PlanForm {...{ r, left, busy, methods }} onCancel={() => setAction(null)} onSave={(customer, p) => run((p_key) => rpc('start_plan', { p_order_id: r.id, p_customer_id: customer, p, p_key }), 'The plan has started. You can follow it under Paying in parts.')} />}
      {action === 'labels' && <MedicineLabels lines={medicines} patient={r.prescription?.patient || r.customer?.name} prescriber={r.prescription?.prescriber} date={r.opened_at} onClose={() => setAction(null)} />}
      {action === 'pay' && <PayForm {...{ methods: payWith, left, busy, bank, wallet }} tips={hasTool(staff, 'bar_flow')} onCancel={() => setAction(null)} onSave={(m, a, ref, tip) => run((p_key) => rpc('take_payment', { p_order_id: r.id, p_method: m, p_amount: a, p_reference: ref || null, p_key, p_tip: tip }), 'Payment recorded.')} />}
      {action === 'link' && <PayLink kind="order" id={r.id} phone={r.customer?.phone} business={staff.businessName} onPaid={() => refresh().then((n) => onChanged?.(n))} onClose={() => setAction(null)} />}
      {action === 'discount' && <DiscountForm {...{ r, busy }} onCancel={() => setAction(null)} onCode={(c) => run(() => rpc('use_voucher', { p_order_id: r.id, p_code: c }), 'Code used.')} onSave={(t, v, why) => (v > 0 ? ask('discount', { type: t, value: v, reason: why }, why, 'Discount applied.') : run(() => rpc('discount_order', { p_order_id: r.id, p_type: t, p_value: v, p_reason: why }), 'Discount removed.'))} />}
      {action === 'rename' && <RenameForm {...{ r, busy }} onCancel={() => setAction(null)} onSave={(name) => run(() => rpc('rename_ticket', { p_order_id: r.id, p_label: name }), 'Renamed.')} />}
      {action === 'move' && <MoveForm {...{ r, busy, setError }} onCancel={() => setAction(null)} onSave={(lines, to, name) => run(() => rpc('move_order_lines', { p_order_id: r.id, p_lines: lines, p_to_order_id: to, p_label: name }), 'Items moved.')} />}
      {action === 'void' && <VoidForm direct={isFinance} {...{ r, busy, setError }} onCancel={() => setAction(null)} onSave={(lines, why, restock) => ask('void', { lines, reason: why, restock }, why, 'Voided.')} />}
      {action === 'refund' && <RefundForm {...{ r, busy, direct: isFinance, methods: refundWith }} onCancel={() => setAction(null)} onSave={(a, m, why, back) => ask('refund', { amount: a, method: m, reason: why, returns: back }, why, 'Refund recorded.')} />}
      {action === 'exchange' && <ExchangeForm {...{ r, busy, methods }} onCancel={() => setAction(null)} onSave={async (returns, items, rest, why) => {
        let next
        if (!await save(async (p_key) => { next = await rpc('exchange_sale', { p_order_id: r.id, p_returns: returns, p_items: items, p_rest: rest, p_reason: why || null, p_key }) })) return
        const owes = next.total - next.payments.filter((p) => p.status !== 'rejected').reduce((s, p) => s + Number(p.amount), 0)
        setR(next); setOrderId(next.id); onChanged?.(next); setAction(owes > 0 ? 'pay' : null); setDone(owes > 0 ? `Exchanged. This is the new receipt, with ${naira(owes)} left to pay.` : 'Exchanged. This is the new receipt.')
      }} />}
      {action === 'room' && <RoomPicker orderId={r.id} onClose={() => setAction(null)} onDone={(name) => { setAction(null); setDone(`Added to the bill of ${name}.`); refresh().then((n) => onChanged?.(n)) }} />}
      {action === 'deliver' && <DeliveryForm delivery={{ order_id: r.id, name: r.customer?.name, phone: r.customer?.phone, what: r.lines.map((l) => `${Number(l.qty)} × ${l.name}`).join(', ').slice(0, 500) }} onClose={() => setAction(null)} onDone={() => { setAction(null); setDone('Added to deliveries.') }} />}
      {action === 'account' && lockedBy(staff, 'credit') && <PlanNote feature="credit" className="mt-4" />}
      {action === 'account' && !lockedBy(staff, 'credit') && <AccountForm {...{ r, busy }} onCancel={() => setAction(null)} onSave={(c, due) => run(() => rpc('put_on_account', { p_order_id: r.id, p_customer_id: c, p_due: due || null }), 'Added to the customer’s account.')} />}
    </Modal>
  )
}

const Sum = ({ label, value, strong }) => (
  <div className={`flex justify-between text-[13px] py-0.5 ${strong ? 'font-medium text-[16px] pt-2' : 'text-[var(--ink-text-muted)]'}`}>
    <span>{label}</span><span className="tabular-nums">{value < 0 ? '-' : ''}{naira(Math.abs(value))}</span>
  </div>
)
// What the cashier needs for each way of paying: the bank account, the terminal's reference, the wallet balance.
export function PayExtras({ method, bank, wallet, reference, onReference, onBalance }) {
  if (method === 'gift card') return <GiftCode {...{ reference, onReference, onBalance }} />
  if (method === 'transfer') return (
    <div className="mt-3 text-[13px]">{bank?.number && <p className="mb-3 p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">Ask them to send to <span className="font-medium">{bank.number}</span>, {bank.bank}, {bank.name}</p>}
      <Field label="Sender or reference"><Input value={reference} maxLength={80} onChange={(e) => onReference(e.target.value)} placeholder="Optional, helps you find it in the bank" /></Field></div>)
  if (['card', 'pos'].includes(method)) return <Field label="Reference on the terminal slip" className="mt-3"><Input value={reference} maxLength={80} onChange={(e) => onReference(e.target.value)} placeholder="Optional" /></Field>
  if (method === 'wallet') return <Muted className="block mt-2">They have {naira(wallet)} in their wallet.</Muted>
  return null
}
function GiftCode({ reference, onReference, onBalance }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [left, setLeft] = useState(null)
  const check = () => save(async () => { const g = await rpc('gift_card_find', { p_tenant_id: staff.tenant_id, p_code: reference }); setLeft(Number(g.left)); onBalance?.(Number(g.left)) })
  return (
    <div className="mt-3"><div className="flex items-end gap-2"><Field label="Gift card code" className="flex-1"><Input value={reference} maxLength={30} autoComplete="off" autoCapitalize="characters" onChange={(e) => { onReference(e.target.value); setLeft(null) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); check() } }} required /></Field><Button type="button" className="h-11" disabled={busy || !reference.trim()} onClick={check}>{busy ? 'Checking…' : 'Check'}</Button></div>
      {left !== null && <Muted className="block mt-1.5">This card has {naira(left)} left.</Muted>}<div className="mt-1.5"><ErrorText>{error}</ErrorText></div></div>
  )
}
const submit = (fn) => (e) => { e.preventDefault(); fn() }
const box = 'mt-3 p-4 bg-[var(--surface-2)] rounded-[var(--radius)]'

function PayForm({ methods, left, busy, bank, wallet, tips, onSave, onCancel }) {
  const [tip, setTip] = useState('')
  const [ref, setRef] = useState('')
  const [method, setMethod] = useState(methods[0])
  const [amount, setAmount] = useState(String(left))
  return (
    <form className={box} onSubmit={submit(() => onSave(method, Number(amount), ref, tips && takesTip(method) ? Number(tip) || 0 : 0))}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Paid by"><Select value={method} onChange={(e) => { setMethod(e.target.value); if (e.target.value === 'wallet') setAmount(String(Math.min(left, wallet))) }} className="capitalize">{methods.map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Amount" hint={`${naira(left)} left to pay`}><Input type="number" step="any" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
      </div>
      <PayExtras {...{ method, bank, wallet }} reference={ref} onReference={setRef} onBalance={(n) => setAmount(String(Math.min(left, n)))} />
      {tips && takesTip(method) && <div className="mt-3"><TipField value={tip} onChange={setTip} amount={amount} /></div>}
      <SaveBar busy={busy} label="Record payment" onCancel={onCancel} />
    </form>
  )
}
function DiscountForm({ r, busy, onSave, onCode, onCancel }) {
  const [code, setCode] = useState('')
  const [type, setType] = useState('percent')
  const [value, setValue] = useState('')
  const [why, setWhy] = useState('')
  return (
    <form className={box} onSubmit={submit(() => (code.trim() ? onCode(code) : onSave(type, Number(value), why)))}>
      {!(r.discount > 0) && <Field label="Offer code" className="mb-3"><Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="If the customer has one" autoComplete="off" /></Field>}
      {!code.trim() && <>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type"><Select value={type} onChange={(e) => setType(e.target.value)}><option value="percent">Percent</option><option value="flat">Naira</option></Select></Field>
        <Field label={type === 'percent' ? 'Percent off' : 'Naira off'}><Input type="number" step="any" min="0" value={value} onChange={(e) => setValue(e.target.value)} required /></Field>
      </div>
      <Field label="Reason" className="mt-3"><Input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Optional" /></Field></>}
      {r.discount > 0 && <button type="button" onClick={() => onSave('flat', 0, '')} className="text-[13px] text-[var(--danger)] mt-3">Remove the current discount</button>}
      <SaveBar busy={busy} label="Apply discount" onCancel={onCancel} />
    </form>
  )
}
function RenameForm({ r, busy, onSave, onCancel }) {
  const [name, setName] = useState(r.table_label || '')
  return (
    <form className={box} onSubmit={submit(() => onSave(name))}>
      <Field label="Table or name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
      <SaveBar busy={busy} label="Rename" onCancel={onCancel} />
    </form>
  )
}

export function LinePicker({ lines, picked, setPicked, max }) {
  return (
    <ul className="divide-y divide-[var(--line)] mb-3">
      {lines.map((l) => {
        const most = max ? max(l) : Number(l.qty)
        if (most <= 0) return null
        return (
          <li key={l.id} className="py-2 flex justify-between items-center gap-3 text-[13px]">
            <label className="flex items-center gap-2"><input type="checkbox" checked={picked[l.id] != null} onChange={(e) => setPicked({ ...picked, [l.id]: e.target.checked ? most : undefined })} className="w-4 h-4 accent-[var(--brand)]" />{l.name}</label>
            <span className="flex items-center gap-1.5"><Input type="number" step="any" min="0" max={most} aria-label={`How many ${l.name}`} disabled={picked[l.id] == null} value={picked[l.id] ?? ''} onChange={(e) => setPicked({ ...picked, [l.id]: e.target.value })} className="h-8 w-20" /><Muted>of {most}</Muted></span>
          </li>
        )
      })}
    </ul>
  )
}
export const pickedLines = (picked) => Object.entries(picked).filter(([, q]) => q != null && q !== '').map(([id, qty]) => ({ id, qty: Number(qty) }))

function MoveForm({ r, busy, setError, onSave, onCancel }) {
  const [picked, setPicked] = useState({})
  const [to, setTo] = useState('')
  const [name, setName] = useState('')
  const { staff } = useAuth()
  const [others, setOthers] = useState([])
  useEffect(() => {
    rpc('list_receipts', { p_tenant_id: staff.tenant_id, p_branch_id: r.branch_id, p_search: null, p_status: 'open', p_limit: 100, p_offset: 0 })
      .then((d) => setOthers(d.filter((o) => o.id !== r.id))).catch((e) => setError(e.message))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id])
  return (
    <form className={box} onSubmit={submit(() => onSave(pickedLines(picked), to || null, name))}>
      <LinePicker lines={r.lines} picked={picked} setPicked={setPicked} />
      <Field label="Move to"><Select value={to} onChange={(e) => setTo(e.target.value)}><option value="">A new ticket (split the bill)</option>{others.map((o) => <option key={o.id} value={o.id}>{o.table_label || `Receipt ${o.receipt_no}`}, {naira(o.total)}</option>)}</Select></Field>
      {!to && <Field label="Name for the new ticket" className="mt-3"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={r.table_label || ''} /></Field>}
      <SaveBar busy={busy} disabled={!pickedLines(picked).length} label="Move items" onCancel={onCancel} />
    </form>
  )
}
function VoidForm({ r, busy, direct, onSave, onCancel }) {
  const [picked, setPicked] = useState({})
  const [all, setAll] = useState(true)
  const [why, setWhy] = useState('')
  const [restock, setRestock] = useState(true)
  return (
    <form className={box} onSubmit={submit(() => onSave(all ? null : pickedLines(picked), why, restock))}>
      <Field label="Void"><Select value={all ? 'all' : 'some'} onChange={(e) => setAll(e.target.value === 'all')}><option value="all">The whole ticket</option><option value="some">Some items</option></Select></Field>
      {!all && <div className="mt-2"><LinePicker lines={r.lines} picked={picked} setPicked={setPicked} /></div>}
      <Field label="Reason" className="my-3"><Input value={why} onChange={(e) => setWhy(e.target.value)} required placeholder="e.g. Customer changed their mind" /></Field>
      <ToggleRow title="Put the items back in stock" desc="Turn off if they were opened, cooked or damaged." checked={restock} onChange={setRestock} />
      <SaveBar busy={busy} danger disabled={!all && !pickedLines(picked).length} label={direct ? 'Void' : 'Send request'} onCancel={onCancel} />
    </form>
  )
}
function RefundForm({ r, busy, direct, methods, onSave, onCancel }) {
  const paid = r.payments.filter((p) => p.status === 'confirmed' && p.method !== 'loyalty').reduce((s, p) => s + Number(p.amount), 0)
  const most = Math.max(paid - r.refunds.reduce((s, f) => s + Number(f.amount), 0), 0)
  const [amount, setAmount] = useState(String(most))
  const [method, setMethod] = useState(methods[0])
  const [why, setWhy] = useState('')
  const [picked, setPicked] = useState({})
  return (
    <form className={box} onSubmit={submit(() => onSave(Number(amount), method, why, pickedLines(picked)))}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount" hint={`Up to ${naira(most)}`}><Input type="number" step="any" min="0" max={most} value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
        <Field label="Paid back by"><Select value={method} onChange={(e) => setMethod(e.target.value)}>{methods.map((m) => <option key={m}>{m}</option>)}</Select></Field>
      </div>
      <Field label="Reason" className="my-3"><Input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Optional" /></Field>
      <p className="text-[13px] font-medium">Items going back into stock</p>
      <LinePicker lines={r.lines} picked={picked} setPicked={setPicked} max={(l) => l.qty - l.returned} />
      <SaveBar busy={busy} danger label={direct ? 'Refund' : 'Send request'} onCancel={onCancel} />
    </form>
  )
}
function AccountForm({ r, busy, onSave, onCancel }) {
  const { staff } = useAuth()
  const [customers, setCustomers] = useState([])
  const [id, setId] = useState(r.customer?.id || '')
  const [due, setDue] = useState('')
  useEffect(() => {
    supabase.from('customers').select('id, name, phone').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name').then(({ data }) => setCustomers(data || []))
  }, [staff.tenant_id])
  return (
    <form className={box} onSubmit={submit(() => onSave(id, due))}>
      <p className="text-[13px] text-[var(--ink-text-muted)] mb-3">The sale counts now and shows under money customers owe you until it is paid.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Customer"><Select value={id} onChange={(e) => setId(e.target.value)} required><option value="">Choose…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Pay by"><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
      </div>
      <SaveBar busy={busy} label="Add to account" onCancel={onCancel} />
    </form>
  )
}
