import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { useFloor, useLive } from '@/context/FloorContext'
import { useWakeLock } from '@/hooks/useWakeLock'
import { rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { isFloorOnly, linesText, minutesSince } from '@/lib/floor'
import { play, soundReady, wakeSound } from '@/lib/sound'
import { AllergyNote } from '@/components/OrderNotes'
import { clock12, whenText } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { ErrorText, Loading, Stage } from '@/components/ui/Kit'

const NAMES = { all: 'Everything', bar: 'Bar', kitchen: 'Kitchen' }
const KEY = 'sellaris-station'

// Orders for the bar or the kitchen, oldest first. Never shows money.
export default function Station() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { on, setStation: listen, sound, bump } = useFloor()
  const choices = can(staff, 'sales') || (can(staff, 'bar') && can(staff, 'kitchen')) ? ['all', 'bar', 'kitchen'] : [can(staff, 'bar') ? 'bar' : 'kitchen']
  const [picked, setPicked] = useState(() => localStorage.getItem(KEY))
  const station = choices.includes(picked) ? picked : choices[0]
  const wall = isFloorOnly(staff)
  const [started, setStarted] = useState(!wall || soundReady())
  const [problem, setProblem] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [undo, setUndo] = useState(null)
  useWakeLock(started)
  useEffect(() => { listen(station); return () => listen(null) }, [station, listen])
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t) }, [])
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 8000); return () => clearTimeout(t) }, [undo])
  const { data, error, loading, reload } = useLive(() => (activeBranchId ? rpc('floor_station', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_station: station }) : null), [staff.tenant_id, activeBranchId, station], `station-${staff.id}-${activeBranchId}-${station}`)
  const [moved, setMoved] = useState({}) // shown at once, before the server answers

  async function move(ticket, lines, to) {
    const ids = lines.map((l) => l.id)
    setProblem(null); setMoved((m) => ({ ...m, ...Object.fromEntries(ids.map((id) => [id, to])) }))
    try { await rpc('floor_move', { p_lines: ids, p_to: to }); if (to === 'ready') setUndo({ label: ticket.label, ticket, lines }); else setUndo(null); await reload(); bump() } catch (e) { setProblem(e.message) }
    setMoved((m) => Object.fromEntries(Object.entries(m).filter(([id]) => !ids.includes(id))))
  }
  function start(full) {
    wakeSound(); setStarted(true); setTimeout(() => play('ready'), 150)
    if (full) document.documentElement.requestFullscreen?.().catch(() => {})
  }

  if (!activeBranchId) return <ErrorText>No store is assigned to you yet. Ask the owner.</ErrorText>
  if (!started) return (
    <div className="min-h-[70dvh] flex flex-col items-center justify-center text-center gap-5">
      <h1 className="font-display text-[26px] font-semibold">{NAMES[station]} screen</h1>
      <p className="text-[15px] text-[var(--ink-text-muted)] max-w-[360px]">Start it to hear new orders and keep the screen awake.</p>
      <Button variant="primary" className="h-16 px-10 text-[18px]" onClick={() => start(true)}>Start</Button>
      <button className="text-[14px] text-[var(--brand)] h-11" onClick={() => start(false)}>Start without filling the screen</button>
    </div>
  )
  if (loading) return <Loading />
  // Drinks and food for one table are separate jobs, so on "Everything" each gets its own card.
  const tickets = (data?.tickets || []).flatMap((t) => ['kitchen', 'bar'].map((place) => ({ ...t, place, key: t.order_id + t.sent_at + place, lines: t.lines.filter((l) => (l.station === 'kitchen' ? 'kitchen' : 'bar') === place).map((l) => ({ ...l, status: moved[l.id] || l.status })) })).filter((t) => t.lines.length))
  const making = tickets.map((t) => ({ ...t, todo: t.lines.filter((l) => ['sent_to_bar', 'preparing'].includes(l.status)) })).filter((t) => t.todo.length)
  const waiting = tickets.map((t) => ({ ...t, todo: t.lines.filter((l) => l.status === 'ready') })).filter((t) => t.todo.length)
  const redAfter = (t) => Number(data.red[t.place]) || 15
  const fresh = making.filter((t) => t.todo.some((l) => l.status === 'sent_to_bar')).length

  const todo = making.length === 0 ? 'Nothing to make' : `${making.length} to make${fresh ? `, ${fresh} new` : ''}`
  const controls = <>
        {choices.length > 1 && (
          <div className="flex gap-1 p-1 rounded-[var(--radius)] bg-[var(--surface-2)]">{choices.map((k) => (
            <button key={k} aria-pressed={station === k} onClick={() => { setPicked(k); localStorage.setItem(KEY, k) }} className={`px-3.5 h-10 rounded-[var(--radius-sm)] text-[14px] ${station === k ? 'bg-[var(--fill)] text-[var(--on-fill)] font-semibold' : 'text-[var(--ink-text-muted)]'}`}>{NAMES[k]}</button>
          ))}</div>
        )}
        {document.fullscreenEnabled && <Button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>Full screen</Button>}
  </>

  return (
    <div>
      {wall ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4">
          <h1 className="font-display text-[24px] font-semibold">{NAMES[station]}</h1>
          <p className="text-[15px] text-[var(--ink-text-muted)] mr-auto">{todo}</p>{controls}
        </div>
      ) : <Stage title={choices.length > 1 ? 'Orders to make' : NAMES[station]} note={todo} action={controls} />}
      {!on && can(staff, 'settings') && <p className="text-[14px] mb-4 p-3.5 rounded-[var(--radius)] bg-[var(--info-bg)] text-[var(--info)]">New orders show here without a sound. To hear them, switch on table service in Settings.</p>}
      {on && !sound.on && <p className="text-[14px] mb-4 p-3.5 rounded-[var(--radius)] bg-[var(--warning-bg)] text-[#7A5806]">Sound is off on this device, so new orders will be silent.</p>}
      <ErrorText>{problem || (error && 'Trying to reconnect. New orders may be missing.')}</ErrorText>

      <div className="grid gap-3 md:gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] items-start">
        {making.map((t) => {
          const mins = minutesSince(t.sent_at, now); const red = redAfter(t); const waitingToStart = t.todo.filter((l) => l.status === 'sent_to_bar'); const isNew = waitingToStart.length > 0
          const cook = t.place === 'kitchen' && isNew // food is started, then ready. Drinks are only ever ready.
          const band = mins >= red ? 'bg-[#B3252D] text-white' : mins >= red / 2 ? 'bg-[#F2B632] text-[#2A1D00]' : 'bg-[var(--surface-3)] text-[var(--ink-text)]'
          return (
            <article key={t.key} aria-label={`${NAMES[t.place]} order for ${t.label}`} className={`rounded-[var(--radius-lg)] overflow-hidden bg-[var(--surface)] border-2 ${isNew ? 'border-[var(--brand)]' : 'border-[var(--line-strong)]'}`}>
              <header className={`${band} px-4 py-3 flex justify-between items-start gap-3`}>
                <div className="min-w-0"><h2 className="font-display text-[24px] leading-tight font-semibold break-words">{t.label}</h2><p className="text-[14px]">{[station === 'all' && NAMES[t.place], t.server, t.order_type === 'takeaway' && 'Takeaway', t.order_type === 'delivery' && 'Delivery'].filter(Boolean).join(', ')}</p></div>
                <p className="text-right whitespace-nowrap"><span className="text-[24px] leading-tight font-semibold tabular-nums">{mins}</span> <span className="text-[14px]">min</span></p>
              </header>
              {t.allergy && <AllergyNote big text={t.allergy} className="rounded-none!" />}
              {t.wanted_at && <p className="px-4 pt-3 text-[16px] font-semibold">Ready by {clock12(t.wanted_at)}</p>}
              <ul className="px-4 py-2 divide-y divide-[var(--line)]">{t.todo.map((l) => (
                <li key={l.id} className="py-2.5 flex justify-between items-start gap-3">
                  <div className="text-[20px] leading-snug font-medium">{Number(l.qty)} × {l.name}
                    {l.modifiers?.length > 0 && <span className="block text-[16px] font-normal">{l.modifiers.map((m) => m.name).join(', ')}</span>}
                    {l.note && <span className="block text-[16px] text-[#B3252D]">{l.note}</span>}
                  </div>
                  {t.todo.length > 1 && !cook && <button className="shrink-0 h-11 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px]" onClick={() => move(t, [l], 'ready')} aria-label={`${l.name} for ${t.label} is ready`}>Ready</button>}
                </li>
              ))}</ul>
              <div className="flex gap-2 p-3 pt-1">
                {cook ? <Button variant="primary" className="flex-1 h-14 text-[17px]" onClick={() => move(t, waitingToStart, 'preparing')}>Start preparing</Button> : <>
                  {isNew && on && sound.on && <Button className="h-14 text-[15px]" onClick={() => move(t, waitingToStart, 'preparing')}>Stop sound</Button>}
                  <Button variant="primary" className="flex-1 h-14 text-[17px]" onClick={() => move(t, t.todo, 'ready')}>{t.todo.length > 1 ? 'All ready' : 'Ready'}</Button>
                </>}
              </div>
            </article>
          )
        })}
      </div>
      {undo && <div role="status" className="fixed z-20 lift-5 left-1/2 -translate-x-1/2 bg-[#17151F] text-white rounded-[var(--radius)] pl-5 pr-2 py-2 flex items-center gap-4 text-[15px]">{undo.label} marked ready<button className="h-11 px-4 rounded-[var(--radius-sm)] bg-white/15 font-medium" onClick={() => move(undo.ticket, undo.lines, 'preparing')}>Undo</button></div>}

      {waiting.length > 0 && (
        <section className="mt-8"><h2 className="font-display text-[19px] font-semibold mb-3">Ready, waiting to be collected</h2>
          <ul className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))]">{waiting.map((t) => (
            <li key={t.key} className="flex justify-between items-center gap-3 p-3.5 rounded-[var(--radius)] bg-[var(--success-bg)]"><div><div className="text-[17px] font-medium">{t.label}</div><div className="text-[14px]">{linesText(t.todo)}</div></div><Button className="shrink-0 h-11 bg-[var(--surface)]" onClick={() => move(t, t.todo, 'served')}>Collected</Button></li>
          ))}</ul></section>
      )}
      {data?.later?.length > 0 && (
        <section className="mt-8"><h2 className="font-display text-[19px] font-semibold mb-1">Orders for later</h2><p className="text-[14px] text-[var(--ink-text-muted)] mb-3">Each one moves up and rings when it is time to start.</p>
          <ul className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))]">{data.later.map((t) => (
            <li key={t.order_id} className="p-3.5 rounded-[var(--radius)] bg-[var(--surface-2)]"><div className="flex justify-between gap-3 text-[17px] font-medium"><span>{t.label}</span></div><div className="text-[14.5px] font-semibold">For {whenText(t.wanted_at)}, start at {clock12(t.start_at)}</div><div className="text-[14px] mt-1">{linesText(t.lines)}</div>{t.allergy && <AllergyNote text={t.allergy} className="mt-2" />}</li>
          ))}</ul></section>
      )}
      {station !== 'kitchen' && data?.low?.length > 0 && (
        <section className="mt-8"><h2 className="font-display text-[19px] font-semibold mb-3">Running low at the bar</h2>
          <ul className="flex flex-wrap gap-2">{data.low.map((i) => <li key={i.name} className="px-3.5 py-2.5 rounded-[var(--radius)] bg-[var(--surface-2)] text-[15px]">{i.name} <span className={Number(i.left) <= 0 ? 'text-[var(--danger)] font-medium' : 'text-[var(--ink-text-muted)]'}>{Number(i.left) <= 0 ? 'finished' : `${Number(i.left)} left`}</span></li>)}</ul></section>
      )}
    </div>
  )
}
