import { ArrowDown, ArrowUp } from 'lucide-react'

// How far a figure moved from the period before. "good" says whether going up is good news.
export function Change({ now, before, good = true, dark }) {
  const a = Number(now); const b = Number(before)
  const plain = dark ? '' : 'text-[var(--ink-text-muted)]'
  if (!b) return <span className={`text-[14px] ${plain}`}>{a ? 'nothing before' : 'no change'}</span>
  const pct = ((a - b) / Math.abs(b)) * 100
  const size = Math.abs(pct) >= 10 ? Math.round(Math.abs(pct)) : Math.round(Math.abs(pct) * 10) / 10
  if (!size) return <span className={`text-[14px] ${plain}`}>no change</span>
  const up = pct > 0; const Icon = up ? ArrowUp : ArrowDown
  const tone = dark ? (up === good ? 'text-[#6EE7A0]' : 'text-[#FFB9BE]') : up === good ? 'text-[var(--success)]' : 'text-[var(--danger)]'
  return <span className={`inline-flex items-center gap-0.5 text-[14px] font-semibold whitespace-nowrap ${tone}`}><Icon size={14} strokeWidth={2.4} aria-hidden="true" />{size.toLocaleString('en-NG')}% {up ? 'more' : 'less'}</span>
}
