import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { Label } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { isNetworkError, NO_NET, sayError } from '@/lib/errors'

export function Tabs({ tabs }) {
  const bar = useRef(null)
  const { pathname } = useLocation()
  // On a phone, bring the open tab into view.
  useEffect(() => {
    const on = [...bar.current.querySelectorAll('[aria-current="page"]')].pop()
    if (on) bar.current.scrollLeft = on.offsetLeft - bar.current.clientWidth / 2 + on.clientWidth / 2
  }, [pathname])
  return (
    <div ref={bar} className="no-print no-bar relative flex md:flex-wrap gap-1 mb-6 [.on-night_&]:mb-0 -mx-1 px-1 overflow-x-auto">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.end}
          className={({ isActive }) => `px-3.5 h-10 flex items-center rounded-[var(--radius)] text-[14.5px] transition-colors whitespace-nowrap ${isActive
            ? 'bg-[var(--fill)] text-[var(--on-fill)] font-semibold'
            : 'text-[var(--ink-text-muted)] font-medium hover:text-[var(--ink-text)] hover:bg-[var(--surface-2)]'}`}>{tab.locked && <Lock size={14} className="mr-1.5" aria-label="Needs a bigger plan" />}
          {tab.label}
        </NavLink>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`before:absolute before:-inset-x-1 before:-inset-y-2.5 w-11 h-6 rounded-full transition-colors relative shrink-0 disabled:opacity-40 ${checked ? 'bg-[var(--brand)]' : 'bg-[var(--ink-text-faint)]'}`}>
      <span className={`absolute left-0 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
    </button>
  )
}

export function ToggleRow({ title, desc, ...toggle }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4 panel mb-2.5">
      <div>
        <div className="text-[15px] font-semibold">{title}</div>
        {desc && <div className="text-[13px] text-[var(--ink-text-muted)]">{desc}</div>}
      </div>
      <Toggle label={title} {...toggle} />
    </div>
  )
}

// Wraps one input so its label is tied to it.
export function Field({ label, hint, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[14px] font-semibold mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[13px] text-[var(--ink-text-muted)] mt-1">{hint}</span>}
    </label>
  )
}
export { Label }

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const el = ref.current
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}
      className={`m-auto w-[calc(100%-24px)] ${wide ? 'max-w-[760px]' : 'max-w-[480px]'} max-h-[92dvh] overflow-auto rounded-[var(--radius-lg)] bg-[var(--surface)] text-[var(--ink-text)] p-0 shadow-[var(--shadow-lift)] backdrop:bg-[var(--night)]/55`}>
      <div className="p-5 md:p-7">
        <div className="no-print flex items-start justify-between gap-4 mb-4">
          <h2 id={id} className="font-display text-[26px] font-semibold leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2.5 -mt-1.5 shrink-0 rounded-full hover:bg-[var(--surface-2)] text-[var(--ink-text-muted)]">✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export const ErrorText = ({ children }) => (children ? <p role="alert" className="text-[14px] text-[var(--danger)] mb-4">{children}</p> : null)
export const GoodText = ({ children }) => (children ? <p role="status" className="text-[14px] text-[var(--success)] mb-4">{children}</p> : null)
export const Loading = () => <div role="status" className="loading"><span className="sr-only">Loading…</span><div aria-hidden="true" className="grid gap-3 max-w-[760px]"><div className="bone h-7 w-1/2 max-w-[240px] rounded-[10px]" />{[0, 1, 2].map((i) => <div key={i} className="bone h-[74px] rounded-[18px]" />)}</div></div>
export const Panel = ({ className = '', ...p }) => <div className={`panel ${className}`} {...p} />
export const Heading = ({ children, className = '' }) => <h2 className={`font-display text-[21px] font-semibold leading-tight mb-3.5 ${className}`}>{children}</h2>
export const Muted = ({ children, className = '' }) => <span className={`text-[13px] text-[var(--ink-text-muted)] ${className}`}>{children}</span>

// The top of every page: title, what it is for, its main button and its tabs.
export function Stage({ title, note, action, tabs, children }) {
  return (
    <header className="stage on-night no-print">
      <div className="flex flex-wrap justify-between items-end gap-x-6 gap-y-4">
        <div className="max-w-[640px]">
          <h1 className="font-display text-[32px] md:text-[42px] font-semibold leading-[1.05] tracking-[-0.035em] text-balance">{title}</h1>
          {note && <p className="text-[14.5px] md:text-[15px] text-[var(--ink-text-muted)] mt-2">{note}</p>}
        </div>
        {action && <div className="flex flex-wrap gap-2">{action}</div>}
      </div>
      {tabs && <div className="mt-5">{tabs}</div>}
      {children}
    </header>
  )
}

export function PageIntro({ title, children, action }) {
  if (title) return <Stage title={title} note={children} action={action} />
  return (
    <div className="no-print flex flex-wrap justify-between items-start gap-3 mb-4">
      <div className="max-w-[640px]">
        <p className="text-[14.5px] text-[var(--ink-text-muted)]">{children}</p>
      </div>
      {action}
    </div>
  )
}

// columns: [{ label, get: row => node, right }]
export function DataTable({ columns, rows, empty, onRow, foot }) {
  if (!rows.length) return <Panel className="px-6 py-8 text-[14.5px] text-[var(--ink-text-muted)]">{empty}</Panel>
  return (
    <Panel className="overflow-x-auto">
      <table className="w-full text-[14.5px] max-md:min-w-(--wide)" style={{ '--wide': `${columns.length * 112}px` }}>
        <thead>
          <tr className="bg-[var(--surface-2)]">
            {columns.map((c, i) => <th key={i} scope="col" className={`px-4 first:pl-5 last:pr-5 py-3 text-[13.5px] font-medium text-[var(--ink-text-muted)] whitespace-nowrap ${c.right ? 'text-right' : 'text-left'}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i} className={`border-b border-[var(--line)] last:border-0 ${onRow ? 'cursor-pointer hover:bg-[var(--surface-2)]' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
              {columns.map((c, j) => (
                <td key={j} className={`px-4 first:pl-5 last:pr-5 py-3.5 max-md:first:min-w-[124px] ${c.right ? 'text-right tabular-nums whitespace-nowrap' : ''}`}>
                  {onRow && j === 0 ? <button type="button" className="text-left font-semibold" onClick={(e) => { e.stopPropagation(); onRow(r) }}>{c.get(r)}</button> : c.get(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {foot && <tfoot><tr className="border-t border-[var(--line-strong)] font-medium">{foot.map((f, i) => <td key={i} className={`px-4 first:pl-5 last:pr-5 py-3.5 ${columns[i]?.right ? 'text-right tabular-nums whitespace-nowrap' : ''}`}>{f}</td>)}</tr></tfoot>}
      </table>
    </Panel>
  )
}

export function SaveBar({ busy, label = 'Save', busyLabel = 'Saving…', onCancel, danger, disabled }) {
  return (
    <div className="flex gap-2 justify-end mt-5">
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={busy || disabled}>{busy ? busyLabel : label}</Button>
    </div>
  )
}

// Loads data, keeps the error, and reloads on demand. fn may throw or return data.
export function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const latest = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const id = ++latest.current
    try {
      const data = await fn()
      if (id === latest.current) setState({ data, error: null, loading: false })
    } catch (e) {
      if (id === latest.current) setState((s) => ({ data: s.data, error: sayError(e), loading: false }))
    }
  }, deps)
  useEffect(() => { run(); return () => { latest.current++ } }, [run])
  useEffect(() => {
    if (state.error !== NO_NET) return
    window.addEventListener('online', run); return () => window.removeEventListener('online', run)
  }, [state.error, run])
  return { ...state, reload: run }
}

// Runs a save, tracks busy and error. Returns true when it worked.
// A save that takes the key can be sent again safely: the server counts it once. Others say to check first.
export function useSave() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  // The same code goes with every retry, so money is never recorded twice when the reply gets lost.
  const key = useRef(crypto.randomUUID())
  async function save(fn) {
    setBusy(true); setError(null)
    try { await fn(key.current); key.current = crypto.randomUUID(); return true } catch (e) { setError(!isNetworkError(e) ? e.message : fn.length ? 'The internet dropped. Try again when it is back. It will not be counted twice.' : 'The internet dropped before Sellaris answered. When it is back, check whether this was saved before you try again.'); return false } finally { setBusy(false) }
  }
  return { busy, error, setError, save }
}
