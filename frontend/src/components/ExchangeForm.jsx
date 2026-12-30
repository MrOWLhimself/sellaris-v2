import { useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { getAll } from '@/lib/api'
import { can } from '@/lib/permissions'
import { naira } from '@/lib/format'
import { saleTotals } from '@/lib/money'
import { LinePicker, pickedLines } from '@/components/ReceiptSheet'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Field, Muted, SaveBar, useLoad } from '@/components/ui/Kit'

// Goods come back, other goods go out, and only the difference is paid.
export function ExchangeForm({ r, methods, busy, onSave, onCancel }) {
  const { staff } = useAuth()
  const boss = can(staff, 'finance')
  const { data: items } = useLoad(async () => {
    const rows = await getAll(() => supabase.from('items').select('id, name, price, sku, barcode, parent_item_id').eq('tenant_id', staff.tenant_id).eq('is_active', true).is('archived_at', null).order('name').order('id'))
    const parents = new Set(rows.map((i) => i.parent_item_id))
    return rows.filter((i) => !parents.has(i.id))
  }, [staff.tenant_id])
  const [back, setBack] = useState({})
  const [take, setTake] = useState([])
  const [q, setQ] = useState('')
  const [why, setWhy] = useState('')
  const ways = [...(r.customer ? ['wallet'] : []), ...(boss ? methods : [])]
  const [rest, setRest] = useState(ways[0] || '')
  const find = q.trim().toLowerCase()
  const found = useMemo(() => (find.length < 2 ? [] : (items || []).filter((i) => `${i.name} ${i.sku || ''} ${i.barcode || ''}`.toLowerCase().includes(find)).slice(0, 6)), [items, find])
  const add = (i) => { setTake((t) => (t.some((x) => x.id === i.id) ? t.map((x) => (x.id === i.id ? { ...x, qty: x.qty + 1 } : x)) : [...t, { id: i.id, name: i.name, price: Number(i.price), qty: 1 }])); setQ('') }
  const setQty = (id, qty) => setTake(take.map((x) => (x.id === id ? { ...x, qty } : x)).filter((x) => x.qty > 0))
  const returned = pickedLines(back)
  const credit = Math.round(returned.reduce((s, p) => s + p.qty * Number(r.lines.find((l) => l.id === p.id).unit_price), 0) * (r.subtotal > 0 ? r.total / r.subtotal : 0) * 100) / 100
  const cost = saleTotals(take, Number(r.vat_rate), null).total
  const gap = Math.round((cost - credit) * 100) / 100
  const ready = returned.length > 0 && take.length > 0
  return (
    <form className="mt-3 p-4 bg-[var(--surface-2)] rounded-[var(--radius)]" onSubmit={(e) => { e.preventDefault(); onSave(returned, take.map((t) => ({ item_id: t.id, qty: t.qty })), rest || null, why) }}>
      <p className="text-[14.5px] font-semibold">Coming back</p>
      <LinePicker lines={r.lines} picked={back} setPicked={setBack} max={(l) => l.qty - l.returned} />
      <p className="text-[14.5px] font-semibold mb-1.5">Taking instead</p>
      <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const hit = (items || []).find((i) => (i.barcode || '').toLowerCase() === find) || (found.length === 1 ? found[0] : null); if (hit) add(hit) } }} placeholder="Name or barcode" aria-label="Find the new item" autoComplete="off" />
      {found.length > 0 && <ul className="mt-1.5 panel divide-y divide-[var(--line)] text-[14.5px]">{found.map((i) => <li key={i.id}><button type="button" className="w-full min-h-11 text-left px-3.5 py-2.5 flex justify-between gap-3" onClick={() => add(i)}><span>{i.name}</span>{naira(i.price)}</button></li>)}</ul>}
      {find.length >= 2 && items && !found.length && <Muted className="block mt-1.5">Nothing matches.</Muted>}
      <ul className="divide-y divide-[var(--line)] my-2">{take.map((t) => <li key={t.id} className="py-2 flex items-center justify-between gap-3 text-[14.5px]"><span>{t.name}<Muted className="block">{naira(t.price)} each</Muted></span><span className="flex items-center gap-1"><Button type="button" size="sm" aria-label={`One less ${t.name}`} onClick={() => setQty(t.id, t.qty - 1)}>−</Button><span className="w-7 text-center tabular-nums">{t.qty}</span><Button type="button" size="sm" aria-label={`One more ${t.name}`} onClick={() => setQty(t.id, t.qty + 1)}>+</Button></span></li>)}</ul>
      {ready && <div className="py-3 border-t border-[var(--line)] text-[14.5px]"><div className="flex justify-between"><span>They get back</span><span className="tabular-nums">{naira(credit)}</span></div><div className="flex justify-between"><span>New goods{r.vat > 0 ? ', with VAT' : ''}</span><span className="tabular-nums">{naira(cost)}</span></div><div className="flex justify-between font-semibold text-[16px] mt-1"><span>{gap > 0 ? 'They pay' : gap < 0 ? 'You give back' : 'Nothing to pay'}</span>{gap !== 0 && <span className="tabular-nums">{naira(Math.abs(gap))}</span>}</div></div>}
      {ready && gap < 0 && (ways.length ? <Field label="Give it back by" className="mb-3"><Select value={rest} onChange={(e) => setRest(e.target.value)} className="capitalize">{ways.map((w) => <option key={w} value={w}>{w === 'wallet' ? 'Their wallet here' : w}</option>)}</Select></Field> : <p className="text-[14px] mb-3">A manager must give money back. Add another item to use it up, or ask them.</p>)}
      <Field label="Reason"><Input value={why} maxLength={200} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Wrong size" /></Field>
      <SaveBar busy={busy} disabled={!ready} label="Exchange" onCancel={onCancel} />
    </form>
  )
}
