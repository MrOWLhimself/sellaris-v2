import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { rpc } from '@/lib/api'
import { minutesSince } from '@/lib/floor'
import { useFloor } from '@/context/FloorContext'
import { Button } from '@/components/ui/Button'

export function SoundButton() {
  const { on, sound, flipSound } = useFloor()
  if (!on) return null
  return (
    <button type="button" onClick={flipSound} aria-pressed={sound.on} aria-label={sound.on ? 'Sound is on. Turn it off on this device' : 'Sound is off. Turn it on'} className="w-11 h-11 md:w-9 md:h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10">
      {sound.on ? <Volume2 size={19} /> : <VolumeX size={19} />}
    </button>
  )
}

const LOOK = { late: 'bg-[#A8262E]', returned: 'bg-[#A8262E]', ready: 'bg-[#F2B632]', new: 'bg-[var(--brand)]', payment: 'bg-[#2C4C87]' }

// Alerts that stay, and keep sounding, until someone answers.
export function AlertStack({ floating }) {
  const { alerts, sound, answer } = useFloor()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [error, setError] = useState(null)
  const [, turn] = useState(0)
  useEffect(() => { if (!alerts.length) return; const t = setInterval(() => turn((n) => n + 1), 20000); return () => clearInterval(t) }, [alerts.length])
  // The order cards already carry these buttons.
  const listed = pathname === '/closing' ? alerts.filter((a) => a.kind === 'payment') : [] // the page itself lists these
  const shown = alerts.filter((a) => !(a.kind === 'new' && pathname === '/bar-flow') && !listed.includes(a))
  if (!shown.length && !listed.length && !error) return null
  const act = (a, fn) => { setError(null); answer(a, fn).catch((e) => setError(e.message)) }
  const settle = (a, ok) => act(a, () => rpc('floor_confirm', { p_ids: a.ids, p_ok: ok, p_note: null }))
  const button = 'h-12 px-4 rounded-[var(--radius)] text-[15px] font-medium'
  return (
    <section aria-label="Needs an answer" className={floating ? 'no-print fixed z-30 bottom-20 inset-x-3 md:left-auto md:right-5 md:bottom-5 md:w-[400px] grid gap-2' : 'no-print grid gap-2 p-3 pb-0 max-w-[720px] w-full mx-auto'}>
      {error && <p role="alert" className="bg-[var(--surface)] border border-[var(--danger)] text-[var(--danger)] text-[14px] rounded-[var(--radius)] p-3">{error}</p>}
      {shown.length > 0 && sound.on && !sound.ready && <p className="bg-[var(--surface)] border border-[var(--line-strong)] text-[14px] rounded-[var(--radius)] p-3">Tap anywhere to hear alerts.</p>}
      {shown.slice(0, 3).map((a) => (
        <div key={a.key} role="alert" className={`${LOOK[a.kind]} ${a.kind === 'ready' ? 'text-[#2A1D00]' : 'text-white'} rounded-[var(--radius-lg)] p-4 shadow-lg`}>
          <div className="flex justify-between gap-3 text-[18px] font-semibold leading-snug"><span>{a.title}</span><span className="text-[14px] font-normal whitespace-nowrap pt-1">{minutesSince(a.since) < 1 ? 'now' : `${minutesSince(a.since)} min`}</span></div>
          <p className="text-[14px] mt-0.5 mb-3">{a.body}</p>
          <div className="flex flex-wrap gap-2">
            {a.kind === 'payment' ? <>
              <button className={`${button} bg-white text-[#17151F]`} onClick={() => settle(a, true)}>Received</button>
              <button className={`${button} border border-white/60`} onClick={() => { act(a); navigate('/closing') }}>I’m checking</button>
            </> : a.kind === 'ready' ? <>
              <button className={`${button} bg-white text-[#17151F]`} onClick={() => act(a)}>Got it</button>
              <button className={`${button} border border-[#2A1D00]/50`} onClick={() => act(a, () => rpc('floor_move', { p_lines: a.ids, p_to: 'served' }))}>Already collected</button>
            </> : <button className={`${button} bg-white text-[#17151F]`} onClick={() => act(a)}>Got it</button>}
          </div>
        </div>
      ))}
      {listed.length > 0 && <div role="alert" className={`${LOOK.payment} text-white rounded-[var(--radius-lg)] p-3 pl-4 shadow-lg flex items-center justify-between gap-3 text-[15px]`}>{listed.length} payment{listed.length === 1 ? '' : 's'} to confirm<button className={`${button} bg-white text-[#17151F]`} onClick={() => listed.forEach((a) => act(a))}>I’m checking</button></div>}
      {shown.length > 3 && <p className="bg-[var(--surface)] border border-[var(--line-strong)] text-[14px] rounded-[var(--radius)] p-3">{shown.length - 3} more waiting</p>}
    </section>
  )
}

// The cashier or manager says whether money from a table arrived.
export function ConfirmButtons({ payment, onDone, onError, size = 'md' }) {
  const [busy, setBusy] = useState(false)
  async function go(ok) {
    let note = null
    if (!ok) { note = window.prompt(`Tell ${payment.taker || payment.by || 'the waitress'} why, for example "Not in the bank yet".`, ''); if (note === null) return }
    setBusy(true)
    try { await rpc('floor_confirm', { p_ids: [payment.id], p_ok: ok, p_note: note }); onDone(ok) } catch (e) { onError(e.message) } finally { setBusy(false) }
  }
  return <span className="flex gap-1.5"><Button size={size} variant="primary" disabled={busy} onClick={() => go(true)}>Received</Button><Button size={size} disabled={busy} onClick={() => go(false)}>Not received</Button></span>
}
