import { TriangleAlert } from 'lucide-react'
import { addDays, clock12, longDay, naira, today, whenText } from '@/lib/format'
import { Input, Select } from '@/components/ui/Input'
import { Field } from '@/components/ui/Kit'

// Red everywhere the order goes, so nobody cooks past it.
export function AllergyNote({ text, big, className = '' }) {
  if (!text) return null
  return <p className={`flex items-start gap-2 rounded-[var(--radius)] bg-[#B3252D] text-white font-semibold ${big ? 'text-[18px] px-4 py-3' : 'text-[14.5px] px-3 py-2'} ${className}`}><TriangleAlert size={big ? 22 : 18} aria-hidden="true" className="shrink-0 mt-0.5" /><span>Allergy: {text}</span></p>
}
export const AllergyField = ({ value, onChange, label = 'Allergies', className, ...rest }) => (
  <Field label={label} className={className}><Input value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} placeholder="e.g. peanuts, shellfish" autoComplete="off" {...rest} /></Field>
)
export const ForLater = ({ at, className = '' }) => (at ? <p className={`text-[14.5px] font-semibold ${className}`}>For {whenText(at)}</p> : null)

// What a customer adds for the person who served them. Cash tips stay with the person, so they are not asked for.
export const takesTip = (method) => ['card', 'pos', 'transfer'].includes(method)
export function TipField({ value, onChange, amount, big }) {
  const some = Number(value) > 0
  return (
    <Field label="Tip for whoever served them" hint={some ? `The customer pays ${naira(Number(amount || 0) + Number(value))} in all` : 'Leave it empty if there is none'}>
      <Input type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0" className={big ? 'h-13 text-[18px]' : undefined} />
    </Field>
  )
}

const HALF = 30 * 60000
const at = (day, mins) => new Date(`${day}T${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}:00+01:00`)
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
// The half hours a business can have an order ready on a day, given its hours and how long it needs.
export function slotsOn(day, { open, close, prep }) {
  const a = mins(open); const b = mins(close); const soonest = Date.now() + prep * 60000; const out = []
  for (let m = 0; m < 1440; m += 30) if (b > a ? m >= a && m <= b : m >= a || m <= b) { const t = at(day, m); if (t.getTime() >= soonest) out.push(t.toISOString()) }
  return out
}
// A customer picks a day, then a time. An empty value means as soon as possible.
export function LaterPicker({ later, value, onChange }) {
  const days = Array.from({ length: Number(later.days) + 1 }, (_, i) => addDays(today(), i)).filter((d) => slotsOn(d, later).length)
  const day = value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }) : ''
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="When do you want it?" className={day ? '' : 'col-span-2'}><Select value={day} onChange={(e) => onChange(e.target.value ? slotsOn(e.target.value, later)[0] : '')}><option value="">As soon as possible</option>{days.map((d) => <option key={d} value={d}>{d === today() ? 'Later today' : d === addDays(today(), 1) ? 'Tomorrow' : longDay(d)}</option>)}</Select></Field>
      {day && <Field label="Time"><Select value={value} onChange={(e) => onChange(e.target.value)}>{slotsOn(day, later).map((s) => <option key={s} value={s}>{clock12(s)}</option>)}</Select></Field>}
    </div>
  )
}
// Staff can choose any time. The input shows the time in Nigeria.
export function WantedField({ value, onChange, className }) {
  const local = value ? `${new Date(value).toLocaleString('sv-SE', { timeZone: 'Africa/Lagos' }).replace(' ', 'T').slice(0, 16)}` : ''
  const least = new Date(Date.now() + HALF / 6).toLocaleString('sv-SE', { timeZone: 'Africa/Lagos' }).replace(' ', 'T').slice(0, 16)
  return <Field label="Ready at" className={className}><Input type="datetime-local" min={least} value={local} onChange={(e) => onChange(e.target.value ? new Date(`${e.target.value}:00+01:00`).toISOString() : '')} /></Field>
}
