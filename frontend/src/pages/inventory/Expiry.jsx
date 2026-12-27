import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { submitAction, WAITING } from '@/lib/actions'
import { downloadCsv, fmtDate, fmtTime, naira, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const num = (n) => Number(n).toLocaleString('en-NG')
export function ExpiryBadge({ days }) {
  if (days == null) return <Badge>No date</Badge>
  if (days < 0) return <Badge tone="danger">Expired</Badge>
  return <Badge tone={days <= 30 ? 'danger' : days <= 90 ? 'warning' : 'success'}>{days === 0 ? 'Today' : days === 1 ? '1 day left' : `${days} days left`}</Badge>
}

export default function Expiry() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(() => rpc('expiry_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const [show, setShow] = useState('90')
  const [open, setOpen] = useState(null)
  const [dating, setDating] = useState(null)
  const [said, setSaid] = useState(null)
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const rows = data.batches.filter((b) => (show === 'all' ? true : show === 'expired' ? b.days < 0 : b.days != null && b.days <= Number(show)))
  const expired = data.batches.filter((b) => b.days < 0)
  const done = (m) => { setOpen(null); setDating(null); setSaid(m); reload() }
  return (
    <div>
      <PageIntro action={<Button onClick={() => downloadCsv('expiry-dates.csv', ['Item', 'Batch', 'Expires', 'Quantity', 'Store', 'Supplier', 'Cost value'], rows.map((b) => [b.item, b.batch_no, b.expires_on, b.qty, b.branch, b.supplier, b.value]))}>Download</Button>}>
        The batch that expires first is always sold first. Expired stock cannot be sold. To use this for an item, open the item and turn on “This item expires”.
      </PageIntro>
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      {expired.length > 0 && <p role="alert" className="text-[14.5px] p-4 mb-5 rounded-[var(--radius)] bg-[var(--danger-bg)] text-[var(--danger)]">{expired.length === 1 ? 'One batch has' : `${expired.length} batches have`} expired, worth {naira(expired.reduce((s, b) => s + Number(b.value), 0))} at cost. Take them off the shelf, then open each one to write it off.</p>}
      {data.loose.length > 0 && <section className="mb-7"><Heading>Stock with no expiry date yet</Heading>
        <DataTable rows={data.loose.map((l) => ({ ...l, id: l.item_id + l.branch_id }))} onRow={setDating} columns={[{ label: 'Item', get: (l) => l.item }, { label: 'Store', get: (l) => l.branch }, { label: 'Quantity', right: true, get: (l) => num(l.qty) }, { label: '', get: (l) => <Button size="sm" onClick={(e) => { e.stopPropagation(); setDating(l) }}>Add the date</Button> }]} /></section>}
      <Field label="Show" className="max-w-[240px] mb-4"><Select value={show} onChange={(e) => setShow(e.target.value)}><option value="expired">Already expired</option><option value="30">Expiring within 30 days</option><option value="90">Expiring within 90 days</option><option value="180">Expiring within 180 days</option><option value="all">Every batch in stock</option></Select></Field>
      <DataTable rows={rows} onRow={setOpen} empty={data.batches.length ? 'Nothing in this period.' : 'No batches yet. They appear when you receive a purchase order for an item that expires.'} columns={[
        { label: 'Item', get: (b) => b.item }, { label: 'Batch', get: (b) => b.batch_no || '—' }, { label: 'Expires', get: (b) => fmtDate(b.expires_on) }, { label: '', get: (b) => <ExpiryBadge days={b.days} /> },
        { label: 'Store', get: (b) => b.branch }, { label: 'Quantity', right: true, get: (b) => num(b.qty) }, { label: 'Cost', right: true, get: (b) => naira(b.value) },
      ]} />
      {open && <Batch b={open} onClose={() => setOpen(null)} onDone={done} />}
      {dating && <DateForm l={dating} onClose={() => setDating(null)} onDone={() => done('Date saved.')} />}
    </div>
  )
}

function Batch({ b, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ no: b.batch_no || '', expires: b.expires_on || '' })
  const { data: buyers } = useLoad(() => rpc('batch_buyers', { p_id: b.id }), [b.id])
  async function writeOff() {
    if (!window.confirm(`Take ${num(b.qty)} ${b.item} out of stock as expired?`)) return
    let now
    if (await save(async (key) => { now = await submitAction(staff, 'stock', { branch_id: b.branch_id, reason: 'expired', note: b.batch_no ? `Batch ${b.batch_no}` : null, lines: [{ item_id: b.item_id, qty: -Number(b.qty) }] }, null, key) })) onDone(now ? 'Written off. The loss shows in your accounts.' : WAITING)
  }
  return (
    <Modal title={b.item} onClose={onClose}>
      <p className="text-[14.5px] mb-4 flex flex-wrap items-center gap-2">{num(b.qty)} at {b.branch}{b.supplier && `, from ${b.supplier}`} <ExpiryBadge days={b.days} /></p>
      <form className="grid grid-cols-2 gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('edit_batch', { p_id: b.id, p_batch_no: f.no, p_expires: f.expires || null }))) onDone('Batch changed.') }}>
        <Field label="Batch number"><Input value={f.no} maxLength={60} onChange={(e) => setF({ ...f, no: e.target.value })} /></Field>
        <Field label="Expiry date"><Input type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} required /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save changes" /></div>
      </form>
      {b.days < 0 && <Button variant="danger" className="mt-4" disabled={busy} onClick={writeOff}>Write off {num(b.qty)}</Button>}
      <Heading className="mt-6">Who bought from this batch</Heading>
      {!buyers?.length ? <Muted>No sales from it yet.</Muted> : <ul className="divide-y divide-[var(--line)] text-[14px]">{buyers.map((x, i) => <li key={i} className="py-2 flex justify-between gap-3"><span>{x.customer || 'No name taken'}<Muted className="block">Receipt {x.receipt_no}, {fmtTime(x.at)}</Muted></span><span className="text-right">{num(x.qty)}{x.phone && <a className="block text-[var(--violet)]" target="_blank" rel="noreferrer" href={whatsappLink(x.phone, `Hello, about the ${b.item} you bought from ${staff.businessName}: `)}>Message</a>}</span></li>)}</ul>}
    </Modal>
  )
}

function DateForm({ l, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ no: '', expires: '', qty: l.qty })
  return (
    <Modal title={`When does ${l.item} expire?`} onClose={onClose}>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('label_batch', { p_branch_id: l.branch_id, p_item_id: l.item_id, p_batch_no: f.no, p_expires: f.expires || null, p_qty: Number(f.qty) }))) onDone() }}>
        <Muted>{num(l.qty)} at {l.branch} have no date. If the packs have different dates, save them one group at a time.</Muted>
        <div className="grid grid-cols-2 gap-4"><Field label="Expiry date"><Input type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} required /></Field>
          <Field label="Quantity"><Input type="number" min="0" step="any" max={l.qty} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} required /></Field></div>
        <Field label="Batch number"><Input value={f.no} maxLength={60} onChange={(e) => setF({ ...f, no: e.target.value })} placeholder="Optional, printed on the pack" /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}
