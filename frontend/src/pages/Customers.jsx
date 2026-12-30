import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, rpc, updateRow } from '@/lib/api'
import { can } from '@/lib/permissions'
import { hasTool } from '@/lib/tools'
import { fmtDate, naira, whatsappLink } from '@/lib/format'
import { AllergyField } from '@/components/OrderNotes'
import { PackagesOf } from '@/pages/customers/Packages'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { PayLink } from '@/components/PayLink'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { off } from '@/pages/customers/Offers'
import { ReceiptSheet, STATUS } from '@/components/ReceiptSheet'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export default function Customers() {
  const { staff } = useAuth()
  const [search, setSearch] = useState('')
  const [archived, setArchived] = useState(false)
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(() => getAll(() => {
    const q = supabase.from('customers').select('id, name, phone, email, loyalty_points, archived_at, birthday, no_promos, allergy').eq('tenant_id', staff.tenant_id)
    return (archived ? q.not('archived_at', 'is', null) : q.is('archived_at', null)).order('name').order('id')
  }), [staff.tenant_id, archived])
  const q = search.trim().toLowerCase()
  const rows = (data || []).filter((c) => !q || `${c.name} ${c.phone || ''} ${c.email || ''}`.toLowerCase().includes(q))
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>Add customer</Button>}>
        Points are added by themselves once a sale is paid. Open a customer to see what they bought.
      </PageIntro>
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, phone or email" aria-label="Search customers" className="max-w-[320px]" />
        <label className="text-[14px] flex gap-2 items-center"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="w-4 h-4 accent-[var(--brand)]" />Show removed</label>
      </div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <DataTable rows={rows} onRow={setEditing} empty={q ? 'No customer matches.' : archived ? 'No removed customers.' : 'No customers yet.'} columns={[
        { label: 'Name', get: (c) => c.name }, { label: 'Phone', get: (c) => c.phone || '—' }, { label: 'Email', get: (c) => c.email || '—' },
        { label: 'Points', right: true, get: (c) => Number(c.loyalty_points) },
      ]} />}
      {editing && <CustomerForm customer={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function CustomerForm({ customer, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: customer.name || '', phone: customer.phone || '', email: customer.email || '', month: customer.birthday?.slice(0, 2) || '', day: customer.birthday?.slice(3) || '', no_promos: !!customer.no_promos, allergy: customer.allergy || '' })
  const [openId, setOpenId] = useState(null)
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const { data: orders } = useLoad(async () => (customer.id
    ? get(supabase.from('orders').select('id, receipt_no, status, opened_at, order_items(qty, unit_price)').eq('customer_id', customer.id).neq('status', 'merged').order('opened_at', { ascending: false }).limit(20)) : []), [customer.id])
  const { data: offers } = useLoad(() => (customer.id ? rpc('customer_offers', { p_customer_id: customer.id }) : []), [customer.id])
  async function submit(e) {
    e.preventDefault()
    const row = { name: f.name.trim(), phone: f.phone.trim() || null, email: f.email.trim() || null, birthday: f.month && f.day ? `${f.month}-${f.day}` : null, no_promos: f.no_promos, allergy: f.allergy.trim() || null }
    if (await save(async () => {
      if (row.phone) {
        const same = await get(supabase.from('customers').select('id, name').eq('tenant_id', staff.tenant_id).eq('phone', row.phone).is('archived_at', null).limit(2))
        const other = same.find((c) => c.id !== customer.id)
        if (other) throw new Error(`${other.name} already has that phone number.`)
      }
      if (customer.id) await updateRow('customers', customer.id, row)
      else await get(supabase.from('customers').insert({ ...row, tenant_id: staff.tenant_id }))
    })) onDone()
  }
  const archive = async () => { if (await save(() => rpc('archive_record', { p_kind: 'customers', p_id: customer.id, p_restore: !!customer.archived_at }))) onDone() }
  return (
    <Modal title={customer.id ? customer.name : 'Add customer'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Name"><Input value={f.name} onChange={on('name')} required /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Phone"><Input type="tel" value={f.phone} onChange={on('phone')} /></Field>
          <Field label="Email"><Input type="email" value={f.email} onChange={on('email')} /></Field>
          <Field label="Birthday month"><Select value={f.month} onChange={(e) => setF({ ...f, month: e.target.value, day: e.target.value ? f.day || '01' : '' })}><option value="">Not known</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</Select></Field>
          <Field label="Day"><Select value={f.day} disabled={!f.month} onChange={on('day')}>{!f.month && <option value="">—</option>}{f.month && Array.from({ length: new Date(2024, Number(f.month), 0).getDate() }, (_, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{i + 1}</option>)}</Select></Field>
        </div>
        {(hasTool(staff, 'bar_flow') || hasTool(staff, 'appointments') || hasTool(staff, 'pharmacy') || f.allergy) && <AllergyField value={f.allergy} onChange={(v) => setF({ ...f, allergy: v })} />}
        {customer.id && <label className="text-[14px] flex gap-2 items-center"><input type="checkbox" checked={f.no_promos} onChange={(e) => setF({ ...f, no_promos: e.target.checked })} className="w-4 h-4 accent-[var(--brand)]" />Do not send them offers</label>}
        {offers?.length > 0 && <p className="text-[14.5px] p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">Theirs to use: {offers.map((o) => `${o.code}, ${off(o)}${o.ends_on ? ` until ${fmtDate(o.ends_on)}` : ''}`).join('; ')}</p>}
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} onCancel={onClose} />
      </form>
      {customer.id && (
        <>
          <div className="flex gap-4 text-[14px] mb-5">
            {customer.phone && <a className="text-[var(--brand)]" href={whatsappLink(customer.phone, `Hello ${customer.name}, `)} target="_blank" rel="noreferrer">Message on WhatsApp</a>}
            {(customer.archived_at || can(staff, 'finance') || can(staff, 'settings')) && <button onClick={archive} disabled={busy} className={customer.archived_at ? 'text-[var(--brand)]' : 'text-[var(--danger)]'}>{customer.archived_at ? 'Bring back' : 'Remove customer'}</button>}
          </div>
          {hasTool(staff, 'wholesale') && can(staff, 'finance') && <Terms customer={customer} />}
          {hasTool(staff, 'appointments') && <PackagesOf customer={customer} />}
          <Wallet customer={customer} />
          <Heading>Recent purchases</Heading>
          {!orders?.length ? <Muted>Nothing bought yet.</Muted> : (
            <ul className="divide-y divide-[var(--line)]">{orders.map((o) => (
              <li key={o.id}><button onClick={() => setOpenId(o.id)} className="w-full py-2.5 flex justify-between items-center text-[14px]"><span>Receipt {o.receipt_no}, {fmtDate(o.opened_at)}</span>
                <span className="flex gap-2 items-center"><Badge tone={STATUS[o.status]?.[1]}>{STATUS[o.status]?.[0]}</Badge>{naira(o.order_items.reduce((s, l) => s + l.qty * l.unit_price, 0))}</span></button></li>
            ))}</ul>
          )}
          {openId && <ReceiptSheet orderId={openId} onClose={() => setOpenId(null)} />}
        </>
      )}
    </Modal>
  )
}

// Their price list, and the most they may owe.
function Terms({ customer }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const { data, reload } = useLoad(async () => { const [t, lists] = await Promise.all([rpc('customer_terms', { p_customer_id: customer.id }), get(supabase.from('price_lists').select('id, name').eq('tenant_id', staff.tenant_id).order('name'))]); return { t, lists } }, [customer.id])
  const [f, setF] = useState(null)
  if (!data) return null
  const { t, lists } = data; const now = f || { list: t.list_id || '', limit: t.limit == null ? '' : String(Number(t.limit)) }
  const submit = async (e) => { e.preventDefault(); if (await save(() => rpc('set_customer_terms', { p_customer_id: customer.id, p_list_id: now.list || null, p_limit: now.limit === '' ? null : Number(now.limit) }))) { await reload(); setF(null) } }
  return (
    <section className="mb-6"><Heading>Prices and credit</Heading><ErrorText>{error}</ErrorText>
      <form onSubmit={submit}><div className="grid grid-cols-2 gap-3"><Field label="Price list"><Select value={now.list} onChange={(e) => setF({ ...now, list: e.target.value })}><option value="">Usual prices</option>{lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field><Field label="Most they may owe"><Input type="number" min="0" step="0.01" value={now.limit} onChange={(e) => setF({ ...now, limit: e.target.value })} placeholder="No limit" /></Field></div>
        <div className="flex items-center justify-between gap-3 mt-3 min-h-10"><Muted>They owe {naira(t.owes)} now{t.limit != null && Number(t.limit) > Number(t.owes) ? `, so they can take ${naira(t.limit - t.owes)} more on credit` : t.limit != null ? ', which is their limit' : ''}.</Muted>{f && <Button size="sm" type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>}</div></form></section>)
}

// Money the customer paid in advance. It is theirs until they spend it.
function Wallet({ customer }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, setError, save } = useSave()
  const { data, reload } = useLoad(() => rpc('wallet_info', { p_customer_id: customer.id }), [customer.id])
  const { data: account } = useLoad(() => rpc('pay_account', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const [act, setAct] = useState(null) // add | out | link
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const [key, setKey] = useState('')
  const [linkFor, setLinkFor] = useState(null)
  const start = (a) => { setAct(a); setAmount(''); setKey(crypto.randomUUID()); setError(null) }
  async function submit(e) {
    e.preventDefault()
    if (act === 'link') { setLinkFor(Number(amount)); return }
    if (await save(() => rpc('wallet_move', { p_customer_id: customer.id, p_amount: act === 'out' ? -Number(amount) : Number(amount), p_method: method, p_note: null, p_branch_id: activeBranchId, p_key: key }))) { setAct(null); reload() }
  }
  if (!data) return null
  const balance = Number(data.balance)
  return (
    <section className="mb-6">
      <Heading>Wallet: {naira(balance)}</Heading>
      <ErrorText>{error}</ErrorText>
      {!act && <div className="flex flex-wrap gap-2 mb-2"><Button size="sm" onClick={() => start('add')}>Add money</Button>{account && <Button size="sm" onClick={() => start('link')}>Add by QR or link</Button>}{balance > 0 && can(staff, 'finance') && <Button size="sm" onClick={() => start('out')}>Pay out</Button>}</div>}
      {act && !linkFor && (
        <form onSubmit={submit} className="p-4 bg-[var(--surface-2)] rounded-[var(--radius)] grid grid-cols-2 gap-3">
          <Field label={act === 'out' ? 'Amount to pay out' : 'Amount to add'}><Input type="number" min="1" step="0.01" max={act === 'out' ? balance : undefined} value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
          {act !== 'link' && <Field label="Paid by"><Select value={method} onChange={(e) => setMethod(e.target.value)}><option value="cash">Cash</option><option value="transfer">Transfer</option><option value="card">Card</option></Select></Field>}
          <div className="col-span-2 -mt-3"><SaveBar busy={busy} label={act === 'link' ? 'Show the code' : act === 'out' ? 'Pay out' : 'Add money'} onCancel={() => setAct(null)} /></div>
        </form>
      )}
      {linkFor && <PayLink kind="wallet" id={customer.id} amount={linkFor} phone={customer.phone} business={staff.businessName} onPaid={reload} onClose={() => { setLinkFor(null); setAct(null) }} />}
      {data.entries.length > 0 && <ul className="divide-y divide-[var(--line)] text-[14px]">{data.entries.slice(0, 6).map((e, i) => <li key={i} className="py-2 flex justify-between"><span>{e.note}<Muted className="block">{fmtDate(e.at)}</Muted></span><span className="tabular-nums">{e.amount < 0 ? '-' : '+'}{naira(Math.abs(e.amount))}</span></li>)}</ul>}
    </section>
  )
}
