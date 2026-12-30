import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileUp, ListChecks, PencilLine } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { hasTool } from '@/lib/tools'
import { naira } from '@/lib/format'
import { importItems, parseItemsCsv } from '@/lib/itemsCsv'
import { starterRows } from '@/lib/starters'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Muted, useSave } from '@/components/ui/Kit'
import { SetupPage } from '@/components/layout/SetupPage'

const BLANK = () => ({ key: crypto.randomUUID(), name: '', price: '', qty: '', track: true, mine: true })
// Step 3: add what you sell. Also opened later from the first-day list.
export default function Welcome() {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const { busy, error, setError, save } = useSave()
  const [how, setHow] = useState('list')
  const [rows, setRows] = useState(() => starterRows(staff.businessType))
  const [mine, setMine] = useState(() => [BLANK(), BLANK(), BLANK()])
  const [file, setFile] = useState(null)
  const input = useRef(null)
  const sells = staff.businessType === 'services' ? 'do' : 'sell'
  const groups = useMemo(() => [...new Set(rows.map((r) => r.category))], [rows])
  const set = (key, patch) => { const f = (all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)); if (how === 'list') setRows(f); else setMine(f) }
  const ready = how === 'file' ? file || [] : (how === 'list' ? rows : mine).filter((r) => r.name.trim() && r.price !== '' && Number(r.price) >= 0 && r.price != null)
  const unpriced = how === 'type' && mine.some((r) => r.name.trim() && (r.price === '' || r.price == null))
  const done = () => navigate('/')
  async function finish() {
    if (unpriced) { setError('Add a price for each item you typed.'); return }
    if (await save(async (key) => {
      if (how === 'file') { await importItems(staff.tenant_id, ready); return }
      await rpc('add_starters', { p_tenant_id: staff.tenant_id, p_key: key, p_items: ready.map((r) => ({ name: r.name.trim(), price: Number(r.price), qty: r.track ? Number(r.qty) || 0 : 0, track: r.track, category: r.category || null, station: r.station || 'none', minutes: r.minutes })) })
      // Whoever set the business up takes bookings until they choose someone else.
      if (hasTool(staff, 'appointments') && ready.some((r) => r.minutes)) { const p = await get(supabase.from('staff').select('id').eq('tenant_id', staff.tenant_id).eq('takes_bookings', true).limit(1)); if (!p.length) await rpc('set_commission', { p_staff_id: staff.id, p_takes: true, p_pct: 0 }) }
    })) done()
  }
  const choose = async (e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) save(async () => { const got = await parseItemsCsv(x); if (!got.length) throw new Error('We found no items in that file. It needs a column called Name and one called Price.'); setFile(got) }) }
  const row = (r) => {
    const on = r.price !== '' && r.price != null
    return (
      <li key={r.key} className={`grid grid-cols-[minmax(0,1fr)_112px] sm:grid-cols-[minmax(0,1fr)_130px_120px] items-center gap-x-3 gap-y-2 py-2.5 ${on ? '' : 'sm:[&_.qty]:invisible max-sm:[&_.qty]:hidden'}`}>
        {r.mine ? <Input aria-label="Item name" value={r.name} maxLength={120} onChange={(e) => set(r.key, { name: e.target.value })} placeholder="Name of the item" /> : <span className={`text-[16px] ${on ? 'font-semibold' : ''}`}>{r.name}{r.minutes && <Muted className="block font-normal">{r.minutes} minutes</Muted>}</span>}
        <span className="relative"><span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-[var(--ink-text-muted)]">₦</span><Input type="number" min="0" step="any" inputMode="decimal" aria-label={`Price of ${r.name || 'this item'}`} value={r.price ?? ''} onChange={(e) => set(r.key, { price: e.target.value })} className="pl-8! text-right" /></span>
        {r.track ? <span className="qty max-sm:col-start-2"><Input type="number" min="0" step="any" inputMode="decimal" aria-label={`How many ${r.name || 'of it'} you have`} value={r.qty ?? ''} onChange={(e) => set(r.key, { qty: e.target.value })} placeholder="How many" className="text-right" /></span> : <span className="max-sm:hidden" />}
      </li>)
  }
  const ways = [['list', ListChecks, 'Pick from a list', 'Common items for your trade'], ['type', PencilLine, 'Type them in', 'Best for a few items'], ['file', FileUp, 'Import a file', 'From Loyverse or Excel']]
  return (
    <SetupPage at={staff.businessType === 'hotel' ? 4 : 3} of={staff.businessType === 'hotel' ? 4 : 3} title={`What do you ${sells}?`} intro="Add a few now to start selling today. You can add the rest any time." action={<Button variant="ghost" className="text-white! hover:bg-white/10!" onClick={done}>Skip for now</Button>}>
      <div role="tablist" aria-label="How to add items" className="grid grid-cols-3 gap-2.5 md:gap-4 mb-9">{ways.map(([k, Icon, name, text]) => (
        <button key={k} type="button" role="tab" aria-selected={how === k} onClick={() => { setHow(k); setError(null) }} className={`text-left p-3.5 md:p-5 rounded-[18px] border-2 ${how === k ? 'border-[var(--brand)] bg-[var(--surface-3)]' : 'border-[var(--line)] hover:border-[var(--line-strong)]'}`}><Icon size={22} className="text-[var(--brand)] mb-2.5" /><span className="block font-semibold text-[14.5px] md:text-[17px] leading-tight">{name}</span><span className="hidden md:block text-[14px] text-[var(--ink-text-muted)] mt-1">{text}</span></button>))}</div>
      {how === 'list' && <><p className="text-[16px] mb-7">Type your price beside what you {sells}. We skip the ones you leave empty.</p>
        <div className="grid lg:grid-cols-2 gap-x-14 gap-y-10">{groups.map((g) => <section key={g}><h2 className="font-display text-[23px] font-semibold mb-1.5">{g}</h2><ul className="divide-y divide-[var(--line)]">{rows.filter((r) => r.category === g).map(row)}</ul></section>)}</div></>}
      {how === 'type' && <div className="max-w-[640px]"><ul>{mine.map(row)}</ul><Button className="mt-3" onClick={() => setMine([...mine, BLANK()])}>Add another</Button></div>}
      {how === 'file' && <div className="max-w-[640px]"><p className="text-[16px] mb-5">In Loyverse, open Items and choose Export. From Excel, save the sheet as CSV with columns called Name, Category and Price.</p>
        <Button variant={file ? 'secondary' : 'primary'} disabled={busy} onClick={() => input.current.click()}>{file ? 'Choose another file' : 'Choose a file'}</Button><input ref={input} type="file" accept=".csv" aria-label="Items file" className="hidden" onChange={choose} />
        {file && <><p className="text-[16px] font-semibold mt-7 mb-2">{file.length} items found</p><ul className="divide-y divide-[var(--line)] text-[15px]">{file.slice(0, 8).map((r, i) => <li key={i} className="py-2.5 flex justify-between gap-4"><span>{r.name}{r.category && <Muted className="block">{r.category}</Muted>}</span><span className="tabular-nums">{naira(r.price)}</span></li>)}</ul>{file.length > 8 && <Muted className="block mt-2">And {file.length - 8} more</Muted>}</>}</div>}
      <div className="fixed inset-x-0 bottom-0 z-10 bg-[var(--surface)] border-t border-[var(--line)] px-5 py-4"><div className="max-w-[1016px] mx-auto flex flex-wrap items-center justify-between gap-3"><div aria-live="polite" className="text-[15.5px]">{error ? <span className="[&_p]:mb-0"><ErrorText>{error}</ErrorText></span> : ready.length ? <><b>{ready.length}</b> {ready.length === 1 ? 'item' : 'items'} ready</> : 'Nothing chosen yet'}</div><Button variant="primary" size="lg" disabled={busy || !ready.length} onClick={finish}>{busy ? 'Adding…' : 'Add and open Sellaris'}</Button></div></div>
    </SetupPage>
  )
}
