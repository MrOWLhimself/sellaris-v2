import { useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, rpc, stockable } from '@/lib/api'
import { appLink } from '@/lib/tools'
import { saleTotals } from '@/lib/money'
import { addDays, fmtDate, naira, today, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Loading, Modal, Muted, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { linkButton } from '@/components/ShareLink'

const MOST = 200
// The same invoice for many customers, such as rent, school fees or estate dues.
export function ManyInvoices({ Lines, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId, availableBranches } = useBranch()
  const { busy, error, setError, save } = useSave()
  const { data } = useLoad(async () => {
    const [customers, items, t] = await Promise.all([
      getAll(() => supabase.from('customers').select('id, name, phone').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name').order('id')),
      getAll(() => supabase.from('items').select('id, name, price, parent_item_id, archived_at').eq('tenant_id', staff.tenant_id).is('archived_at', null).eq('is_active', true).order('name').order('id')),
      get(supabase.from('tenants').select('vat_rate').eq('id', staff.tenant_id).single()),
    ])
    return { customers, items: stockable(items), vat: Number(t.vat_rate) }
  }, [staff.tenant_id])
  const [f, setF] = useState({ title: '', due: addDays(today(), 7), branch: activeBranchId || '' })
  const [lines, setLines] = useState([{ key: 0, name: '', qty: 1, price: '' }])
  const [who, setWho] = useState(new Set())
  const [q, setQ] = useState('')
  const [made, setMade] = useState(null)
  const shown = useMemo(() => { const s = q.trim().toLowerCase(); return (data?.customers || []).filter((c) => !s || `${c.name} ${c.phone || ''}`.toLowerCase().includes(s)) }, [data, q])
  if (made) return <Made {...{ made, due: f.due, onClose }} />
  const good = lines.filter((l) => l.name.trim())
  const each = saleTotals(good.map((l) => ({ qty: Number(l.qty) || 0, price: Number(l.price) || 0 })), data?.vat || 0, null).total
  const pick = (ids, on) => { const n = new Set(who); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); setWho(n) }
  const all = shown.length > 0 && shown.every((c) => who.has(c.id))
  async function submit(e) {
    e.preventDefault()
    if (!good.length) return setError('Add what the invoice is for.')
    if (!who.size) return setError('Choose the customers.')
    if (who.size > MOST) return setError(`Choose up to ${MOST} customers at a time.`)
    let r
    if (await save(async (key) => { r = await rpc('many_invoices', { p_tenant_id: staff.tenant_id, p_customers: [...who], p: { branch_id: f.branch, title: f.title, due: f.due, lines: good.map(({ item_id, name, qty, price }) => ({ item_id, name, qty: Number(qty), price: Number(price) })) }, p_key: key }) })) { setMade(r); onDone() }
  }
  return (
    <Modal title="Invoice many customers" onClose={onClose} wide>
      {!data ? <Loading /> : <form onSubmit={submit} className="grid gap-5">
        <Muted>Each customer gets their own invoice for the same thing, such as rent, fees or dues.</Muted>
        <div className="grid sm:grid-cols-2 gap-4"><Field label="What is it for?"><Input value={f.title} maxLength={160} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. January estate dues" required /></Field><Field label="Pay by"><Input type="date" min={today()} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} required /></Field>
          {availableBranches.length > 1 && <Field label="Store"><Select value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })}>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}</div>
        <div><Lines {...{ lines, setLines, items: data.items }} /></div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2"><Heading className="mb-0!">Customers</Heading><span className="text-[14px]" aria-live="polite">{who.size} chosen</span></div>
          <div className="flex gap-2 mb-2"><Input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" placeholder="Name or phone" /><Button type="button" className="h-11 whitespace-nowrap" disabled={!shown.length} onClick={() => pick(shown.map((c) => c.id), !all)}>{all ? 'Clear these' : 'Choose all shown'}</Button></div>
          <div className="max-h-[260px] overflow-y-auto rounded-[var(--radius)] border border-[var(--line)] divide-y divide-[var(--line)]">
            {shown.length ? shown.map((c) => <label key={c.id} className="flex items-center gap-3 px-3.5 min-h-11 cursor-pointer text-[14.5px]"><input type="checkbox" className="w-4.5 h-4.5 accent-[var(--brand)]" checked={who.has(c.id)} onChange={(e) => pick([c.id], e.target.checked)} /><span className="flex-1">{c.name}</span><Muted>{c.phone}</Muted></label>) : <p className="p-4 text-[14.5px]">{data.customers.length ? 'Nobody matches.' : 'Add your customers first, under Customers.'}</p>}
          </div>
        </div>
        <div className="flex justify-between items-baseline text-[14.5px]"><span>{naira(each)} each</span><span className="text-[22px] font-semibold tabular-nums">{naira(each * who.size)}</span></div>
        <div><ErrorText>{error}</ErrorText><Muted className="block mb-3">The sales count today and show as owed until they are paid.</Muted><SaveBar busy={busy} label={who.size > 1 ? `Make ${who.size} invoices` : 'Make invoices'} busyLabel="Making…" onCancel={onClose} /></div>
      </form>}
    </Modal>
  )
}

function Made({ made, due, onClose }) {
  const { staff } = useAuth()
  const [sent, setSent] = useState(new Set())
  return (
    <Modal title={`${made.done.length} invoice${made.done.length === 1 ? '' : 's'} made`} onClose={onClose}>
      {made.done.length > 0 && <p className="text-[14.5px] mb-4">{made.texted ? 'Customers with a phone number are being sent a text with their link. You can also send it on WhatsApp.' : 'Send each customer their link on WhatsApp.'}</p>}
      {made.failed.length > 0 && <div className="mb-5 p-4 rounded-[var(--radius)] bg-[var(--warning-bg)] text-[14.5px]"><p className="font-semibold mb-1">Not made for {made.failed.length}</p><ul className="grid gap-1">{made.failed.map((x) => <li key={x.id}>{x.name}: {x.why}</li>)}</ul></div>}
      <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[14.5px]">{made.done.map((x) => <li key={x.id} className="py-2.5 flex justify-between items-center gap-3"><span>{x.name}<Muted className="block">{x.number}, {naira(x.total)}</Muted></span>{x.phone ? <a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(x.phone, `Hello ${x.name}, here is invoice ${x.number} from ${staff.businessName}, ${naira(x.total)}, due ${fmtDate(due)}: ${appLink(`/quote/${x.token}`)}`)} onClick={() => setSent(new Set(sent).add(x.id))}>{sent.has(x.id) ? 'Opened' : 'WhatsApp'}</a> : <Muted>No phone</Muted>}</li>)}</ul>
      <Button variant="primary" className="w-full mt-5" onClick={onClose}>Finish</Button>
    </Modal>
  )
}
