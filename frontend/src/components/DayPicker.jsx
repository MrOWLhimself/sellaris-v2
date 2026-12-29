import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { addDays, today } from '@/lib/format'

export function DayPicker({ day, onChange, step = 1 }) {
  return (
    <div className="flex items-center gap-2">
      <Button className="px-3" aria-label="Earlier" onClick={() => onChange(addDays(day, -step))}>‹</Button>
      <Input type="date" aria-label="Day" className="w-[160px]" value={day} onChange={(e) => e.target.value && onChange(e.target.value)} />
      <Button className="px-3" aria-label="Later" onClick={() => onChange(addDays(day, step))}>›</Button>
      {day !== today() && <Button variant="ghost" onClick={() => onChange(today())}>Today</Button>}
    </div>
  )
}
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export function WeekDays({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">{DAYS.map((d, i) => { const on = value.includes(i + 1); return (
      <button key={d} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== i + 1) : [...value, i + 1].sort())} className={`w-12 h-10 rounded-[var(--radius)] text-[14px] font-medium ${on ? 'bg-[var(--fill)] text-[var(--on-fill)]' : 'bg-[var(--surface-2)]'}`}>{d}</button>) })}</div>
  )
}
