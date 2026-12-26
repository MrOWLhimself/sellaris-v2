import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { addDays, fmtDate, naira, today } from '@/lib/format'
import { appLink } from '@/lib/tools'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { ShareLink } from '@/components/ShareLink'

export const spaced = (code) => code.replace(/(.{4})(?=.)/g, '$1 ')
const state = (g) => (g.stopped_at ? ['Stopped', 'danger'] : Number(g.left) <= 0 ? ['Used', 'neutral'] : g.expires_on && g.expires_on < today() ? ['Expired', 'warning'] : ['Active', 'success'])

export default function GiftCards() {
  const { staff } = useAuth()
  const [selling, setSelling] = useState(false)
  const [open, setOpen] = useState(null)
  const [q, setQ] = useState('')
  const { data, error, loading, reload } = useLoad(() => rpc('gift_card_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const find = q.replace(/[^a-z0-9]/gi, '').toLowerCase()
  const rows = (data || []).filter((g) => !find || `${g.code}${g.customer || ''}${g.for_name || ''}${g.phone || ''}`.replace(/[^a-z0-9]/gi, '').toLowerCase().includes(find))
  const owed = (data || []).filter((g) => state(g)[0] === 'Active').reduce((s, g) => s + Number(g.left), 0)
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setSelling(true)}>Sell a gift card</Button>}>The money counts as a sale when the card is spent, not when it is bought. {owed > 0 && <>Cards still hold <span className="font-semibold">{naira(owed)}</span>.</>}</PageIntro>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code, name or phone" aria-label="Search gift cards" className="max-w-[320px] mb-4" />
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <DataTable rows={rows} onRow={setOpen} empty={q ? 'No card matches.' : 'No gift cards sold yet.'} columns={[
        { label: 'Card', get: (g) => <><span className="tabular-nums">{spaced(g.code)}</span>{(g.for_name || g.customer) && <Muted className="block">{g.for_name ? `For ${g.for_name}` : g.customer}</Muted>}</> },
        { label: 'Sold', get: (g) => fmtDate(g.created_at) }, { label: 'Value', right: true, get: (g) => naira(g.amount) }, { label: 'Left', right: true, get: (g) => naira(g.left) },
        { label: 'Status', get: (g) => <Badge tone={state(g)[1]}>{state(g)[0]}</Badge> }]} />}
      {selling && <Sell onClose={() => setSelling(false)} onDone={(g) => { setSelling(false); reload(); setOpen({ ...g, left: g.amount, uses: [], created_at: new Date().toISOString() }) }} />}
      {open && <Card g={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}
    </div>
  )
}
function Sell({ onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const [key] = useState(() => crypto.randomUUID())
  const [customer, setCustomer] = useState(null)
  const [f, setF] = useState({ amount: '', method: 'cash', for_name: '', message: '', expires_on: addDays(today(), 365), reference: '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    let g
    if (await save(async () => { g = await rpc('sell_gift_card', { p_tenant_id: staff.tenant_id, p: { ...f, amount: Number(f.amount), branch_id: activeBranchId, customer_id: customer?.id || null }, p_key: key }) })) onDone({ ...f, ...g, customer: customer?.name, phone: customer?.phone })
  }
  return (
    <Modal title="Sell a gift card" onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <div className="grid grid-cols-2 gap-4"><Field label="Value"><Input type="number" min="1" step="any" inputMode="decimal" value={f.amount} onChange={on('amount')} required autoFocus /></Field><Field label="Paid by"><Select value={f.method} onChange={on('method')}><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="card">Card</option></Select></Field></div>
      {f.method !== 'cash' && <Field label="Payment reference"><Input value={f.reference} maxLength={80} onChange={on('reference')} placeholder="Optional" /></Field>}
      <CustomerPicker value={customer} onChange={setCustomer} label="Who is buying it? (optional)" />
      <div className="grid grid-cols-2 gap-4"><Field label="Who is it for?"><Input value={f.for_name} maxLength={80} onChange={on('for_name')} placeholder="Optional" /></Field><Field label="Last day to use it"><Input type="date" min={addDays(today(), 1)} value={f.expires_on} onChange={on('expires_on')} /></Field></div>
      <Field label="Message on the card"><Input value={f.message} maxLength={200} onChange={on('message')} placeholder="Optional, e.g. Enjoy your day" /></Field>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Sell card" onCancel={onClose} /></div></form></Modal>
  )
}
function Card({ g, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [last, setLast] = useState(g.expires_on || '')
  const set = (stop) => save(() => rpc('gift_card_set', { p_id: g.id, p_stopped: stop, p_expires: last || null })).then((ok) => ok && onDone())
  return (
    <Modal title="Gift card" onClose={onClose}>
      <div className="rounded-[var(--radius-lg)] p-5 mb-5 text-white bg-[var(--violet)]"><div className="text-[13px] opacity-85">{staff.businessName}</div><div className="font-display text-[32px] font-semibold leading-tight mt-1">{naira(g.left)}</div><div className="text-[13px] opacity-85">{Number(g.left) < Number(g.amount) ? `left of ${naira(g.amount)}` : g.expires_on ? `use by ${fmtDate(g.expires_on)}` : 'no end date'}</div><div className="tabular-nums text-[18px] font-semibold tracking-wide mt-6">{spaced(g.code)}</div></div>
      <ShareLink url={appLink(`/gift/${g.token}`)} phone={g.phone} text={`Here is a ${staff.businessName} gift card worth ${naira(g.amount)}.`} whatsapp="Send card on WhatsApp" />
      {g.uses.length > 0 && <div className="mt-6"><Heading>Spent on</Heading><ul className="divide-y divide-[var(--line)] text-[13.5px]">{g.uses.map((u, i) => <li key={i} className="py-2 flex justify-between"><span>Receipt {u.receipt_no}, {fmtDate(u.at)}</span>{naira(u.amount)}</li>)}</ul></div>}
      {can(staff, 'finance') && <div className="mt-6 grid gap-3"><Field label="Last day to use it"><Input type="date" value={last} onChange={(e) => setLast(e.target.value)} /></Field><ErrorText>{error}</ErrorText><div className="flex justify-end gap-2"><Button variant="ghost" disabled={busy} onClick={() => set(!g.stopped_at)}>{g.stopped_at ? 'Allow again' : 'Stop this card'}</Button><Button variant="primary" disabled={busy || last === (g.expires_on || '')} onClick={() => set(!!g.stopped_at)}>Save date</Button></div></div>}
    </Modal>
  )
}
