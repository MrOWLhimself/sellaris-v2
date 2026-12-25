import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Label } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

export function Tabs({ tabs }) {
  const bar = useRef(null)
  const { pathname } = useLocation()
  // On a phone, bring the open tab into view.
  useEffect(() => {
    const on = [...bar.current.querySelectorAll('[aria-current="page"]')].pop()
    if (on) bar.current.scrollLeft = on.offsetLeft - bar.current.clientWidth / 2 + on.clientWidth / 2
  }, [pathname])
  return (
    <div ref={bar} className="no-print relative flex gap-1 mb-6 border-b border-[var(--line)] overflow-x-auto">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.end}
          className={({ isActive }) => `px-3.5 py-2.5 text-[13px] border-b-2 -mb-px transition-colors whitespace-nowrap ${isActive
            ? 'border-[var(--violet-bright)] text-[var(--ink-text)] font-medium'
            : 'border-transparent text-[var(--ink-text-muted)] hover:text-[var(--ink-text)]'}`}>
          {tab.label}
        </NavLink>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition-colors relative shrink-0 disabled:opacity-40 ${checked ? 'bg-[var(--violet)]' : 'bg-[var(--ink-text-faint)]'}`}>
      <span className={`absolute left-0 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
    </button>
  )
}

export function ToggleRow({ title, desc, ...toggle }) {
  return (
    <div className="flex items-center justify-between gap-4 p-3.5 bg-[var(--surface-3)] rounded-[var(--radius)] mb-2">
      <div>
        <div className="text-[13.5px] font-medium">{title}</div>
        {desc && <div className="text-[12px] text-[var(--ink-text-muted)]">{desc}</div>}
      </div>
      <Toggle label={title} {...toggle} />
    </div>
  )
}

// Wraps one input so its label is tied to it.
export function Field({ label, hint, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[13px] text-[var(--ink-text-muted)] mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[12px] text-[var(--ink-text-muted)] mt-1">{hint}</span>}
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
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}
      className={`m-auto w-[calc(100%-24px)] ${wide ? 'max-w-[760px]' : 'max-w-[480px]'} max-h-[92dvh] overflow-auto rounded-[var(--radius-lg)] bg-[var(--surface)] text-[var(--ink-text)] p-0 backdrop:bg-black/45`}>
      <div className="p-5 md:p-6">
        <div className="no-print flex items-start justify-between gap-4 mb-4">
          <h2 id={id} className="font-[var(--font-display)] text-[18px] font-medium">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-8 h-8 -mr-1 rounded-full hover:bg-[var(--surface-2)] text-[var(--ink-text-muted)]">✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export const ErrorText = ({ children }) => (children ? <p role="alert" className="text-[13px] text-[var(--danger)] mb-4">{children}</p> : null)
export const GoodText = ({ children }) => (children ? <p role="status" className="text-[13px] text-[var(--success)] mb-4">{children}</p> : null)
export const Loading = () => <p className="text-[13px] text-[var(--ink-text-muted)]">Loading…</p>
export const Panel = ({ className = '', ...p }) => <div className={`bg-[var(--surface-2)] rounded-[var(--radius)] ${className}`} {...p} />
export const Heading = ({ children, className = '' }) => <h2 className={`text-[14px] font-medium mb-3 ${className}`}>{children}</h2>
export const Muted = ({ children, className = '' }) => <span className={`text-[12px] text-[var(--ink-text-muted)] ${className}`}>{children}</span>

export function PageIntro({ title, children, action }) {
  return (
    <div className="no-print flex flex-wrap justify-between items-start gap-3 mb-4">
      <div className="max-w-[640px]">
        {title && <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1">{title}</h1>}
        <p className="text-[13px] text-[var(--ink-text-muted)]">{children}</p>
      </div>
      {action}
    </div>
  )
}

// columns: [{ label, get: row => node, right }]
export function DataTable({ columns, rows, empty, onRow, foot }) {
  if (!rows.length) return <Panel className="p-5 text-[13px] text-[var(--ink-text-muted)]">{empty}</Panel>
  return (
    <Panel className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-[var(--line-strong)]">
            {columns.map((c, i) => <th key={i} scope="col" className={`px-4 py-2.5 text-[12px] font-medium text-[var(--ink-text-muted)] whitespace-nowrap ${c.right ? 'text-right' : 'text-left'}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i} className={`border-b border-[var(--line)] last:border-0 ${onRow ? 'cursor-pointer hover:bg-[var(--surface-3)]' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
              {columns.map((c, j) => (
                <td key={j} className={`px-4 py-3 ${c.right ? 'text-right font-[var(--font-mono)] whitespace-nowrap' : ''}`}>
                  {onRow && j === 0 ? <button type="button" className="text-left font-medium" onClick={(e) => { e.stopPropagation(); onRow(r) }}>{c.get(r)}</button> : c.get(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {foot && <tfoot><tr className="border-t border-[var(--line-strong)] font-medium">{foot.map((f, i) => <td key={i} className={`px-4 py-3 ${columns[i]?.right ? 'text-right font-[var(--font-mono)] whitespace-nowrap' : ''}`}>{f}</td>)}</tr></tfoot>}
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
      if (id === latest.current) setState((s) => ({ data: s.data, error: e.message, loading: false }))
    }
  }, deps)
  useEffect(() => { run(); return () => { latest.current++ } }, [run])
  return { ...state, reload: run }
}

// Runs a save, tracks busy and error. Returns true when it worked.
export function useSave() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function save(fn) {
    setBusy(true); setError(null)
    try { await fn(); return true } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }
  return { busy, error, setError, save }
}
