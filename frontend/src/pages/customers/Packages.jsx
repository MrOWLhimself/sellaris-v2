import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { ReceiptSheet } from '@/components/ReceiptSheet'

const STATE = { active: ['Active', 'success'], unpaid: ['Not paid yet', 'warning'], ended: ['Ended', 'neutral'], used: ['All used', 'neutral'], cancelled: ['Cancelled', 'neutral'] }
const LENGTHS = [[30, '1 month'], [90, '3 months'], [180, '6 months'], [365, '1 year']]
const lasts = (days) => LENGTHS.find(([d]) => d === Number(days))?.[1] || `${days} days`
const gives = (p) => (p.kind === 'visits' ? `${p.visits} × ${p.item || 'service'}` : `${Number(p.percent_off)}% off everything`)
const list = (tenantId) => get(supabase.from('packages').select('id, kind, name, price, days, item_id, visits, percent_off, active, items(name)').eq('tenant_id', tenantId).order('name')).then((rows) => rows.map((p) => ({ ...p, item: p.items?.name })))

// Services paid for in advance, and memberships that take a percent off.
export default function Packages() {
  const { staff } = useAuth()
  const money = can(staff, 'finance')
  const { data, error, loading, reload } = useLoad(async () => { const [packages, holders] = await Promise.all([list(staff.tenant_id), rpc('package_holders', { p_tenant_id: staff.tenant_id })]); return { packages, holders } }, [staff.tenant_id])
  const [editing, setEditing] = useState(null)
  const [selling, setSelling] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [q, setQ] = useState('')
  const s = q.trim().toLowerCase()
  if (loading) return <Loading />
  const { packages, holders } = data || { packages: [], holders: [] }
  const rows = holders.filter((h) => !s || `${h.customer} ${h.phone || ''} ${h.name}`.toLowerCase().includes(s))
  return (
    <div>
      <PageIntro action={<div className="flex flex-wrap gap-2">{money && <Button onClick={() => setEditing({})}>New package</Button>}{packages.some((p) => p.active) && <Button variant="primary" onClick={() => setSelling(true)}>Sell one</Button>}</div>}>A package is several visits paid for in advance. A membership takes a percent off for as long as it lasts.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <Heading>What you offer</Heading>
      <div className="mb-8"><DataTable rows={packages} onRow={money ? setEditing : undefined} empty={money ? 'Nothing yet. Add a package such as 5 hair washes for the price of 4.' : 'Nothing yet. A manager adds packages here.'} columns={[
        { label: 'Name', get: (p) => <>{p.name}{!p.active && <Muted className="block">Not for sale now</Muted>}</> }, { label: 'What they get', get: gives }, { label: 'Lasts', get: (p) => lasts(p.days) }, { label: 'Price', right: true, get: (p) => naira(p.price) }]} /></div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3"><Heading className="mb-0!">Who has one</Heading><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or phone" aria-label="Search people with a package" className="max-w-[240px]" /></div>
      <DataTable rows={rows} onRow={(h) => setReceipt(h.order_id)} empty={s ? 'Nobody matches.' : 'Nobody yet.'} columns={[
        { label: 'Customer', get: (h) => <>{h.customer}{h.phone && <Muted className="block">{h.phone}</Muted>}</> }, { label: 'Package', get: (h) => <>{h.name}{h.kind === 'visits' && <Muted className="block">{Number(h.left)} of {h.visits} left</Muted>}</> }, { label: 'Until', get: (h) => fmtDate(h.ends_on) }, { label: 'Status', get: (h) => <Badge tone={STATE[h.state][1]}>{STATE[h.state][0]}</Badge> }]} />
      {editing && <PackageForm p={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
      {selling && <SellPackage packages={packages.filter((p) => p.active)} onClose={() => setSelling(false)} onDone={(id) => { setSelling(false); reload(); setReceipt(id) }} />}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); reload() }} />}
    </div>
  )
}

function PackageForm({ p, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ kind: p.kind || 'visits', name: p.name || '', price: p.price ? String(Number(p.price)) : '', days: String(p.days || 90), item_id: p.item_id || '', visits: p.visits || '', percent_off: p.percent_off ? String(Number(p.percent_off)) : '', active: p.active ?? true })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const { data: items } = useLoad(() => get(supabase.from('items').select('id, name, price, track_stock').eq('tenant_id', staff.tenant_id).eq('track_stock', false).is('parent_item_id', null).is('archived_at', null).order('name')), [staff.tenant_id])
  const one = items?.find((i) => i.id === f.item_id)
  const worth = one && Number(f.visits) > 0 ? Number(one.price) * Number(f.visits) : 0
  return (
    <Modal title={p.id ? p.name : 'New package'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('save_package', { p_tenant_id: staff.tenant_id, p_id: p.id || null, p: f }))) onDone() }}>
        <Field label="Kind"><Select value={f.kind} disabled={!!p.id} onChange={on('kind')}><option value="visits">Package of visits</option><option value="member">Membership with money off</option></Select></Field>
        <Field label="Name"><Input value={f.name} maxLength={80} onChange={on('name')} required placeholder={f.kind === 'visits' ? 'e.g. 5 hair washes' : 'e.g. Gold member'} /></Field>
        {f.kind === 'visits' ? <div className="grid grid-cols-[1fr_110px] gap-3"><Field label="Service"><Select value={f.item_id} onChange={on('item_id')} required><option value="">Choose…</option>{items?.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field><Field label="Visits"><Input type="number" min="1" max="500" value={f.visits} onChange={on('visits')} required /></Field></div>
          : <Field label="Percent off everything they buy"><Input type="number" min="0.01" max="100" step="any" value={f.percent_off} onChange={on('percent_off')} required /></Field>}
        <div className="grid grid-cols-2 gap-3"><Field label="Price" hint={worth > 0 ? `${naira(worth)} if paid one by one` : undefined}><Input type="number" min="1" step="any" value={f.price} onChange={on('price')} required /></Field>
          <Field label="Lasts"><Select value={f.days} onChange={on('days')}>{LENGTHS.map(([d, t]) => <option key={d} value={d}>{t}</option>)}{!LENGTHS.some(([d]) => d === Number(f.days)) && <option value={f.days}>{f.days} days</option>}</Select></Field></div>
        {p.id && <ToggleRow title="For sale" desc="People who already have it keep it." checked={f.active} onChange={(v) => setF({ ...f, active: v })} />}
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

function SellPackage({ packages, customer: known, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, setError, save } = useSave()
  const [customer, setCustomer] = useState(known || null)
  const [id, setId] = useState(packages.length === 1 ? packages[0].id : '')
  const p = packages.find((x) => x.id === id)
  async function submit(e) {
    e.preventDefault()
    if (!customer) { setError('Choose the customer.'); return }
    let order
    if (await save(async (p_key) => { order = await rpc('sell_package', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_package_id: id, p_customer_id: customer.id, p_key }) })) onDone(order)
  }
  return (
    <Modal title="Sell a package" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        {!known && <CustomerPicker value={customer} onChange={setCustomer} />}
        <Field label="Package"><Select value={id} onChange={(e) => setId(e.target.value)} required><option value="">Choose…</option>{packages.map((x) => <option key={x.id} value={x.id}>{x.name}, {naira(x.price)}</option>)}</Select></Field>
        {p && <Muted>{gives(p)}, for {lasts(p.days)}. It can be used once the payment is confirmed.</Muted>}
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Next, take payment" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

// On the customer's own page.
export function PackagesOf({ customer }) {
  const { staff } = useAuth()
  const { data, reload } = useLoad(async () => { const [mine, all] = await Promise.all([rpc('package_info', { p_customer_id: customer.id }), list(staff.tenant_id)]); return { mine, all: all.filter((p) => p.active) } }, [customer.id])
  const [selling, setSelling] = useState(false)
  const [receipt, setReceipt] = useState(null)
  if (!data || (!data.mine.length && !data.all.length)) return null
  return (
    <section className="mb-6"><Heading>Packages and memberships</Heading>
      {data.mine.length > 0 && <ul className="divide-y divide-[var(--line)] mb-2">{data.mine.map((p) => <li key={p.id}><button type="button" onClick={() => setReceipt(p.order_id)} className="w-full py-2.5 flex justify-between items-center gap-3 text-left text-[14px]"><span>{p.name}<Muted className="block">{p.kind === 'visits' ? `${Number(p.left)} of ${p.visits} left` : `${Number(p.percent_off)}% off`}, until {fmtDate(p.ends_on)}</Muted></span><Badge tone={STATE[p.state][1]}>{STATE[p.state][0]}</Badge></button></li>)}</ul>}
      {data.all.length > 0 && can(staff, 'sales') && <Button size="sm" onClick={() => setSelling(true)}>Sell a package</Button>}
      {selling && <SellPackage packages={data.all} customer={customer} onClose={() => setSelling(false)} onDone={(id) => { setSelling(false); setReceipt(id); reload() }} />}
      {receipt && <ReceiptSheet orderId={receipt} onClose={() => { setReceipt(null); reload() }} />}
    </section>
  )
}
