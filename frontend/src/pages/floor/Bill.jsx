import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useLive } from '@/context/FloorContext'
import { rpc } from '@/lib/api'
import { submitAction } from '@/lib/actions'
import { deviceKey, methodName } from '@/lib/floor'
import { naira } from '@/lib/format'
import { PrintButtons } from '@/components/ReceiptSheet'
import { CollectPayment } from '@/components/floor/CollectPayment'
import { AllergyField, AllergyNote } from '@/components/OrderNotes'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { hasTool } from '@/lib/tools'
import { RoomPicker } from '@/components/LineExtras'
import { ErrorText, Field, GoodText, Loading, Modal, SaveBar, useSave } from '@/components/ui/Kit'
import { useServe } from '@/pages/floor/Serve'

const STATE = { sent_to_bar: ['Sent', 'text-[var(--ink-text-muted)]'], preparing: ['Being made', 'text-[var(--info)]'], ready: ['Ready', 'text-[var(--warning)] font-medium'], served: ['', ''] }

export default function Bill() {
  const { id } = useParams()
  const { staff } = useAuth()
  const { data: home, bump } = useServe()
  const navigate = useNavigate()
  const { data: r, error, loading, reload } = useLive(() => rpc('till_receipt', { p_order_id: id }), [id], `bill-${staff.id}-${id}`)
  const [open, setOpen] = useState(null) // pay | pass | remove | more
  const [said, setSaid] = useState(null)
  if (loading) return <Loading />
  if (!r) return <div><p role="alert" className="text-[16px] mb-4">{error}</p><Button onClick={() => navigate('/serve')}>Back to tables</Button></div>
  const live = r.payments.filter((p) => p.status !== 'rejected'); const left = Math.round((r.total - live.reduce((s, p) => s + Number(p.amount), 0)) * 100) / 100
  const isOpen = ['open', 'sent_to_bar'].includes(r.status); const waiting = live.some((p) => p.status === 'pending')
  const onRoom = r.status === 'on_account' && r.table_label?.startsWith('Room ')
  const done = (text) => { setOpen(null); setSaid(text); reload(); bump() }

  if (!isOpen) return (
    <div className="text-center py-10"><h1 className="font-display text-[24px] font-semibold mb-1">{onRoom ? `Charged to ${r.table_label.replace('Room', 'room')}` : r.status === 'settled' ? `${r.table_label || 'Bill'} is paid` : `${r.table_label || 'This bill'} is closed`}</h1><p className="text-[16px] text-[var(--ink-text-muted)] mb-7">{onRoom ? `${naira(r.total)}. The guest pays at the front desk.` : r.status === 'settled' ? `${naira(r.total)} received and confirmed.` : 'It was cancelled, moved or put on an account.'}</p>
      <div className="grid gap-3 max-w-[360px] mx-auto text-left"><Button variant="primary" className="h-13" onClick={() => navigate('/serve')}>Back to tables</Button>{(r.status === 'settled' || onRoom) && <PrintButtons receipt={r} />}</div></div>
  )
  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-3"><div><h1 className="font-display text-[22px] font-semibold leading-tight">{r.table_label || 'Bill'}</h1><p className="text-[14px] text-[var(--ink-text-muted)]">Bill {r.receipt_no}</p></div><Button variant="ghost" className="h-11" onClick={() => navigate('/serve')}>Tables</Button></div>
      <GoodText>{said}</GoodText><ErrorText>{error}</ErrorText>
      {r.allergy && <AllergyNote text={r.allergy} className="mb-3" />}
      <div className="ticket bg-white rounded-t-[10px] px-5 pt-2 pb-6 mb-4"><ul className="divide-y divide-[var(--line)]">{r.lines.map((l) => {
        const [text, tone] = STATE[l.status] || ['', '']
        return <li key={l.id} className="py-3 flex justify-between gap-3 text-[16px]"><span>{Number(l.qty)} × {l.name}{l.modifiers.length > 0 && <span className="block text-[14px] text-[var(--ink-text-muted)]">{l.modifiers.map((m) => m.name).join(', ')}</span>}{l.note && <span className="block text-[14px] text-[var(--ink-text-muted)]">“{l.note}”</span>}{text && <span className={`block text-[14px] ${tone}`}>{text}</span>}</span><span className="whitespace-nowrap">{naira(l.qty * l.unit_price)}</span></li>
      })}</ul>
      <dl className="pt-3 border-t-2 border-dashed border-[#CBD5E1] text-[15px] text-[var(--ink-text-muted)]">
        {r.discount > 0 && <div className="flex justify-between py-0.5"><dt>Discount</dt><dd>-{naira(r.discount)}</dd></div>}{r.vat > 0 && <div className="flex justify-between py-0.5"><dt>VAT</dt><dd>{naira(r.vat)}</dd></div>}
        <div className="flex justify-between pt-1.5 font-display text-[28px] tracking-[-0.03em] font-semibold text-[var(--ink-text)]"><dt>Total</dt><dd>{naira(r.total)}</dd></div>
      </dl></div>
      {r.payments.map((p) => (
        <div key={p.id} className={`flex justify-between items-center gap-3 p-3.5 mb-2 rounded-[var(--radius)] text-[15px] ${p.status === 'confirmed' ? 'bg-[var(--success-bg)]' : p.status === 'pending' ? 'bg-[var(--warning-bg)]' : 'bg-[var(--danger-bg)]'}`}>
          <span>{methodName(p.method)}, {naira(p.amount)}{Number(p.tip) > 0 && `, and ${naira(p.tip)} tip`}<span className="block text-[14px]">{p.status === 'confirmed' ? 'Received' : p.status === 'pending' ? (p.method === 'cash' ? 'Give it to the cashier, who will confirm it' : 'Waiting for the cashier to confirm') : `Not received${p.answer ? `: ${p.answer}` : ''}`}</span></span>
        </div>
      ))}
      <div className="grid gap-2.5 mt-5">
        {left > 0 && <Button variant="primary" className="h-14 text-[17px]" onClick={() => { setSaid(null); setOpen('pay') }}>Collect {live.length ? `the last ${naira(left)}` : 'payment'}</Button>}
        {left > 0 && !waiting && hasTool(staff, 'hotelpass') && <Button className="h-14 text-[17px]" onClick={() => { setSaid(null); setOpen('room') }}>Charge to room</Button>}
        {left <= 0 && waiting && <p className="text-[16px] font-medium text-center py-2">All paid. The table closes when the money is confirmed.</p>}
        <Button className="h-14 text-[17px]" onClick={() => navigate(`/serve/add/${id}`)}>Add items</Button>
        <Button variant="ghost" className="h-12" onClick={() => setOpen('more')}>More</Button>
      </div>
      {open === 'pay' && <CollectPayment {...{ r, left, home }} business={staff.businessName} onClose={() => { setOpen(null); reload(); bump() }} onDone={done} />}
      {open === 'room' && <RoomPicker title="Charge to room" amount={left} charge={(stay) => rpc('floor_room', { p_order_id: r.id, p_stay_id: stay, p_device: deviceKey() })} onClose={() => setOpen(null)} onDone={(room) => done(`Charged to ${room}.`)} />}
      {open === 'more' && <Modal title={r.table_label || 'Bill'} onClose={() => setOpen(null)}><div className="grid gap-2.5"><PrintButtons receipt={r} /><Button className="h-12" onClick={() => setOpen('allergy')}>{r.allergy ? 'Change the allergy note' : 'Add an allergy note'}</Button>{home.people.length > 0 && <Button className="h-12" onClick={() => setOpen('pass')}>Hand this table to someone else</Button>}{live.length === 0 && <Button className="h-12" onClick={() => setOpen('remove')}>Ask a manager to remove items</Button>}</div></Modal>}
      {open === 'allergy' && <Allergy r={r} onClose={() => setOpen(null)} onDone={() => done('Saved. The kitchen and bar can see it.')} />}
      {open === 'pass' && <Pass {...{ r, people: home.people }} onClose={() => setOpen(null)} onDone={() => { bump(); navigate('/serve', { replace: true }) }} />}
      {open === 'remove' && <Remove {...{ r, staff }} onClose={() => setOpen(null)} onDone={() => done('Sent to the manager. The items stay on the bill until they agree.')} />}
    </div>
  )
}

function Pass({ r, people, onClose, onDone }) {
  const { busy, error, save } = useSave()
  return <Modal title={`Who takes ${r.table_label || 'this bill'}?`} onClose={onClose}><p className="text-[14px] text-[var(--ink-text-muted)] mb-3">The bill and its alerts move to them.</p><ErrorText>{error}</ErrorText><div className="grid gap-2">{people.map((p) => <Button key={p.id} className="h-13" disabled={busy} onClick={async () => { if (await save(() => rpc('floor_pass', { p_order_id: r.id, p_staff_id: p.id }))) onDone() }}>{p.name}</Button>)}</div></Modal>
}

function Allergy({ r, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [text, setText] = useState(r.allergy || '')
  return <Modal title="Allergy at this table" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('set_allergy', { p_order_id: r.id, p_text: text }))) onDone() }}><AllergyField value={text} onChange={setText} autoFocus /><p className="text-[14px] text-[var(--ink-text-muted)] my-3">It shows in red on the kitchen and bar screens. If the food is already being made, tell them yourself too.</p><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></form></Modal>
}

function Remove({ r, staff, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [picked, setPicked] = useState({})
  const [why, setWhy] = useState('')
  const lines = r.lines.filter((l) => picked[l.id]).map((l) => ({ id: l.id, qty: Number(l.qty) }))
  async function submit(e) { e.preventDefault(); if (await save((key) => submitAction(staff, 'void', { order_id: r.id, lines, reason: why.trim(), restock: r.lines.filter((l) => picked[l.id]).every((l) => l.status === 'sent_to_bar') }, why.trim(), key))) onDone() }
  return (
    <Modal title="Remove items" onClose={onClose}><form onSubmit={submit}>
      <ul className="divide-y divide-[var(--line)] mb-3">{r.lines.map((l) => <li key={l.id}><label className="flex items-center gap-3 py-3 text-[16px]"><input type="checkbox" className="w-5 h-5 accent-[var(--brand)]" checked={!!picked[l.id]} onChange={(e) => setPicked({ ...picked, [l.id]: e.target.checked })} />{Number(l.qty)} × {l.name}</label></li>)}</ul>
      <Field label="Why"><Input value={why} onChange={(e) => setWhy(e.target.value)} required maxLength={200} placeholder="e.g. Customer changed their mind" className="h-12 text-[16px]" /></Field>
      <ErrorText>{error}</ErrorText><SaveBar busy={busy} disabled={!lines.length} label="Ask the manager" busyLabel="Sending…" onCancel={onClose} />
    </form></Modal>
  )
}
