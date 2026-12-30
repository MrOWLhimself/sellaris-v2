import { useEffect, useRef, useState } from 'react'

const KEY = 'w-16 h-16 rounded-full'
const NUMBER = `${KEY} bg-[var(--surface-3)] font-display text-[22px] font-medium hover:bg-[var(--surface-2)] active:scale-95 transition-all`

export function PinPad({ length = 4, onComplete, error, busy }) {
  const [digits, setDigits] = useState([])
  const clear = useRef(null)
  useEffect(() => () => clearTimeout(clear.current), [])

  function press(d) {
    if (busy || digits.length >= length) return
    const next = [...digits, d]
    setDigits(next)
    if (next.length === length) {
      onComplete(next.join(''))
      clear.current = setTimeout(() => setDigits([]), 400)
    }
  }
  const backspace = () => setDigits((d) => d.slice(0, -1))
  // Computers have keys.
  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return
      if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') backspace()
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  })

  return (
    <div className="flex flex-col items-center">
      <div className="flex gap-3 mb-6" role="status" aria-label={`${digits.length} of ${length} numbers entered`}>
        {Array.from({ length }).map((_, i) => <span key={i} className={`w-3.5 h-3.5 rounded-full border-2 ${i < digits.length ? 'bg-[var(--brand)] border-[var(--brand)]' : 'border-[var(--line-strong)]'} ${error ? 'border-[var(--danger)]' : ''}`} />)}
      </div>
      {error && <p role="alert" className="text-[14.5px] text-[var(--danger)] text-center mb-4">{error}</p>}
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} type="button" onClick={() => press(String(n))} disabled={busy} className={NUMBER}>{n}</button>)}
        <span />
        <button type="button" onClick={() => press('0')} disabled={busy} className={NUMBER}>0</button>
        <button type="button" onClick={backspace} disabled={busy} className={`${KEY} text-[14px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)]`}>Del</button>
      </div>
    </div>
  )
}

// Asked twice, because a PIN typed wrong once would lock its owner out.
export function NewPin({ onSave, error }) {
  const [first, setFirst] = useState(null)
  const [wrong, setWrong] = useState(null)
  function take(pin) {
    setWrong(null)
    if (!first) { if (/^(\d)\1+$|^(0123|1234|4321)$/.test(pin)) setWrong('That one is too easy to guess. Choose another.'); else setFirst(pin); return }
    if (pin !== first) { setFirst(null); setWrong('The two were not the same. Choose your PIN again.'); return }
    onSave(pin); setFirst(null)
  }
  return <><p className="text-[15px] font-medium text-center mb-4">{first ? 'Enter it again' : 'Choose four numbers'}</p><PinPad key={first ? 'again' : 'first'} onComplete={take} error={wrong || error} /></>
}
