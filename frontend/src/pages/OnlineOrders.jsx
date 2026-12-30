import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtTime, naira, whatsappLink } from '@/lib/format'
import { AllergyNote, ForLater } from '@/components/OrderNotes'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useSave } from '@/components/ui/Kit'
import { ReceiptSheet } from '@/components/ReceiptSheet'

const STATUS = { waiting: ['New', 'warning'], accepted: ['Being prepared', 'info'], ready: ['Ready', 'success'], done: ['Done', 'neutral'], declined: ['Declined', 'danger'] }
export default function OnlineOrders() {
  const { staff } = useAuth()
  const [rows, setRows] = useState(null)
  const [failed, setFailed] = useState(null)
  const { busy, error, save } = useSave()
  const [declining, setDeclining] = useState(null)
  const [reason, setReason] = useState('')
  const [receipt, setReceipt] = useState(null)
  const alive = useRef(true)
  const load = () => rpc('list_online_orders', { p_tenant_id: staff.tenant_id }).then((d) => { if (alive.current) { setRows(d); setFailed(null) } }).catch((e) => alive.current && setFailed(e.message))
  useEffect(() => {
    alive.current = true
    load()
    const t = setInterval(load, 15000)
    return () => { alive.current = false; clearInterval(t) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.tenant_id])
  const move = async (o, status, why) => { const ok = await save(() => rpc('handle_online_order', { p_id: o.id, p_status: status, p_reason: why || null })); await load(); return ok }
  if (!rows) return failed ? <ErrorText>{failed}</ErrorText> : <Loading />
  const live = rows.filter((o) => ['waiting', 'accepted', 'ready'].includes(o.status)); const past = rows.filter((o) => !live.includes(o))
  return (
    <div>
      <PageIntro title="Online orders">New orders appear here by themselves. Accepting one opens a ticket and takes the stock.</PageIntro>
      <ErrorText>{error || failed}</ErrorText>
      {live.length === 0 ? <Muted className="block mb-8">No orders waiting.</Muted> : <div className="grid md:grid-cols-2 gap-4 mb-9">{live.map((o) => (
        <article key={o.id} className={`p-4 rounded-[var(--radius)] border ${o.status === 'waiting' ? 'border-[var(--brand)]' : 'border-[var(--line-strong)]'}`}>
          <div className="flex justify-between items-start gap-3 mb-2"><div><div className="text-[15px] font-medium">{o.table_label || o.name}</div><Muted><span className="capitalize">{o.kind === 'table' ? o.name : o.kind}</span>, {o.code}, {fmtTime(o.created_at)}</Muted></div><Badge tone={STATUS[o.status][1]}>{STATUS[o.status][0]}</Badge></div>
          <ul className="text-[14.5px] mb-2">{o.lines.map((l, i) => <li key={i}>{l.qty} × {l.name}{(l.modifiers?.length > 0 || l.note) && <Muted> {[...(l.modifiers || []).map((m) => m.name), l.note].filter(Boolean).join(', ')}</Muted>}</li>)}</ul>
          <ForLater at={o.wanted_at} className="mb-1.5" />{o.allergy && <AllergyNote text={o.allergy} className="mb-2" />}
          {o.note && <p className="text-[14px] mb-1">“{o.note}”</p>}{o.address && <p className="text-[14px] mb-1">Deliver to {o.address}</p>}
          <p className="text-[14px] font-medium mb-3">{naira(o.total)}{Number(o.paid) >= Number(o.total) ? ', paid online' : Number(o.paid) > 0 ? `, ${naira(o.paid)} paid online` : ''}</p>
          <div className="flex flex-wrap gap-2">
            {o.status === 'waiting' && <><Button size="sm" variant="primary" disabled={busy} onClick={() => move(o, 'accepted')}>Accept</Button><Button size="sm" disabled={busy} onClick={() => { setReason(''); setDeclining(o) }}>Decline</Button></>}
            {o.status === 'accepted' && <Button size="sm" variant="primary" disabled={busy} onClick={() => move(o, 'ready')}>{o.kind === 'delivery' ? 'Sent out' : 'Ready'}</Button>}
            {o.status === 'ready' && <Button size="sm" variant="primary" disabled={busy} onClick={() => move(o, 'done')}>{o.kind === 'delivery' ? 'Delivered' : o.kind === 'table' ? 'Served' : 'Collected'}</Button>}
            {o.order_id && <Button size="sm" onClick={() => setReceipt(o.order_id)}>{o.ticket_status === 'settled' ? 'Receipt' : 'Take payment'}</Button>}
            {o.phone && <a className="inline-flex items-center h-10 md:h-8 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px] font-medium" target="_blank" rel="noreferrer" href={whatsappLink(o.phone, `Hello ${o.name}, about your order ${o.code} from ${staff.businessName}: `)}>WhatsApp</a>}
          </div>
        </article>))}</div>}
      <Heading>Earlier</Heading>
      <DataTable rows={past} onRow={(o) => o.order_id && setReceipt(o.order_id)} empty="No finished orders yet." columns={[
        { label: 'Order', get: (o) => <>{o.table_label || o.name}<Muted className="block font-normal">{o.code}, {fmtTime(o.created_at)}</Muted></> }, { label: 'Status', get: (o) => <><Badge tone={STATUS[o.status][1]}>{STATUS[o.status][0]}</Badge>{o.status === 'declined' && Number(o.paid) > 0 && <Muted className="block mt-1">Pay back {naira(o.paid)}</Muted>}</> }, { label: 'Total', right: true, get: (o) => naira(o.total) },
      ]} />
      {declining && <Modal title={`Decline order ${declining.code}?`} onClose={() => setDeclining(null)}><form onSubmit={async (e) => { e.preventDefault(); if (await move(declining, 'declined', reason)) setDeclining(null) }}>
        <Field label="Tell the customer why"><Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="e.g. We are closing in ten minutes" required /></Field>
        {Number(declining.paid) > 0 && <p className="text-[14px] mt-3">They already paid {naira(declining.paid)} online. Pay it back from your Paystack account or by transfer.</p>}
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Decline order" danger onCancel={() => setDeclining(null)} /></form></Modal>}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); load() }} />}
    </div>
  )
}
