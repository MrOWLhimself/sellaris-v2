import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Label, Muted } from '@/components/ui/Kit'
import { naira } from '@/lib/format'

export const BLANK_LINE = { item_id: '', qty: '', cost: '' }
const size = (l) => (l.size === undefined || l.size === '' ? 1 : Number(l.size) || 1)
// Rows of item, how many and what each costs. Stock bought by the carton is counted in pieces when it arrives.
export function ItemLines({ items, units = [], lines, setLines }) {
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  return (
    <div>
      <Label>Items</Label>
      {lines.map((l, i) => {
        const packs = units.filter((u) => u.item_id === l.item_id)
        const own = l.pack === 'other'
        const pieces = size(l) * Number(l.qty)
        return (
          <div key={i} className="py-3 border-b border-[var(--line)] first-of-type:pt-0">
            <div className="flex gap-2 mb-2">
              <Select aria-label="Item" value={l.item_id} onChange={(e) => set(i, { item_id: e.target.value, pack: '', unit: '', size: '' })} className="flex-1 min-w-0"><option value="">Select item…</option>{items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}</Select>
              {lines.length > 1 && <Button type="button" variant="ghost" className="h-11 px-3" aria-label="Remove this item" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</Button>}
            </div>
            <div className="grid grid-cols-[80px_1fr] sm:grid-cols-[80px_1fr_1fr] gap-2">
              <Input aria-label="Quantity" type="number" min="0" step="any" placeholder="Qty" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
              <Select aria-label="Bought as" value={l.pack || ''} onChange={(e) => { const u = packs.find((x) => x.id === e.target.value); set(i, { pack: e.target.value, unit: u?.name || (e.target.value === 'other' ? 'Carton' : ''), size: u ? String(Number(u.size)) : '' }) }}><option value="">Single ones</option>{packs.map((u) => <option key={u.id} value={u.id}>{u.name} of {Number(u.size)}</option>)}<option value="other">Carton or pack…</option></Select>
              <Input aria-label={l.pack ? `Cost of one ${(l.unit || 'pack').toLowerCase()}` : 'Cost each'} type="number" min="0" step="any" className="max-sm:col-span-2" placeholder={l.pack ? `Cost per ${(l.unit || 'pack').toLowerCase()}` : 'Cost each'} value={l.cost} onChange={(e) => set(i, { cost: e.target.value })} />
            </div>
            {own && <div className="grid grid-cols-2 gap-2 mt-2"><Input aria-label="Name of the pack" value={l.unit} maxLength={40} onChange={(e) => set(i, { unit: e.target.value })} placeholder="e.g. Carton" /><Input aria-label="How many are inside" type="number" min="0.01" step="any" value={l.size} onChange={(e) => set(i, { size: e.target.value })} placeholder="How many inside?" required={!!l.item_id && Number(l.qty) > 0} /></div>}
            {l.pack && size(l) !== 1 && Number(l.qty) > 0 && <Muted className="block mt-1.5">{pieces.toLocaleString('en-NG')} pieces{Number(l.cost) > 0 && `, ${naira(Math.round((Number(l.cost) / size(l)) * 100) / 100)} each`}</Muted>}
          </div>)
      })}
      <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setLines([...lines, { ...BLANK_LINE }])}>+ Add item</Button>
    </div>
  )
}
export const goodLines = (lines) => lines.filter((l) => l.item_id && Number(l.qty) > 0).map((l) => ({ item_id: l.item_id, qty: Number(l.qty), cost: Number(l.cost) || 0, ...(l.pack && size(l) !== 1 ? { unit_name: l.unit.trim() || 'Pack', unit_size: size(l) } : {}) }))
