import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { rpc } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { isFloorOnly } from '@/lib/floor'
import { sayError } from '@/lib/errors'
import { keep, kept, unkeep } from '@/lib/keep'
import { onSoundChange, play, setSoundOn, soundOn, soundReady, wakeSound } from '@/lib/sound'

// Keeps every open screen up to date and repeats the sound until someone answers.
// The server says "something changed"; screens then ask for what they are allowed to see.
// If that line drops, screens ask every few seconds instead.
const FloorContext = createContext({ alerts: [], tick: 0, watch: () => () => {}, setStation: () => {}, answer: async () => {} })
const RANK = ['late', 'returned', 'ready', 'new', 'payment']
const REPEAT = 4000
const REFUSED = ['P0001', '42501', 'PGRST301', 'PGRST303']
const own = (staff) => (isFloorOnly(staff) ? (staff.permissions.bar && staff.permissions.kitchen ? 'all' : staff.permissions.bar ? 'bar' : staff.permissions.kitchen ? 'kitchen' : null) : null)

export function FloorProvider({ children }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const on = !!staff?.floor?.on
  const tenantId = staff?.tenant_id
  const [alerts, setAlerts] = useState([])
  const [tick, setTick] = useState(0)
  const [joined, setJoined] = useState(false)
  const [watchers, setWatchers] = useState(0)
  const [picked, setStation] = useState(null)
  const [sound, setSound] = useState({ on: soundOn(), ready: soundReady() })
  const station = picked || own(staff)
  const answered = useRef(new Set()) // tapped here, until the server agrees

  const watch = useCallback(() => { setWatchers((n) => n + 1); return () => setWatchers((n) => n - 1) }, [])
  const bump = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (!on || !activeBranchId) return
    let wait = null
    const channel = supabase.channel(`floor-${activeBranchId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'floor_events', filter: `branch_id=eq.${activeBranchId}` }, () => { clearTimeout(wait); wait = setTimeout(bump, 120) })
      .subscribe((status) => { setJoined(status === 'SUBSCRIBED'); if (status === 'SUBSCRIBED') bump() })
    return () => { clearTimeout(wait); setJoined(false); supabase.removeChannel(channel) }
  }, [on, activeBranchId, bump])

  useEffect(() => {
    if (!on && !watchers) return
    const t = setInterval(bump, joined ? 15000 : 4000)
    const wake = () => { if (document.visibilityState === 'visible') bump() }
    document.addEventListener('visibilitychange', wake); window.addEventListener('online', bump)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', bump) }
  }, [on, watchers, joined, bump])

  useEffect(() => {
    if (!on || !activeBranchId) { setAlerts([]); return }
    let live = true
    rpc('floor_alerts', { p_tenant_id: tenantId, p_branch_id: activeBranchId, p_station: station }).then((rows) => {
      if (!live) return
      setAlerts(rows.filter((r) => !answered.current.has(r.key)))
    }).catch(() => {}) // offline: keep ringing for what we already know
    return () => { live = false }
  }, [on, tenantId, activeBranchId, station, tick])

  // Sound: at once, then every few seconds while anything is unanswered.
  const ringing = [...alerts].sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind))[0]?.kind || null
  const keys = alerts.map((a) => a.key).join('|')
  useEffect(() => {
    if (!ringing || !sound.on) return
    const ring = () => { play(ringing); if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([300, 120, 300]) }
    ring()
    const t = setInterval(ring, REPEAT)
    return () => { clearInterval(t); if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(0) }
  }, [ringing, keys, sound.on, sound.ready])
  useEffect(() => {
    const stop = onSoundChange(() => setSound({ on: soundOn(), ready: soundReady() }))
    const tap = () => wakeSound()
    window.addEventListener('pointerdown', tap)
    return () => { stop(); window.removeEventListener('pointerdown', tap) }
  }, [])
  const flipSound = () => { setSoundOn(!sound.on); wakeSound(); setSound({ on: !sound.on, ready: soundReady() }) }

  useEffect(() => {
    const plain = document.title.replace(/^\(\d+\) /, '')
    document.title = alerts.length ? `(${alerts.length}) ${plain}` : plain
  }, [alerts.length])

  // Runs an answer, silences it here at once, and brings it back if it did not save.
  async function answer(alert, fn) {
    answered.current.add(alert.key)
    setAlerts((all) => all.filter((a) => a.key !== alert.key))
    try {
      await (fn ? fn() : alert.kind === 'new' ? rpc('floor_move', { p_lines: alert.ids, p_to: 'preparing' }) : rpc('floor_ack', { p_kind: alert.kind, p_ids: alert.ids })) } finally { answered.current.delete(alert.key); bump() } // the next dish for the same table must ring again
  }

  return <FloorContext.Provider value={{ on, alerts, tick, bump, joined, watch, station, setStation, sound, flipSound, answer }}>{children}</FloorContext.Provider>
}
export const useFloor = () => useContext(FloorContext)

// Loads something and keeps it fresh for as long as the page is open.
// With a name, it first shows what this screen showed last time, so it opens at once and works without internet.
export function useLive(fn, deps, name) {
  const { tick, watch, bump } = useFloor()
  const first = () => { const data = name ? kept(name) : null; return { data, error: null, loading: !data } }
  const [state, setState] = useState(first)
  const latest = useRef(0)
  const shown = useRef(name)
  useEffect(() => { if (shown.current !== name) { shown.current = name; setState(first()) } }) // another table, another screen
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const id = ++latest.current
    try { const data = await fn(); if (id === latest.current) { if (name && data) keep(name, data); setState({ data, error: null, loading: false }) } } catch (e) {
      if (id !== latest.current) return
      // The server said no to this person, so what the screen remembered must go too. Without internet it stays.
      const refused = name && REFUSED.includes(e.code)
      if (refused) unkeep(name)
      setState((s) => ({ data: refused ? null : s.data, error: sayError(e), loading: false }))
    }
  }, deps)
  useEffect(() => watch(), [watch])
  useEffect(() => { run(); return () => { latest.current++ } }, [run, tick])
  return { ...state, reload: run, bump }
}
