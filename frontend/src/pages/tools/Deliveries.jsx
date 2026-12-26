import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, rpc, updateRow } from '@/lib/api'
import { appLink } from '@/lib/tools'
import { fmtTime, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { ShareLink, linkButton } from '@/components/ShareLink'

export const DELIVERY = { waiting: ['Needs a rider', 'warning'], given: ['With rider', 'info'], picked: ['On the way', 'info'], delivered: ['Delivered', 'success'], failed: ['Not delivered', 'danger'], cancelled: ['Cancelled', 'neutral'] }
const LIVE = ['waiting', 'given', 'picked', 'failed']

export default function Deliveries() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(() => rpc('delivery_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const { busy, error: saveError, save } = useSave()
  const [editing, setEditing] = useState(null)
  const [rider, setRider] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [said, setSaid] = useState(null)
  useEffect(() => { const t = setInterval(reload, 20000); return () => clearInterval(t) }, [reload])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const run = async (fn, m) => { if (await save(fn)) { setSaid(m || null); reload() } }
  const live = data.deliveries.filter((d) => LIVE.includes(d.status)); const past = data.deliveries.filter((d) => !LIVE.includes(d.status))
  const cash = data.deliveries.filter((d) => Number(d.cash_got) > 0 && !d.cash_in_at)
  const riders = data.riders.filter((r) => r.active)
  return (
    <div>
      <PageIntro title="Deliveries" action={<Button variant="primary" onClick={() => setEditing({})}>New delivery</Button>}>Give each delivery to a rider. The rider updates it from their own page, and the customer can follow it.</PageIntro>
      <ErrorText>{saveError || error}</ErrorText><GoodText>{said}</GoodText>
      {!live.length ? <Muted className="block mb-8">Nothing to deliver right now.</Muted> : <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 mb-9">{live.map((d) => (
        <article key={d.id} className="panel p-4">
          <div className="flex justify-between gap-3 mb-2"><div><div className="text-[15px] font-semibold">{d.name}</div><Muted>Delivery {d.number}, {fmtTime(d.created_at)}</Muted></div><Badge tone={DELIVERY[d.status][1]}>{DELIVERY[d.status][0]}</Badge></div>
          <p className="text-[13.5px] mb-1">{d.address}</p>{d.what && <p className="text-[13px] text-[var(--ink-text-muted)] mb-1">{d.what}</p>}{d.problem && <p className="text-[13px] text-[var(--danger)] mb-1">{d.problem}</p>}
          {Number(d.owed) > 0 && <p className="text-[13.5px] font-medium">Rider collects {naira(d.owed)}</p>}
          <Select className="mt-3" aria-label={`Rider for ${d.name}`} disabled={busy || d.status === 'picked'} value={d.rider_id || ''} onChange={(e) => run(() => updateRow('deliveries', d.id, { rider_id: e.target.value || null, ...(d.status === 'failed' ? { status: e.target.value ? 'given' : 'waiting' } : {}) }))}><option value="">Choose a rider…</option>{data.riders.filter((r) => r.active || r.id === d.rider_id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
          <div className="flex flex-wrap gap-2 mt-3"><ShareLink url={appLink(`/track/${d.id}`)} phone={d.phone} text={`Hello ${d.name}, follow your delivery from ${staff.businessName} here:`} whatsapp="Tell customer" />
            {d.order_id && <Button size="sm" onClick={() => setReceipt(d.order_id)}>Receipt</Button>}<Button size="sm" onClick={() => setEditing(d)}>Edit</Button>
            {d.status === 'failed' && <Button size="sm" onClick={() => run(() => updateRow('deliveries', d.id, { status: d.rider_id ? 'given' : 'waiting' }))}>Try again</Button>}</div>
        </article>))}</div>}
      {cash.length > 0 && <section className="mb-9"><Heading>Cash with riders</Heading><DataTable rows={cash} columns={[{ label: 'Rider', get: (d) => d.rider }, { label: 'Delivery', get: (d) => `${d.number}, ${d.name}` }, { label: 'Amount', right: true, get: (d) => naira(d.cash_got) }, { label: '', right: true, get: (d) => <Button size="sm" disabled={busy} onClick={() => run(() => rpc('rider_cash_in', { p_delivery: d.id }), `${naira(d.cash_got)} received from ${d.rider}. It is on the receipt.`)}>Cash received</Button> }]} /></section>}
      <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Riders</Heading><Button size="sm" onClick={() => setRider({})}>Add rider</Button></div>
      <div className="mb-9"><DataTable rows={data.riders} onRow={setRider} empty="Add your riders first. They do not need a Sellaris login." columns={[{ label: 'Name', get: (r) => r.name }, { label: 'Phone', get: (r) => r.phone }, { label: 'Status', get: (r) => <Badge tone={!r.active ? 'neutral' : live.some((d) => d.rider_id === r.id) ? 'info' : 'success'}>{!r.active ? 'Switched off' : live.some((d) => d.rider_id === r.id) ? 'Out' : 'Free'}</Badge> }, { label: 'Holding', right: true, get: (r) => naira(r.cash) }]} /></div>
      <Heading>Earlier</Heading>
      <DataTable rows={past} onRow={(d) => d.order_id && setReceipt(d.order_id)} empty="No finished deliveries yet." columns={[{ label: 'Delivery', get: (d) => `${d.number}, ${d.name}` }, { label: 'Status', get: (d) => <Badge tone={DELIVERY[d.status][1]}>{DELIVERY[d.status][0]}</Badge> }, { label: 'Rider', get: (d) => d.rider || '—' }, { label: 'Received by', get: (d) => d.received_by || '—' }, { label: 'When', get: (d) => fmtTime(d.finished_at) }]} />
      {editing && <DeliveryForm delivery={editing} riders={riders} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
      {rider && <RiderForm rider={rider} onClose={() => setRider(null)} onDone={() => { setRider(null); reload() }} />}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); reload() }} />}
    </div>
  )
}

export function DeliveryForm({ delivery: d, riders: given, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const { data: loaded } = useLoad(() => (given ? given : get(supabase.from('riders').select('id, name').eq('tenant_id', staff.tenant_id).eq('active', true).order('name'))), [staff.tenant_id])
  const [f, setF] = useState(Object.fromEntries(['name', 'phone', 'address', 'what', 'note', 'rider_id'].map((k) => [k, d[k] || ''])))
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]))
    if (await save(() => (d.id ? updateRow('deliveries', d.id, row) : get(supabase.from('deliveries').insert({ ...row, tenant_id: staff.tenant_id, branch_id: activeBranchId, order_id: d.order_id || null }))))) onDone()
  }
  const cancel = async () => { if (window.confirm('Cancel this delivery?') && await save(() => updateRow('deliveries', d.id, { status: 'cancelled' }))) onDone() }
  return (
    <Modal title={d.id ? `Delivery ${d.number}` : 'New delivery'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-4"><Field label="Deliver to"><Input value={f.name} maxLength={80} onChange={on('name')} required /></Field><Field label="Phone"><Input type="tel" value={f.phone} maxLength={20} onChange={on('phone')} required /></Field></div>
        <Field label="Address"><Textarea rows={2} minLength={5} maxLength={300} value={f.address} onChange={on('address')} required /></Field>
        <Field label="What is being delivered?"><Input value={f.what} maxLength={500} onChange={on('what')} placeholder="e.g. 10 cartons of water" /></Field>
        <Field label="Note for the rider"><Input value={f.note} maxLength={300} onChange={on('note')} placeholder="Optional, e.g. call at the gate" /></Field>
        <Field label="Rider"><Select value={f.rider_id} onChange={on('rider_id')} disabled={d.status === 'picked'}><option value="">Choose later</option>{(loaded || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save delivery" onCancel={onClose} />
        {d.id && <button type="button" className="text-left text-[13px] text-[var(--danger)]" disabled={busy} onClick={cancel}>Cancel delivery</button>}
      </form>
    </Modal>
  )
}

function RiderForm({ rider: r, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: r.name || '', phone: r.phone || '' })
  const submit = async (e) => { e.preventDefault(); const row = { name: f.name.trim(), phone: f.phone.trim() }; if (await save(() => (r.id ? updateRow('riders', r.id, row) : get(supabase.from('riders').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone() }
  const change = async (row) => { if (await save(() => updateRow('riders', r.id, row))) onDone() }
  return (
    <Modal title={r.id ? r.name : 'Add rider'} onClose={onClose}>
      {r.id && r.active && <div className="mb-5 p-4 rounded-[var(--radius)] bg-[var(--surface-2)]"><p className="text-[13.5px] mb-3">Send {r.name} this link once. It opens their own page with their deliveries. Anyone with the link can use it, so make a new one if their phone is lost.</p><ShareLink url={appLink(`/rider/${r.token}`)} phone={r.phone} text={`Hello ${r.name}, your deliveries for ${staff.businessName} are here. Keep this link:`} />
        {r.seen_at && r.lat && <a className={`${linkButton} mt-2`} target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.lat},${r.lng}`}>Last seen {fmtTime(r.seen_at)}</a>}</div>}
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Name"><Input value={f.name} minLength={2} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <Field label="Phone"><Input type="tel" value={f.phone} maxLength={20} onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save rider" onCancel={onClose} />
      </form>
      {r.id && <div className="flex gap-5 mt-4 text-[13px]"><button type="button" disabled={busy} className="text-[var(--violet)]" onClick={() => change({ token: crypto.randomUUID() })}>Make a new link</button><button type="button" disabled={busy} className={r.active ? 'text-[var(--danger)]' : 'text-[var(--violet)]'} onClick={() => change({ active: !r.active })}>{r.active ? 'Switch off this rider' : 'Switch on again'}</button></div>}
    </Modal>
  )
}
