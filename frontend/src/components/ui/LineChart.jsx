import { useEffect, useRef, useState } from 'react'

const NOW = '#059669'
const BEFORE = '#64748B'
const short = (n) => { const a = Math.abs(n); const s = n < 0 ? '-' : ''; const f = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString('en-NG'); return a >= 1e9 ? `${s}${f(a / 1e9)}B` : a >= 1e6 ? `${s}${f(a / 1e6)}M` : a >= 1e4 ? `${s}${f(a / 1e3)}K` : `${s}${a.toLocaleString('en-NG')}` }
// Round steps for the scale: 1, 2, 2.5 or 5 times a power of ten.
function scale(lo, hi) {
  const raw = (hi - lo || 1) / 4; const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)
  const from = Math.floor(lo / step) * step; const ticks = []
  for (let v = from; v < hi + step; v += step) ticks.push(Math.round(v * 1e6) / 1e6)
  return ticks
}

// These days as a green line, the days before as a grey one. points: [{ label, long, now, before, beforeLabel }]; now is null for time still to come.
export function LineChart({ points, names, format, title }) {
  const box = useRef(null)
  const [w, setW] = useState(0)
  const [at, setAt] = useState(null)
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); o.observe(box.current); return () => o.disconnect() }, [])
  const two = points.some((p) => p.before != null)
  const all = points.flatMap((p) => [p.now, p.before]).filter((v) => v != null)
  const ticks = scale(Math.min(0, ...all), Math.max(1, ...all))
  const H = 264; const top = 12; const bottom = 30; const right = 14
  const left = Math.max(...ticks.map((t) => short(t).length)) * 7.4 + 14
  const x = (i) => left + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (w - left - right)
  const y = (v) => top + (1 - (v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (H - top - bottom)
  const line = (k) => { let on = false; return points.map((p, i) => { if (p[k] == null) { on = false; return '' } const c = `${on ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`; on = true; return c }).join('') }
  const lastAt = points.findLastIndex((p) => p.now != null)
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor((w - left) / 74))))
  const near = (e) => { const r = box.current.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - left) / (w - left - right)) * (points.length - 1)); setAt(Math.max(0, Math.min(points.length - 1, i || 0))) }
  const key = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setAt((i) => Math.max(0, Math.min(points.length - 1, (i ?? (d > 0 ? -1 : points.length)) + d))) } if (e.key === 'Escape') setAt(null) }
  const p = at == null ? null : points[at]
  return (
    <figure className="m-0">
      {two && <figcaption className="flex flex-wrap gap-x-5 gap-y-1 mb-3 text-[13.5px] text-[var(--ink-text-muted)]">{[[NOW, names[0]], [BEFORE, names[1]]].map(([c, n]) => <span key={n} className="inline-flex items-center gap-2"><span className="w-4 h-[3px] rounded-full" style={{ background: c }} />{n}</span>)}</figcaption>}
      <div ref={box} className="relative" style={{ height: H }}>
        {w > 0 && (
          <svg width={w} height={H} role="img" aria-label={`${title}. The table below has the same figures. Use the arrow keys to read each point.`} tabIndex={0} className="block touch-pan-y rounded-[8px] focus-visible:outline-2 focus-visible:outline-[var(--brand-bright)]"
            onPointerMove={near} onPointerDown={near} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
            {ticks.map((t) => <g key={t}><line x1={left} x2={w - right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'rgba(15,23,42,0.22)' : 'rgba(15,23,42,0.08)'} /><text x={left - 9} y={y(t) + 4} textAnchor="end" className="text-[12.5px] tabular-nums" fill="var(--ink-text-muted)">{short(t)}</text></g>)}
            {points.map((q, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 && points.length > 1 ? 'start' : x(i) > w - 40 ? 'end' : 'middle'} className="text-[12.5px]" fill="var(--ink-text-muted)">{q.label}</text>)}
            {lastAt > 0 && <path d={`${line('now')}L${x(lastAt)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={NOW} opacity="0.09" />}
            {two && <path d={line('before')} fill="none" stroke={BEFORE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" opacity="0.75" />}
            <path d={line('now')} fill="none" stroke={NOW} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {p && <line x1={x(at)} x2={x(at)} y1={top} y2={H - bottom} stroke="rgba(15,23,42,0.3)" />}
            {p?.before != null && <circle cx={x(at)} cy={y(p.before)} r="4.5" fill={BEFORE} stroke="var(--surface)" strokeWidth="2" />}
            {p?.now != null && <circle cx={x(at)} cy={y(p.now)} r="5" fill={NOW} stroke="var(--surface)" strokeWidth="2" />}
            {!p && lastAt >= 0 && <circle cx={x(lastAt)} cy={y(points[lastAt].now)} r="4.5" fill={NOW} stroke="var(--surface)" strokeWidth="2" />}
          </svg>
        )}
        {p && (
          <div role="status" className="pointer-events-none absolute top-1 z-10 w-max max-w-[230px] rounded-[var(--radius-sm)] bg-[var(--night)] text-white px-3.5 py-2.5 shadow-[var(--shadow-lift)]" style={x(at) > w / 2 ? { right: w - x(at) + 12 } : { left: x(at) + 12 }}>
            {p.now != null && <><div className="text-[16px] font-semibold">{format(p.now)}</div><div className="flex items-center gap-2 text-[13px] text-white/75"><span className="w-3.5 h-[3px] rounded-full bg-[#34D399]" />{p.long}</div></>}
            {p.before != null && <div className={p.now != null ? 'mt-2' : ''}><div className="text-[14.5px] font-semibold">{format(p.before)}</div><div className="flex items-center gap-2 text-[13px] text-white/75"><span className="w-3.5 h-[3px] rounded-full bg-[#94A3B8]" />{p.beforeLabel}</div></div>}
          </div>
        )}
      </div>
    </figure>
  )
}
