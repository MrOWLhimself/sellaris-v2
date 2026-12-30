import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { shrinkPicture, uploadItemPicture } from '@/lib/image'
import { naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Heading, Muted, useSave } from '@/components/ui/Kit'

const box = 'p-3 sm:p-0 bg-[var(--surface-2)] sm:bg-transparent rounded-[var(--radius)]'
// Up to seven more pictures of one item, shown on the website after the first.
export function MorePhotos({ list, onChange }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const take = (e) => { const files = [...e.target.files].slice(0, 7 - list.length); e.target.value = ''; if (files.length) save(async () => { const got = []; for (const x of files) got.push(await uploadItemPicture(staff.tenant_id, await shrinkPicture(x))); onChange([...list, ...got]) }) }
  return (
    <div><Heading>More pictures</Heading><Muted className="block mb-3">Show the back, the inside or the colour up close. Customers see them on your website.</Muted>
      <div className="flex flex-wrap gap-3">{list.map((u, i) => <span key={u} className="relative"><img src={u} alt={`Picture ${i + 2}`} className="w-20 h-20 rounded-[var(--radius)] object-cover" /><button type="button" aria-label={`Remove picture ${i + 2}`} onClick={() => onChange(list.filter((x) => x !== u))} className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[var(--surface)] border border-[var(--line-strong)] text-[13px]">✕</button></span>)}
        {list.length < 7 && <label className="w-20 h-20 rounded-[var(--radius)] border-2 border-dashed border-[var(--line-strong)] hover:border-[var(--brand)] grid place-items-center cursor-pointer focus-within:ring-4 focus-within:ring-[var(--brand)]/25 text-[var(--brand)]">{busy ? <span className="text-[13px]">Saving…</span> : <ImagePlus size={22} />}<input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Add more pictures" className="sr-only" disabled={busy} onChange={take} /></label>}</div>
      <div className="mt-2"><ErrorText>{error}</ErrorText></div></div>)
}

// Other ways to sell the same item: a pack of 6, a carton of 24, or half a yard. Stock stays in single pieces.
export function Packs({ rows, onChange, price, code }) {
  const set = (i, patch) => onChange((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div><Heading>Packs and cartons</Heading><Muted className="block mb-3">Count your stock in single pieces. When you sell a carton of 24, 24 pieces leave your stock.</Muted>
      <div className="grid gap-2 mb-2">{rows.map((r, i) => { const each = Number(r.price) / Number(r.size); return (
        <div key={r.id || `n${i}`} className={`grid grid-cols-2 sm:grid-cols-[1.1fr_0.8fr_0.9fr_1.4fr_auto] gap-2 ${box}`}>
          <Input value={r.name} maxLength={40} onChange={(e) => set(i, { name: e.target.value })} aria-label="Pack name" placeholder="e.g. Carton" required />
          <Input type="number" min="0.01" step="0.01" value={r.size} onChange={(e) => set(i, { size: e.target.value })} aria-label="How many pieces in it" placeholder="Pieces in it" required />
          <Input type="number" min="0" step="0.01" value={r.price} onChange={(e) => set(i, { price: e.target.value })} aria-label="Pack price" placeholder="Price" required />
          {code(r.barcode, (barcode) => set(i, { barcode }), 'Pack barcode')}
          <Button type="button" variant="ghost" aria-label={`Remove ${r.name || 'pack'}`} onClick={() => onChange((all) => all.filter((_, j) => j !== i))}>✕</Button>
          {each > 0 && Number.isFinite(each) && Number(price) > 0 && <Muted className="col-span-full -mt-0.5 mb-1.5">{naira(Math.round(each * 100) / 100)} for one piece in this pack</Muted>}
        </div>) })}</div>
      <Button type="button" size="sm" onClick={() => onChange((all) => [...all, { name: '', size: '', price: '', barcode: '' }])}>Add a pack</Button></div>)
}

// What a combo is made of. Its parts leave the stock when it is sold.
export function ComboParts({ rows, onChange, items, price }) {
  const priceOf = (r) => Number(items.find((i) => i.id === r.part_id)?.price || 0) * (Number(r.qty) || 0)
  const apart = rows.reduce((s, r) => s + priceOf(r), 0)
  const set = (i, patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const name = (i, text) => set(i, { text, part_id: items.find((x) => x.name.toLowerCase() === text.trim().toLowerCase())?.id || null })
  return (
    <div className="mb-3 px-1"><datalist id="combo-items">{items.map((i) => <option key={i.id} value={i.name}>{naira(i.price)}</option>)}</datalist>
      <div className="grid gap-2 mb-2">{rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_84px_auto] gap-2"><Input list="combo-items" value={r.text} onChange={(e) => name(i, e.target.value)} aria-label="Item in the combo" placeholder="Type an item you sell" aria-invalid={!!r.text && !r.part_id} />
          <Input type="number" min="0.01" step="0.01" value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} aria-label="How many" required /><Button type="button" variant="ghost" aria-label={`Remove ${r.text || 'part'}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>✕</Button></div>))}</div>
      <Button type="button" size="sm" onClick={() => onChange([...rows, { text: '', part_id: null, qty: 1 }])}>Add a part</Button>
      {apart > 0 && <p className="text-[14px] mt-3">Bought apart, these cost {naira(apart)}.{Number(price) > 0 && apart > Number(price) ? ` The customer saves ${naira(apart - Number(price))}.` : ''}</p>}</div>)
}
// A plain table such as Size, Bust, Waist. The first row is the headings.
export function GuideTable({ grid }) {
  const [head, ...all] = grid
  const rows = all.filter((r) => r.slice(1).some((v) => String(v ?? '').trim()))
  if (!head) return null
  return <div className="overflow-x-auto"><table className="w-full text-[15px] tabular-nums"><thead><tr>{head.map((h, i) => <th key={i} scope="col" className="text-left font-semibold py-2.5 pr-5 border-b-2 border-[var(--line-strong)]">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{head.map((_, j) => <td key={j} className={`py-2.5 pr-5 border-b border-[var(--line)] ${j ? '' : 'font-semibold'}`}>{r[j]}</td>)}</tr>)}</tbody></table></div>
}
export function GuideGrid({ grid, onChange }) {
  const [at, setAt] = useState(null)
  const cols = grid[0].length
  const put = (r, c, v) => onChange(grid.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)))
  return (
    <div><div className="overflow-x-auto -mx-1 px-1"><table className="border-separate border-spacing-1.5 -ml-1.5"><tbody>{grid.map((row, r) => <tr key={r}>{row.map((v, c) => <td key={c}><Input value={v} maxLength={30} autoFocus={at === `${r}-${c}`} aria-label={r ? `Row ${r}, ${grid[0][c] || `column ${c + 1}`}` : `Heading ${c + 1}`} onChange={(e) => put(r, c, e.target.value)} className={`w-[104px] ${r ? '' : 'font-semibold bg-[var(--surface-2)]!'}`} /></td>)}<td>{r > 0 && grid.length > 2 && <button type="button" aria-label={`Remove row ${r}`} className="w-9 h-9 text-[var(--ink-text-muted)]" onClick={() => onChange(grid.filter((_, i) => i !== r))}>✕</button>}</td></tr>)}</tbody></table></div>
      <div className="flex flex-wrap gap-2 mt-2">{grid.length < 25 && <Button type="button" size="sm" onClick={() => { setAt(`${grid.length}-0`); onChange([...grid, Array(cols).fill('')]) }}>Add a size</Button>}{cols < 8 && <Button type="button" size="sm" onClick={() => { setAt(`0-${cols}`); onChange(grid.map((r) => [...r, ''])) }}>Add a measurement</Button>}{cols > 2 && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(grid.map((r) => r.slice(0, -1)))}>Remove the last measurement</Button>}</div></div>)
}
