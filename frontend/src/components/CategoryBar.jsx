import { insideOf, mainsOf } from '@/lib/categories'

// Main categories in one row. Choosing one shows what is inside it in a second row.
export function CategoryBar({ categories, value, onChange, chip, dark = false, className = '' }) {
  const mains = mainsOf(categories)
  const main = mains.find((m) => m.id === value) || mains.find((m) => insideOf(categories, m.id).some((c) => c.id === value))
  const inside = main ? insideOf(categories, main.id) : []
  const sub = (on) => `shrink-0 min-h-11 px-3 text-[15px] border-b-2 ${on ? 'border-[var(--fill)] font-semibold' : `border-transparent ${dark ? 'text-white/75' : 'text-[var(--ink-text-muted)]'}`} ${dark ? 'text-white' : ''}`
  const row = `no-bar flex overflow-x-auto ${className}`
  return (
    <>
      <div role="group" aria-label="Main categories" className={`${row} gap-2 ${inside.length ? 'pb-1.5' : 'pb-4'}`}>
        <button type="button" aria-pressed={!value} onClick={() => onChange(null)} className={chip(!value)}>All</button>
        {mains.map((c) => <button key={c.id} type="button" aria-pressed={main?.id === c.id} onClick={() => onChange(c.id)} className={chip(main?.id === c.id)}>{c.name}</button>)}
      </div>
      {inside.length > 0 && <div role="group" aria-label={`Inside ${main.name}`} className={`${row} gap-1 pb-3`}>
        <button type="button" aria-pressed={value === main.id} onClick={() => onChange(main.id)} className={sub(value === main.id)}>Everything</button>
        {inside.map((c) => <button key={c.id} type="button" aria-pressed={value === c.id} onClick={() => onChange(c.id)} className={sub(value === c.id)}>{c.name}</button>)}
      </div>}
    </>
  )
}

// The choices for an item: main categories, with what is inside them under their name.
export const categoryOptions = (categories) => mainsOf(categories).map((m) => {
  const inside = insideOf(categories, m.id)
  return inside.length ? <optgroup key={m.id} label={m.name}><option value={m.id}>{m.name}, no smaller group</option>{inside.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup> : <option key={m.id} value={m.id}>{m.name}</option>
})
