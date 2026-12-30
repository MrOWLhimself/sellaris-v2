import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { getAll, stockable, updateRow } from '@/lib/api'
import { naira } from '@/lib/format'
import { canBarcode } from '@/lib/code128'
import { Barcode } from '@/components/Barcode'
import { PrintSheet } from '@/components/Payslip'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Loading, Muted, PageIntro, Panel, useLoad, useSave } from '@/components/ui/Kit'

// [name, paper, how many across, label width and height in mm, page edge in mm]
const SIZES = {
  a4_24: ['A4 paper, 24 labels', 'A4', 3, 70, 37, 0], a4_40: ['A4 paper, 40 labels', 'A4', 4, 52.5, 29.7, 0], a4_65: ['A4 paper, 65 small labels', 'A4', 5, 38.1, 21.2, 4.75],
  r58: ['Label printer, 58 × 40 mm', '58mm 40mm', 1, 58, 40, 0], r50: ['Label printer, 50 × 30 mm', '50mm 30mm', 1, 50, 30, 0], r40: ['Label printer, 40 × 30 mm', '40mm 30mm', 1, 40, 30, 0],
}
const KEEP = 'sellaris-labels'
const readKept = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || {} } catch { return {} } }

function Label({ x, kind, w, h, business }) {
  const small = h < 25; const code = canBarcode(x.barcode) ? x.barcode : null
  const mm = (n) => `${n}mm`
  const name = <div className={`overflow-hidden font-semibold ${small ? 'truncate' : ''}`} style={{ fontSize: mm(small ? 2.5 : 3.1), lineHeight: 1.15, maxHeight: mm(small ? 2.9 : 7.2) }}>{x.name}</div>
  return (
    <div className="bg-white text-black flex flex-col justify-between overflow-hidden" style={{ width: mm(w), height: mm(h), padding: small ? '1.6mm 2.4mm' : '2.4mm 3mm', fontFamily: 'Arial, sans-serif' }}>
      {kind === 'shelf' ? <>{name}<div className="font-bold tabular-nums" style={{ fontSize: mm(Math.min(h * 0.29, w * 0.17)), lineHeight: 1, letterSpacing: '-0.02em' }}>{naira(x.price)}</div><div className="flex items-end justify-between" style={{ gap: mm(2) }}>{code ? <Barcode text={code} className="block" style={{ width: mm(w * 0.52), height: mm(h * 0.2) }} /> : <span />}<span style={{ fontSize: mm(2) }} className="text-right shrink-0">{x.each ? `${naira(x.each)} each` : business}</span></div></>
        : <>{name}{code ? <div><Barcode text={code} className="block w-full" style={{ height: mm(h * (small ? 0.3 : 0.34)) }} /><div className="text-center tabular-nums" style={{ fontSize: mm(2.3), lineHeight: 1.3, letterSpacing: '0.08em' }}>{code}</div></div> : <div style={{ fontSize: mm(2.4) }}>No barcode</div>}<div className="flex items-baseline justify-between"><span className="truncate" style={{ fontSize: mm(2.1) }}>{business}</span><b className="tabular-nums" style={{ fontSize: mm(small ? 3.3 : 4.2), lineHeight: 1 }}>{naira(x.price)}</b></div></>}
    </div>)
}

export default function Labels() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    const [items, units] = await Promise.all([getAll(() => supabase.from('items').select('id, name, price, barcode, parent_item_id, archived_at').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name').order('id')), getAll(() => supabase.from('item_units').select('id, item_id, name, size, price, barcode').eq('tenant_id', staff.tenant_id).order('size').order('id'))])
    return stockable(items).flatMap((i) => [{ key: i.id, table: 'items', id: i.id, name: i.name, price: Number(i.price), barcode: i.barcode }, ...units.filter((u) => u.item_id === i.id).map((u) => ({ key: u.id, table: 'item_units', id: u.id, name: `${i.name}, ${u.name}`, price: Number(u.price), barcode: u.barcode, each: Math.round((Number(u.price) / Number(u.size)) * 100) / 100 }))])
  }, [staff.tenant_id])
  const { busy, error: bad, save } = useSave()
  const kept = readKept()
  const [kind, setKind] = useState(kept.kind || 'sticker')
  const [size, setSize] = useState(SIZES[kept.size] ? kept.size : 'a4_40')
  const [q, setQ] = useState('')
  const [n, setN] = useState({})
  const [skip, setSkip] = useState(0)
  const [said, setSaid] = useState(null)
  const keep = (x) => { try { localStorage.setItem(KEEP, JSON.stringify({ kind, size, ...x })) } catch { /* not kept */ } }
  if (loading && !data) return <Loading />
  const all = data || []; const find = q.trim().toLowerCase()
  const shown = all.filter((x) => !find || `${x.name} ${x.barcode || ''}`.toLowerCase().includes(find))
  const chosen = all.filter((x) => n[x.key] > 0)
  const list = chosen.flatMap((x) => Array(n[x.key]).fill(x))
  const [, paper, across, w, h, edge] = SIZES[size]; const sheet = paper === 'A4'
  const perPage = sheet ? across * Math.floor((size === 'a4_65' ? 276 : 297.1) / h) : 1
  const cells = [...(sheet ? Array(Math.min(skip, perPage - 1)).fill(null) : []), ...list]
  const pages = Array.from({ length: Math.ceil(cells.length / perPage) }, (_, i) => cells.slice(i * perPage, (i + 1) * perPage))
  const missing = chosen.filter((x) => !x.barcode)
  const set = (key, v) => { setN({ ...n, [key]: Math.max(0, Math.min(500, Math.floor(Number(v) || 0))) }); setSaid(null) }
  const make = () => save(async () => {
    const used = new Set(all.map((x) => x.barcode))
    for (const x of missing) { let code; do code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000000 + 10000000); while (used.has(code)); used.add(code); await updateRow(x.table, x.id, { barcode: code }) }
    await reload(); setSaid(missing.length === 1 ? 'Barcode made. The till can scan it now.' : `${missing.length} barcodes made. The till can scan them now.`)
  })
  const label = (x, i) => (x ? <Label key={i} {...{ x, kind, w, h }} business={staff.businessName} /> : <div key={i} style={{ width: `${w}mm`, height: `${h}mm` }} />)
  return (
    <div>
      <PageIntro>Print price tags for your shelves, or barcode stickers for items that came without one.</PageIntro>
      <ErrorText>{bad || error}</ErrorText><GoodText>{said}</GoodText>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8 items-start">
        <div><div className="flex flex-wrap items-center gap-3 mb-4"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or barcode" aria-label="Search items" className="max-w-[300px]" />{shown.length > 0 && <Button size="sm" onClick={() => setN({ ...n, ...Object.fromEntries(shown.map((x) => [x.key, n[x.key] || 1])) })}>One for each{find ? ' shown' : ''}</Button>}{list.length > 0 && <Button size="sm" variant="ghost" onClick={() => setN({})}>Clear</Button>}</div>
          {!shown.length ? <Panel className="px-6 py-8 text-[14.5px]">{all.length ? 'No item matches.' : 'Add your items first.'}</Panel> : <Panel className="divide-y divide-[var(--line)] max-h-[70vh] overflow-y-auto">{shown.slice(0, 300).map((x) => (
            <div key={x.key} className="flex items-center justify-between gap-4 px-5 py-2.5"><div className="min-w-0"><div className="text-[15px] font-semibold">{x.name}</div><Muted>{naira(x.price)}, {x.barcode || 'no barcode'}</Muted></div><Input type="number" min="0" max="500" inputMode="numeric" aria-label={`Labels for ${x.name}`} value={n[x.key] || ''} onChange={(e) => set(x.key, e.target.value)} placeholder="0" className="w-20! text-right" /></div>))}{shown.length > 300 && <p className="px-5 py-3 text-[14px]">Search to see the other {shown.length - 300}.</p>}</Panel>}</div>
        <Panel className="p-5 grid gap-5 lg:sticky lg:top-6">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kind of label">{[['sticker', 'Barcode sticker'], ['shelf', 'Shelf price']].map(([k, l]) => <Button key={k} aria-pressed={kind === k} variant={kind === k ? 'primary' : 'secondary'} className="px-2" onClick={() => { setKind(k); keep({ kind: k }) }}>{l}</Button>)}</div>
          <Field label="Paper"><Select value={size} onChange={(e) => { setSize(e.target.value); setSkip(0); keep({ size: e.target.value }) }}>{Object.entries(SIZES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          {sheet && <Field label="Labels already used on this sheet" hint="Starts printing after them, so no sheet is wasted."><Input type="number" min="0" max={perPage - 1} value={skip || ''} onChange={(e) => setSkip(Math.max(0, Math.min(perPage - 1, Math.floor(Number(e.target.value) || 0))))} placeholder="0" /></Field>}
          <div className="overflow-hidden rounded-[var(--radius)] bg-[var(--surface-3)] p-5 flex justify-center"><div className="shadow-[var(--shadow-card)]">{label(chosen[0] || all.find((x) => x.barcode) || all[0] || { name: 'Item name', price: 1500, barcode: '12345678' }, 0)}</div></div>
          {missing.length > 0 && <div className="text-[14.5px]"><p className="mb-2">{missing.length === 1 ? `${missing[0].name} has no barcode.` : `${missing.length} of these have no barcode.`}</p><Button size="sm" disabled={busy} onClick={make}>{busy ? 'Making…' : missing.length === 1 ? 'Make a barcode for it' : 'Make barcodes for them'}</Button></div>}
          <Button variant="primary" size="lg" disabled={!list.length} onClick={() => window.print()}>{list.length ? `Print ${list.length} ${list.length === 1 ? 'label' : 'labels'}` : 'Choose how many first'}</Button>
          <Muted>In the print window, set margins to None and scale to 100%.</Muted>
        </Panel>
      </div>
      {list.length > 0 && <PrintSheet><style>{`@page { size: ${paper}; margin: 0 } @media print { html, body { margin: 0; background: #fff } }`}</style>{pages.map((p, i) => <div key={i} style={{ breakAfter: i < pages.length - 1 ? 'page' : 'auto', ...(sheet ? { display: 'grid', gridTemplateColumns: `repeat(${across}, ${w}mm)`, gridAutoRows: `${h}mm`, padding: `${size === 'a4_65' ? 10.7 : edge}mm ${edge}mm`, height: '296mm', overflow: 'hidden', alignContent: 'start' } : {}) }}>{p.map(label)}</div>)}</PrintSheet>}
    </div>)
}
