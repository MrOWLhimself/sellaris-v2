import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Label } from '@/components/ui/Kit'

export const BLANK_LINE = { item_id: '', qty: '', cost: '' }
// Rows of item, quantity and (for purchases) cost.
export function ItemLines({ items, lines, setLines, cost }) {
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  return (
    <div>
      <Label>Items</Label>
      {lines.map((l, i) => (
        <div key={i} className="flex gap-2 mb-2">
          <Select aria-label="Item" value={l.item_id} onChange={(e) => set(i, { item_id: e.target.value })} className="flex-1 min-w-0"><option value="">Select item…</option>{items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}</Select>
          <Input aria-label="Quantity" type="number" min="0" step="any" placeholder="Qty" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} className="w-20" />
          {cost && <Input aria-label="Cost each" type="number" min="0" step="any" placeholder="Cost each" value={l.cost} onChange={(e) => set(i, { cost: e.target.value })} className="w-28" />}
          {lines.length > 1 && <Button type="button" variant="ghost" aria-label="Remove this item" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</Button>}
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={() => setLines([...lines, { ...BLANK_LINE }])}>+ Add item</Button>
    </div>
  )
}
export const goodLines = (lines) => lines.filter((l) => l.item_id && Number(l.qty) > 0).map((l) => ({ item_id: l.item_id, qty: Number(l.qty), cost: Number(l.cost) || 0 }))
