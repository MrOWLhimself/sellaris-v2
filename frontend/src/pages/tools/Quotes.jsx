import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, rpc, stockable } from '@/lib/api'
import { can } from '@/lib/permissions'
import { appLink, hasTool } from '@/lib/tools'
import { saleTotals } from '@/lib/money'
import { addDays, CURRENCIES, fmtDate, money as inCurrency, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { EmailButton } from '@/components/EmailButton'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Label, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { lockedBy } from '@/lib/plans'
import { ManyInvoices } from '@/pages/tools/ManyInvoices'
import { ShareLink } from '@/components/ShareLink'
import { JobForm } from '@/pages/tools/Jobs'

function stateOf(q) {
  if (q.status === 'invoiced') {
    if (q.order_status === 'settled') return ['Paid', 'success']
    if (q.order_status === 'voided') return ['Cancelled', 'neutral']
    return q.due_date && q.due_date < today() ? ['Overdue', 'danger'] : Number(q.paid) > 0 ? ['Part paid', 'warning'] : ['Not paid yet', 'warning']
  }
  if (q.status === 'sent' && q.valid_until && q.valid_until < today()) return ['Expired', 'neutral']
  return { draft: ['Draft', 'neutral'], sent: ['Sent', 'info'], accepted: ['Accepted', 'success'], declined: ['Declined', 'danger'] }[q.status]
}
// An invoice is always owed in naira. A quotation is in its own currency.
const inOwn = (q) => q.currency && (q.status !== 'invoiced' || Math.abs(Number(q.order_total) - q.totals.total * q.fx_rate) <= 2 + 0.01 * q.lines.reduce((n, l) => n + Number(l.qty), 0)) ? q.currency : null
const totalOf = (q) => Number(q.status === 'invoiced' ? q.order_total : q.totals.total)

export default function Quotes() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(() => rpc('quote_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const [tab, setTab] = useState('quotes')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(null)
  const s = q.trim().toLowerCase()
  const money = can(staff, 'finance')
  const { data: repeats, reload: reloadRepeats } = useLoad(() => (money ? rpc('repeat_list', { p_tenant_id: staff.tenant_id }) : []), [staff.tenant_id, money])
  const [changing, setChanging] = useState(null)
  const [many, setMany] = useState(false)
  const rows = (data || []).filter((x) => (tab === 'invoices') === (x.status === 'invoiced')).filter((x) => !s || `${x.number} ${x.receipt_no || ''} ${x.customer} ${x.title || ''} ${x.phone || ''}`.toLowerCase().includes(s))
  const owed = (data || []).filter((x) => x.order_status === 'on_account').reduce((sum, x) => sum + totalOf(x) - Number(x.paid), 0)
  const now = data?.find((x) => x.id === open)
  return (
    <div>
      <PageIntro title="Quotations and invoices" action={<div className="flex flex-wrap gap-2">{money && !lockedBy(staff, 'many_invoices') && <Button onClick={() => setMany(true)}>Invoice many customers</Button>}<Button variant="primary" onClick={() => setEditing({})}>New quotation</Button></div>}>Send a price, let the customer accept it on their phone, then turn it into an invoice.</PageIntro>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[['quotes', 'Quotations'], ['invoices', 'Invoices'], ...(repeats?.length ? [['repeats', 'Every month']] : [])].map(([k, l]) => <Button key={k} aria-pressed={tab === k} variant={tab === k ? 'primary' : 'secondary'} onClick={() => setTab(k)}>{l}</Button>)}
        {tab !== 'repeats' && <Input className="max-w-[260px]" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" placeholder="Customer, number or title" />}
        {tab === 'invoices' && owed > 0 && <span className="text-[14.5px] ml-auto">Still to be paid: <span className="font-semibold">{naira(owed)}</span></span>}
      </div>
      <ErrorText>{error}</ErrorText>
      {tab === 'repeats' ? <DataTable rows={repeats || []} onRow={setChanging} empty="Nothing repeats." columns={[
        { label: 'Customer', get: (x) => <>{x.customer}{x.title && <Muted className="block">{x.title}</Muted>}</> }, { label: 'Next invoice', get: (x) => (x.active ? fmtDate(x.next_on) : '—') }, { label: 'Made', right: true, get: (x) => Number(x.made) },
        { label: 'Status', get: (x) => <><Badge tone={!x.active ? 'neutral' : x.problem ? 'danger' : 'success'}>{!x.active ? 'Stopped' : x.problem ? 'Needs attention' : 'On'}</Badge>{x.active && x.problem && <Muted className="block mt-1 max-w-[260px]">{x.problem}</Muted>}</> }, { label: 'Each month', right: true, get: (x) => naira(x.total) },
      ]} /> : loading ? <Loading /> : <DataTable rows={rows} onRow={(x) => setOpen(x.id)} empty={s ? 'Nothing matches.' : tab === 'quotes' ? 'No quotations yet.' : 'No invoices yet. Open an accepted quotation and turn it into an invoice.'} columns={[
        { label: 'Number', get: (x) => (tab === 'quotes' ? x.number : x.receipt_no) }, { label: 'Customer', get: (x) => <>{x.customer}{x.title && <Muted className="block">{x.title}</Muted>}</> },
        { label: tab === 'quotes' ? 'Good until' : 'Due', get: (x) => fmtDate(tab === 'quotes' ? x.valid_until : x.due_date) }, { label: 'Status', get: (x) => { const [t, tone] = stateOf(x); return <Badge tone={tone}>{t}</Badge> } },
        { label: 'Total', right: true, get: (x) => inCurrency(totalOf(x), x.status !== 'invoiced' && x.currency) },
      ]} />}
      {many && <ManyInvoices Lines={Lines} onClose={() => setMany(false)} onDone={() => { setTab('invoices'); reload() }} />}
      {editing && <QuoteForm quote={editing} earlier={data || []} onClose={() => setEditing(null)} onDone={async (id) => { setEditing(null); await reload(); setTab('quotes'); setOpen(id) }} />}
      {now && !editing && <One q={now} reload={reload} onClose={() => setOpen(null)} onEdit={() => setEditing(now)} onInvoiced={() => setTab('invoices')} onRepeat={async () => { await reloadRepeats(); await reload() }} />}
      {changing && <Modal title={changing.customer} onClose={() => setChanging(null)}><RepeatForm repeat={changing} onCancel={() => setChanging(null)} onDone={async () => { setChanging(null); await reloadRepeats(); reload() }} /></Modal>}
    </div>
  )
}

// The same invoice, made and sent by itself on one day of every month.
function RepeatForm({ quote, repeat, onCancel, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const soon = () => { const d = addDays(today(), 28); return Number(d.slice(8)) > 28 ? `${d.slice(0, 8)}28` : d }
  const [f, setF] = useState({ first_on: repeat?.next_on && repeat.next_on >= today() ? repeat.next_on : soon(), due_days: String(repeat?.due_days ?? 7), ends_on: repeat?.ends_on || '' })
  const send = async (p) => { if (await save(() => rpc('save_repeat', { p_tenant_id: staff.tenant_id, p_id: repeat?.id || null, p }))) onDone() }
  return (
    <form className={repeat ? '' : 'mt-4 p-4 rounded-[var(--radius)] bg-[var(--surface-2)]'} onSubmit={(e) => { e.preventDefault(); send({ ...f, ...(quote ? { quote_id: quote.id } : { active: true }) }) }}>
      {repeat && <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[14.5px] mb-4">{repeat.lines.map((l, i) => <li key={i} className="py-2 flex justify-between gap-3"><span>{Number(l.qty)} × {l.name}</span><span className="tabular-nums">{naira(l.qty * l.price)}</span></li>)}</ul>}
      <Muted className="block mb-3">On that day of every month Sellaris makes the invoice{quote ? ' with the same work and prices' : ''}, tells you, and texts it to the customer if payment reminders are switched on.</Muted>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3"><Field label={repeat ? 'Next invoice' : 'First one'} hint="From the 1st to the 28th"><Input type="date" min={today()} value={f.first_on} onChange={(e) => setF({ ...f, first_on: e.target.value })} required /></Field><Field label="Days to pay"><Input type="number" min="0" max="90" value={f.due_days} onChange={(e) => setF({ ...f, due_days: e.target.value })} required /></Field><Field label="Last day"><Input type="date" min={f.first_on} value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} /></Field></div>
      <div className="mt-3"><ErrorText>{error}</ErrorText></div>
      <SaveBar busy={busy} label={repeat ? (repeat.active ? 'Save changes' : 'Start again') : 'Repeat every month'} onCancel={onCancel} />
      {repeat?.active && <button type="button" disabled={busy} className="mt-3 min-h-11 text-[14px] text-[var(--danger)]" onClick={() => { if (window.confirm(`Stop the monthly invoice for ${repeat.customer}?`)) send({ active: false }) }}>Stop it</button>}
    </form>
  )
}

function One({ q, reload, onClose, onEdit, onInvoiced, onRepeat }) {
  const { staff } = useAuth()
  const { activeBranchId, availableBranches } = useBranch()
  const { busy, error, save } = useSave()
  const [making, setMaking] = useState(false)
  const [repeating, setRepeating] = useState(false)
  const [due, setDue] = useState(new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA'))
  const [branch, setBranch] = useState(q.branch_id || activeBranchId || '')
  const [receipt, setReceipt] = useState(false)
  const [job, setJob] = useState(false)
  const [said, setSaid] = useState(null)
  const invoiced = q.status === 'invoiced'
  const run = async (fn) => { if (await save(fn)) { await reload(); return true } return false }
  const sent = () => { if (q.status === 'draft') run(() => rpc('quote_status', { p_id: q.id, p_status: 'sent' })) }
  const [state, tone] = stateOf(q)
  const own = inOwn(q); const face = q.status !== 'invoiced' ? q.currency : null // the currency of the total to pay
  return (
    <Modal title={invoiced ? `Invoice ${q.receipt_no}` : `Quotation ${q.number}`} onClose={onClose}>
      <div className="flex justify-between gap-3 mb-4 text-[14.5px]"><div><div className="font-medium">{q.customer}</div>{q.title && <Muted>{q.title}</Muted>}</div><Badge tone={tone}>{state}</Badge></div>
      <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[14.5px] mb-3">{q.lines.map((l, i) => <li key={i} className="py-2 flex justify-between gap-3"><span>{Number(l.qty)} × {l.name}</span><span className="tabular-nums">{inCurrency(l.qty * l.price, q.currency)}</span></li>)}</ul>
      <div className="text-[14.5px] grid gap-1 mb-4">{Number(q.totals.discount) > 0 && <Row l="Discount" v={-q.totals.discount} c={q.currency} />}{Number(q.totals.vat) > 0 && <Row l="VAT" v={q.totals.vat} c={q.currency} />}<div className="font-semibold text-[16px]">{own && invoiced && <Row l={`Total in ${CURRENCIES[own]}`} v={q.totals.total} c={own} />}<Row l={invoiced && q.currency ? 'Total in naira' : 'Total'} v={totalOf(q)} c={face} /></div>{q.currency && <Muted>One {q.currency} is {naira(q.fx_rate)}{!invoiced && `, so this is ${naira(Math.round(q.totals.total * q.fx_rate))} in your records`}.</Muted>}{Number(q.deposit_pct) > 0 && <Row l={`Deposit to start (${Number(q.deposit_pct)}%)`} v={face ? (totalOf(q) * q.deposit_pct) / 100 : Math.round((totalOf(q) * q.deposit_pct) / 100)} c={face} />}{invoiced && Number(q.paid) > 0 && <><Row l="Paid" v={q.paid} /><Row l="Left to pay" v={totalOf(q) - q.paid} /></>}</div>
      {q.answered_by && <p className="text-[14px] mb-4">{q.status === 'declined' ? 'Declined' : 'Accepted'} by {q.answered_by.replace(/^Marked by /, '')}, {fmtDate(q.answered_at)}{q.reason ? `. “${q.reason}”` : ''}</p>}
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      <ShareLink url={appLink(`/quote/${q.token}`)} phone={q.phone} onUse={sent} text={invoiced ? `Hello ${q.customer}, here is invoice ${q.receipt_no} from ${staff.businessName}, ${naira(totalOf(q) - q.paid)}, due ${fmtDate(q.due_date)}:` : `Hello ${q.customer}, here is your quotation from ${staff.businessName}:`} />
      <div className="flex flex-wrap gap-2 mt-3">
        {q.status !== 'draft' && <a className="inline-flex items-center h-10 md:h-9 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px] font-semibold" href={appLink(`/quote/${q.token}`)} target="_blank" rel="noreferrer">Open and print</a>}
        {!invoiced && <Button size="sm" onClick={onEdit}>Edit</Button>}
        {['sent', 'declined'].includes(q.status) && <Button size="sm" disabled={busy} onClick={() => run(() => rpc('quote_status', { p_id: q.id, p_status: 'accepted' }))}>Mark as accepted</Button>}
        {invoiced && q.order_status === 'on_account' && <EmailButton key={q.id} kind="invoice" id={q.id} email={q.email} />}
        {invoiced && <Button size="sm" onClick={() => setReceipt(true)}>{q.order_status === 'on_account' ? 'Record a payment' : 'Receipt'}</Button>}
        {hasTool(staff, 'jobs') && ['accepted', 'invoiced'].includes(q.status) && <Button size="sm" onClick={() => setJob(true)}>Start a job</Button>}
        {['accepted', 'invoiced'].includes(q.status) && !repeating && !q.repeats && !q.currency && can(staff, 'finance') && <Button size="sm" onClick={() => setRepeating(true)}>Repeat every month</Button>}
        {!invoiced && !making && can(staff, 'finance') && <Button size="sm" variant="primary" onClick={() => setMaking(true)}>Turn into invoice</Button>}
      </div>
      {making && !invoiced && (
        <form className="mt-4 p-4 rounded-[var(--radius)] bg-[var(--surface-2)]" onSubmit={async (e) => { e.preventDefault(); if (await run(() => rpc('quote_to_invoice', { p_id: q.id, p_branch_id: branch, p_due: due }))) { setMaking(false); setSaid('Invoice made. Send it to the customer.'); onInvoiced() } }}>
          <Muted className="block mb-3">The sale counts today, and items from your stock are taken out. The money shows as owed until it is paid.</Muted>
          <div className="grid grid-cols-2 gap-3"><Field label="Pay by"><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} required /></Field>
            {availableBranches.length > 1 && <Field label="Store"><Select value={branch} onChange={(e) => setBranch(e.target.value)}>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}</div>
          <SaveBar busy={busy} label="Make invoice" onCancel={() => setMaking(false)} />
        </form>)}
      {q.repeats && !said && <Muted className="block mt-3">This repeats every month.</Muted>}
      {repeating && <RepeatForm quote={q} onCancel={() => setRepeating(false)} onDone={async () => { setRepeating(false); await onRepeat(); setSaid('It will repeat every month. You can change or stop it under Every month.') }} />}
      {receipt && <ReceiptSheet orderId={q.order_id} onClose={() => { setReceipt(false); reload() }} />}
      {job && <JobForm job={{ customer_id: q.customer_id, customers: { id: q.customer_id, name: q.customer, phone: q.phone }, title: q.title || q.lines[0].name, quote_id: q.id, order_id: q.order_id }} onClose={() => setJob(false)} onDone={() => { setJob(false); setSaid('Job added.') }} />}
    </Modal>
  )
}
const Row = ({ l, v, c }) => <div className="flex justify-between"><span>{l}</span><span className="tabular-nums">{inCurrency(v, c)}</span></div>

// Naira totals are whole. Other currencies keep their cents. Same sums as app_private.quote_totals.
function quoteTotals(lines, vat, discount, currency) {
  const rows = lines.map((l) => ({ qty: Number(l.qty) || 0, price: Number(l.price) || 0 }))
  if (!currency) return saleTotals(rows, vat, { type: 'flat', value: discount })
  const sub = rows.reduce((s, l) => s + Math.round(l.qty * l.price * 100), 0) / 100; const net = sub - Math.min(discount, sub); const total = Math.round(net * (1 + vat) * 100) / 100
  return { vat: total - net, total }
}

// The lines of a quotation or an invoice.
function Lines({ lines, setLines, items, rate = 1, currency }) {
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  // Typing a name from the item list links the line to that item and fills in its price.
  function name(i, text) {
    const it = items?.find((x) => x.name.toLowerCase() === text.trim().toLowerCase())
    set(i, { name: text, item_id: it?.id || null, ...(it && !lines[i].price && rate > 0 ? { price: Math.round((it.price / rate) * 100) / 100 } : {}) })
  }
  return (
    <>
      <Label>Work and items</Label>
          <datalist id="quote-items">{(items || []).map((i) => <option key={i.id} value={i.name}>{naira(i.price)}</option>)}</datalist>
          {lines.map((l, i) => (
            <div key={l.key} className="grid grid-cols-[1fr_72px_110px_auto] max-sm:grid-cols-[72px_1fr_auto] gap-2 mb-2">
              <Input list="quote-items" aria-label="Description" className="max-sm:col-span-3" value={l.name} maxLength={200} onChange={(e) => name(i, e.target.value)} placeholder="Type the work, or pick an item" />
              <Input type="number" min="0" step="any" aria-label="Quantity" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
              <Input type="number" min="0" step="any" aria-label={currency ? `Price each in ${currency}` : 'Price each'} value={l.price} onChange={(e) => set(i, { price: e.target.value })} placeholder={currency ? `Each, ${currency}` : 'Price each'} required={!!l.name.trim()} />
              <Button type="button" variant="ghost" className="h-11 px-3" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</Button>
            </div>))}
          <Button type="button" size="sm" onClick={() => setLines([...lines, { key: Date.now(), name: '', qty: 1, price: '' }])}>Add line</Button>
    </>
  )
}

function QuoteForm({ quote, earlier, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const { data } = useLoad(async () => {
    const [items, t] = await Promise.all([getAll(() => supabase.from('items').select('id, name, price, parent_item_id, archived_at').eq('tenant_id', staff.tenant_id).is('archived_at', null).eq('is_active', true).order('name').order('id')), get(supabase.from('tenants').select('vat_rate').eq('id', staff.tenant_id).single())])
    return { items: stockable(items), vat: Number(t.vat_rate) }
  }, [staff.tenant_id])
  const [customer, setCustomer] = useState(quote.id ? { id: quote.customer_id, name: quote.customer, phone: quote.phone } : null)
  const [f, setF] = useState({ title: quote.title || '', note: quote.note || '', deposit_pct: Number(quote.deposit_pct) || '', discount: Number(quote.discount) || '', valid_until: quote.valid_until || (quote.id ? '' : new Date(Date.now() + 14 * 86400000).toLocaleDateString('en-CA')) })
  const [cur, setCur] = useState(quote.currency || '')
  const [rate, setRate] = useState(quote.fx_rate ? Number(quote.fx_rate) : '')
  const [lines, setLines] = useState((quote.lines || [{ name: '', qty: 1, price: '' }]).map((l, i) => ({ ...l, key: i })))
  const good = lines.filter((l) => l.name.trim())
  const t = quoteTotals(good, data?.vat || 0, Number(f.discount) || 0, cur)
  const mayChange = cur || !lockedBy(staff, 'currencies')
  // Prices move with the currency when both rates are known. If not, they are typed again, so 5,000 naira never becomes 5,000 dollars.
  function change(to) {
    const next = to ? Number(earlier.find((x) => x.currency === to)?.fx_rate) || '' : 1; const now = cur ? Number(rate) || 0 : 1
    const over = (v) => (next && now && v !== '' ? Math.round(((Number(v) * now) / next) * 100) / 100 : '')
    setLines(lines.map((l) => ({ ...l, price: over(l.price) }))); setF({ ...f, discount: over(f.discount) }); setCur(to); setRate(to ? next : '')
  }
  async function submit(e) {
    e.preventDefault()
    if (!customer) { setError('Choose the customer.'); return }
    let id
    if (await save(async () => { id = await rpc('save_quote', { p_tenant_id: staff.tenant_id, p_id: quote.id || null, p: { ...f, deposit_pct: Number(f.deposit_pct) || 0, discount: Number(f.discount) || 0, branch_id: quote.branch_id || '', customer_id: customer.id, currency: cur, fx_rate: cur ? Number(rate) : '', lines: good.map(({ item_id, name: n, qty, price }) => ({ item_id, name: n, qty: Number(qty), price: Number(price) })) } }) })) onDone(id)
  }
  return (
    <Modal title={quote.id ? `Edit quotation ${quote.number}` : 'New quotation'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-5">
        <div className="grid sm:grid-cols-2 gap-4"><CustomerPicker value={customer} onChange={setCustomer} /><Field label="What is it for?"><Input value={f.title} maxLength={160} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Wedding outfits" /></Field>
          {mayChange && <Field label="Currency"><Select value={cur} onChange={(e) => change(e.target.value)}><option value="">Naira</option>{Object.entries(CURRENCIES).map(([k, l]) => <option key={k} value={k}>{l} ({k})</option>)}</Select></Field>}
          {cur && <Field label={`Naira for one ${cur}`} hint="This rate stays on the document."><Input type="number" min="0.0001" step="any" value={rate} onChange={(e) => setRate(e.target.value)} required /></Field>}</div>
        <div>
          <Lines {...{ lines, setLines, items: data?.items, rate: cur ? rate : 1, currency: cur }} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4"><Field label={cur ? `Discount in ${cur}` : 'Discount in naira'}><Input type="number" min="0" step="any" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} placeholder="0" /></Field><Field label="Good until"><Input type="date" value={f.valid_until} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></Field><Field label="Deposit to start, percent"><Input type="number" min="0" max="100" step="any" value={f.deposit_pct} onChange={(e) => setF({ ...f, deposit_pct: e.target.value })} placeholder="None" /></Field></div>
        <Field label="Note to the customer"><Textarea rows={2} maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Ready in two weeks." /></Field>
        <div className="flex justify-between items-baseline text-[14.5px]"><span>Total{t.vat > 0 && `, with ${inCurrency(t.vat, cur)} VAT`}</span><span className="text-[22px] font-semibold tabular-nums">{inCurrency(t.total, cur)}</span></div>
        {cur && Number(rate) > 0 && <p className="text-[14.5px] -mt-3">About {naira(Math.round(t.total * rate))}. The invoice is paid in naira at this rate.</p>}
        {Number(f.deposit_pct) > 0 && <p className="text-[14.5px] -mt-3">They pay {cur ? inCurrency((t.total * Number(f.deposit_pct)) / 100, cur) : naira(Math.round((t.total * Number(f.deposit_pct)) / 100))} before you start.</p>}
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save quotation" onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}
