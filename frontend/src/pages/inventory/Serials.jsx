import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, rpc, stockable } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate, today, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { Scanner, canScan } from '@/components/Scanner'
import { ReceiptSheet } from '@/components/ReceiptSheet'

const STATE = { in_stock: ['In stock', 'info'], sold: ['Sold', 'success'], returned: ['Returned', 'warning'], removed: ['Removed', 'neutral'] }
const CLAIM = { received: 'Received', sent_out: 'Sent for repair', repaired: 'Repaired', replaced: 'Replaced', refused: 'Refused', collected: 'Collected' }

export default function Serials() {
  const { staff } = useAuth()
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(null)
  const [adding, setAdding] = useState(false)
  const [scan, setScan] = useState(false)
  const [said, setSaid] = useState(null)
  useEffect(() => { const t = setTimeout(() => setSearch(q), 250); return () => clearTimeout(t) }, [q])
  const { data, error, loading, reload } = useLoad(() => rpc('serial_list', { p_tenant_id: staff.tenant_id, p_search: search, p_status: status || null }), [staff.tenant_id, search, status])
  const now = data?.find((s) => s.id === open)
  return (
    <div>
      <PageIntro action={can(staff, 'inventory') && <Button variant="primary" onClick={() => { setSaid(null); setAdding(true) }}>Add serial numbers</Button>}>Type or scan a serial number or IMEI to see who bought it and whether its warranty still counts.</PageIntro>
      <GoodText>{said}</GoodText>
      <div className="flex flex-wrap gap-3 mb-4"><Input className="max-w-[340px]" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search serial numbers" placeholder="Serial number, item, customer or phone" />{canScan() && <Button className="h-11" onClick={() => setScan(true)}>Scan</Button>}
        <Select className="max-w-[200px]" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="in_stock">In stock</option><option value="sold">Sold</option><option value="claims">In for repair</option><option value="returned">Returned</option></Select></div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <DataTable rows={data || []} onRow={(s) => setOpen(s.id)} empty={q || status ? 'Nothing matches.' : 'No serial numbers yet. Open an item and turn on “Record serial numbers”, then add them here.'} columns={[
        { label: 'Serial number', get: (s) => s.serial }, { label: 'Item', get: (s) => s.item }, { label: 'Status', get: (s) => <Badge tone={STATE[s.status][1]}>{STATE[s.status][0]}</Badge> }, { label: 'Customer', get: (s) => s.customer || '—' }, { label: 'Warranty', get: (s) => <Warranty s={s} /> },
      ]} />}
      {now && <One s={now} onClose={() => setOpen(null)} reload={reload} />}
      {adding && <AddSerials onClose={() => setAdding(false)} onDone={(n) => { setAdding(false); setSaid(`${n} added.`); reload() }} />}
      {scan && <Scanner title="Scan the serial number" onClose={() => setScan(false)} onCode={(c) => { setQ(c); setScan(false) }} />}
    </div>
  )
}
const Warranty = ({ s }) => (s.status !== 'sold' ? '—' : !s.warranty_until ? <Muted>None</Muted> : s.warranty_until >= today() ? <Badge tone="success">Until {fmtDate(s.warranty_until)}</Badge> : <Badge tone="danger">Ended {fmtDate(s.warranty_until)}</Badge>)

function One({ s, onClose, reload }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [problem, setProblem] = useState('')
  const [receipt, setReceipt] = useState(false)
  const run = async (fn) => { if (await save(fn)) { setProblem(''); reload() } }
  const claims = s.claims || []; const active = claims.some((c) => !['refused', 'collected'].includes(c.status))
  return (
    <Modal title={s.serial} onClose={onClose}>
      <div className="text-[14.5px] grid gap-1 mb-5"><span className="font-medium">{s.item}</span>
        {s.sold_at ? <span>Sold {fmtDate(s.sold_at)}{s.customer ? ` to ${s.customer}` : ''}</span> : <span>At {s.branch || 'no store'}</span>}<span className="mt-1"><Warranty s={s} /></span></div>
      <div className="flex flex-wrap gap-2 mb-5">{s.order_id && <Button size="sm" onClick={() => setReceipt(true)}>Receipt {s.receipt_no}</Button>}
        {s.phone && <a className="inline-flex items-center h-10 md:h-9 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px] font-semibold" target="_blank" rel="noreferrer" href={whatsappLink(s.phone, `Hello ${s.customer}, about your ${s.item} from ${staff.businessName}: `)}>WhatsApp</a>}
        {can(staff, 'inventory') && s.status === 'sold' && <Button size="sm" disabled={busy} onClick={() => run(() => rpc('set_serial', { p_id: s.id, p_status: 'returned' }))}>Customer returned it</Button>}
        {can(staff, 'inventory') && ['returned', 'removed'].includes(s.status) && <Button size="sm" disabled={busy} onClick={() => run(() => rpc('set_serial', { p_id: s.id, p_status: 'in_stock' }))}>Back in stock</Button>}
        {can(staff, 'inventory') && s.status === 'in_stock' && <Button size="sm" disabled={busy} onClick={() => run(() => rpc('set_serial', { p_id: s.id, p_status: 'removed' }))}>Remove</Button>}</div>
      <ErrorText>{error}</ErrorText>
      {(s.status === 'sold' || claims.length > 0) && <Heading>Repairs and warranty claims</Heading>}
      {claims.map((c) => <Claim key={c.id + c.status} c={c} busy={busy} onSave={(status, outcome) => run(() => rpc('save_claim', { p_serial_id: s.id, p_claim_id: c.id, p_problem: null, p_status: status, p_outcome: outcome }))} />)}
      {s.status === 'sold' && !active && <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => rpc('save_claim', { p_serial_id: s.id, p_claim_id: null, p_problem: problem, p_status: null, p_outcome: null })) }}>
        <Field label="What is wrong with it?"><Textarea rows={2} maxLength={500} value={problem} onChange={(e) => setProblem(e.target.value)} required minLength={3} /></Field><Button type="submit" className="justify-self-start" disabled={busy}>Receive for repair</Button></form>}
      {receipt && <ReceiptSheet orderId={s.order_id} onClose={() => setReceipt(false)} />}
    </Modal>
  )
}
function Claim({ c, busy, onSave }) {
  const [status, setStatus] = useState(c.status)
  const [outcome, setOutcome] = useState(c.outcome || '')
  return (
    <form className="p-4 mb-3 rounded-[var(--radius)] bg-[var(--surface-2)] grid gap-3" onSubmit={(e) => { e.preventDefault(); onSave(status, outcome) }}>
      <div className="text-[14.5px]">{c.problem}<Muted className="block">Received {fmtDate(c.at)}</Muted></div>
      <div className="grid sm:grid-cols-2 gap-3"><Field label="Now"><Select value={status} onChange={(e) => setStatus(e.target.value)}>{Object.entries(CLAIM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field><Field label="Note"><Input value={outcome} maxLength={500} onChange={(e) => setOutcome(e.target.value)} placeholder="e.g. Screen changed" /></Field></div>
      <Button size="sm" type="submit" className="justify-self-end" disabled={busy || (status === c.status && outcome === (c.outcome || ''))}>Save</Button>
    </form>
  )
}
function AddSerials({ onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId, availableBranches } = useBranch()
  const { busy, error, setError, save } = useSave()
  const { data: items } = useLoad(async () => stockable(await get(supabase.from('items').select('id, name, parent_item_id, archived_at').eq('tenant_id', staff.tenant_id).eq('track_serials', true).is('archived_at', null).order('name'))), [staff.tenant_id])
  const [f, setF] = useState({ item: '', branch: activeBranchId || '', text: '' })
  const [scan, setScan] = useState(false)
  const list = f.text.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)
  async function submit(e) {
    e.preventDefault()
    if (new Set(list.map((x) => x.toUpperCase())).size !== list.length) { setError('The same number is in the list twice.'); return }
    let n
    if (await save(async () => { n = await rpc('add_serials', { p_item_id: f.item, p_branch_id: f.branch, p_serials: list }) })) onDone(n)
  }
  return (
    <Modal title="Add serial numbers" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        {items && !items.length && <p className="text-[14.5px]">First open the item in Inventory and turn on “Record serial numbers”.</p>}
        <Field label="Item"><Select value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} required><option value="">Choose…</option>{(items || []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>
        <Field label="Store"><Select value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} required>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Serial numbers or IMEI" hint={list.length ? `${list.length} in the list` : 'One on each line. This does not change the stock count.'}><Textarea rows={6} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} required /></Field>
        {canScan() && <Button type="button" className="justify-self-start" onClick={() => setScan(true)}>Scan the next one</Button>}
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Add to the list" onCancel={onClose} />
      </form>
      {scan && <Scanner title="Scan the serial number" onClose={() => setScan(false)} onCode={(c) => { setF((x) => ({ ...x, text: `${x.text.trim()}${x.text.trim() ? '\n' : ''}${c}\n` })); setScan(false) }} />}
    </Modal>
  )
}
