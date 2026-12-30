import { useState } from 'react'
import { naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field, Modal, Muted } from '@/components/ui/Kit'

const pill = (on, off) => `px-3.5 min-h-11 rounded-[var(--radius)] text-[14.5px] border text-left ${off ? 'opacity-40 cursor-not-allowed ' : ''}${on
  ? 'bg-[var(--fill)] text-[var(--on-fill)] border-[var(--brand)]' : 'bg-[var(--surface-2)] border-[var(--line-strong)] hover:border-[var(--brand-bright)]'}`

// Choose a size or colour, extras and a note for one item.
// priced(itemId, unitId, usual) gives the customer's own price when they have one.
export function ItemOptions({ item, onAdd, onClose, soldOut, priced = (_i, _u, p) => p, packOut = () => false }) {
  const [variant, setVariant] = useState(item.variants.length ? null : item)
  const [unit, setUnit] = useState(item.unit || null)
  const [picked, setPicked] = useState([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)

  function toggle(group, id) {
    const inGroup = group.options.map((o) => o.id)
    setPicked((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id)
      if (group.max_select === 1) return [...p.filter((x) => !inGroup.includes(x)), id]
      return p.filter((x) => inGroup.includes(x)).length < group.max_select ? [...p, id] : p
    })
  }
  const chosen = item.groups.flatMap((g) => g.options).filter((o) => picked.includes(o.id))
  const missing = !variant ? 'Choose an option' : item.groups.find((g) => g.options.filter((o) => picked.includes(o.id)).length < g.min_select)
  const units = variant?.units || []
  const price = priced((variant || item).id, unit?.id, unit?.price ?? variant?.price ?? item.price) + chosen.reduce((s, o) => s + Number(o.price), 0)

  return (
    <Modal title={item.name} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onAdd({ item: variant, unit, qty: Number(qty), modifiers: chosen, note: note.trim(), price }) }}>
        {item.variants.length > 0 && (
          <fieldset className="mb-5">
            <legend className="text-[14px] font-medium mb-2">Options</legend>
            <div className="grid grid-cols-2 gap-2">
              {item.variants.map((v) => (
                <button key={v.id} type="button" aria-pressed={variant?.id === v.id} disabled={soldOut(v)} onClick={() => { setVariant(v); setUnit(null) }} className={pill(variant?.id === v.id, soldOut(v))}>
                  {v.variant_label}<span className="block text-[13px] opacity-80">{soldOut(v) ? 'Out of stock' : naira(v.price)}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {units.length > 0 && (
          <fieldset className="mb-5"><legend className="text-[14px] font-medium mb-2">Sell as</legend>
            <div className="grid grid-cols-2 gap-2">{[null, ...units].map((u) => { const off = !!u && packOut(variant, u); return (
              <button key={u?.id || 'one'} type="button" aria-pressed={(unit?.id || null) === (u?.id || null)} disabled={off} onClick={() => setUnit(u)} className={`py-2 ${pill((unit?.id || null) === (u?.id || null), off)}`}>
                {u ? u.name : 'Single'}<span className="block text-[13px] opacity-80">{off ? 'Not enough in stock' : `${u ? `${u.size} in it, ` : ''}${naira(priced(variant.id, u?.id, u ? u.price : variant.price))}`}</span></button>) })}</div></fieldset>
        )}
        {item.groups.map((g) => (
          <fieldset key={g.id} className="mb-5">
            <legend className="text-[14px] font-medium mb-2">{g.name} <Muted>{g.min_select > 0 ? `choose ${g.min_select === g.max_select ? g.min_select : `${g.min_select} to ${g.max_select}`}` : `optional, up to ${g.max_select}`}</Muted></legend>
            <div className="grid grid-cols-2 gap-2">
              {g.options.map((o) => (
                <button key={o.id} type="button" aria-pressed={picked.includes(o.id)} onClick={() => toggle(g, o.id)} className={pill(picked.includes(o.id))}>
                  {o.name}{o.price > 0 && <span className="block text-[13px] opacity-80">+{naira(o.price)}</span>}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="grid grid-cols-[1fr_96px] gap-3">
          <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Optional" /></Field>
          <Field label="Quantity"><Input type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} required /></Field>
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full mt-5" disabled={!!missing || !(Number(qty) > 0)}>
          {missing ? (typeof missing === 'string' ? missing : `Choose ${missing.name}`) : `Add, ${naira(price * Number(qty || 0))}`}
        </Button>
      </form>
    </Modal>
  )
}
