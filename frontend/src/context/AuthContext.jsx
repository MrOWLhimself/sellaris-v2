import { note, setVisitor } from '@/lib/track'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { clearAttempts, hasPinProfile, listPinProfiles, removePinProfile, renamePinProfile, updateCachedToken } from '@/lib/pinAuth'
import { LOCK_KEY, rememberLocked, rememberOpen, startsLocked, wallScreen, watchScreen } from '@/lib/lock'
import { logAudit } from '@/lib/audit'
import { deviceMode, FLOOR_DEFAULTS } from '@/lib/floor'
import { forgetKept } from '@/lib/keep'
import { pushOff } from '@/lib/pwa'
import { can } from '@/lib/permissions'
import { chooseBusiness, chosenBusiness } from '@/lib/business'

const AuthContext = createContext(null)

// Last known profile on this device, so a dropped connection doesn't throw
// staff out of the till. Display only: the database still checks every action.
const PROFILE_KEY = 'sellaris-profile'
function readCachedProfile(userId) {
  try {
    const cached = JSON.parse(localStorage.getItem(PROFILE_KEY))
    return cached?.userId === userId ? cached.staff : null
  } catch {
    return null
  }
}

// The sign-in saved on this phone. Reading it directly means the app opens at once, with or without internet.
function savedSession() {
  try {
    const s = JSON.parse(localStorage.getItem(supabase.auth.storageKey))
    return s?.refresh_token && s.user?.id ? s : null
  } catch {
    return null
  }
}

function cacheProfile(userId, staff) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ userId, staff })) } catch { /* Storage full or blocked: only the offline fallback is lost. */ }
}
const ROW = 'id, tenant_id, branch_id, name, role, role_id, active, created_at, roles(name, permissions, back_office_access), tenants(name, type, enabled_modules, settings), branches(name)'
const roleOf = (r) => ({ role: r.role, roleName: r.roles?.name || null, permissions: r.roles?.permissions || {} })
const planOf = (tenantId) => supabase.rpc('my_subscription', { p_tenant_id: tenantId })

// What the app knows about this person in one of their businesses.
function buildProfile(data, all, plan, userId) {
  // What the plan leaves out. If that cannot be read now, keep what this device knew.
  const before = readCachedProfile(userId)
  const locked = (plan.error ? before?.tenant_id === data.tenant_id && before.locked : plan.data?.locked) || {}
  const chosen = data.tenants?.enabled_modules || []
  return {
    ...data,
    ...roleOf(data),
    backOfficeAccess: data.roles?.back_office_access ?? null,
    businessName: data.tenants?.name || null,
    businessType: data.tenants?.type || null,
    branchName: data.branches?.name || null,
    onlineOrders: !!data.tenants?.settings?.online_orders?.on,
    locked, planState: plan.data?.state, trialDays: plan.data?.can_trial ? plan.data.trial_days : 0, extraOn: plan.data?.extra_on || {}, chosenModules: chosen,
    enabledModules: chosen.filter((k) => !(k in locked) && !(k === 'bar_flow' && 'tables' in locked)),
    floor: { ...FLOOR_DEFAULTS, ...data.tenants?.settings?.floor, ...('tables' in locked && { on: false }) },
    businesses: all.map((r) => { const who = roleOf(r); return { id: r.tenant_id, staffId: r.id, name: r.tenants?.name, type: r.tenants?.type, role: who.roleName || r.role, sells: can(who, 'sales') || can(who, 'serve'), money: can(who, 'finance') } }),
  }
}

// Emailed links come back here; main.jsx reads what they carry.
const siteRoot = () => window.location.origin + window.location.pathname

export function AuthProvider({ children }) {
  const [start] = useState(() => { const s = savedSession(); const p = s && readCachedProfile(s.user.id); return p ? { session: s, staff: p } : null })
  const [session, setSession] = useState(start?.session || null)
  const [staff, setStaff] = useState(start?.staff || null) // { id, tenant_id, branch_id, name, role }
  const [loading, setLoading] = useState(!start)
  const [checkedUser, setCheckedUser] = useState(start?.session.user.id || null) // whose staff record we have finished looking up
  const [switchedOff, setSwitchedOff] = useState(false) // the owner turned this login off
  const [locked, setLocked] = useState(() => startsLocked(!!savedSession()))
  const [pin, setPin] = useState({}) // whether the person on screen has a PIN on this device
  const hasPin = staff && pin.id === staff.id ? pin.has : undefined
  const here = useRef(start ? { userId: start.session.user.id, tenantId: start.staff.tenant_id } : null) // the business on this screen; another tab may show another
  const wasOpen = useRef(!!start)
  const lastLoad = useRef(null) // the newest look-up; an older one waits for it instead of answering

  function loadStaff(userId) {
    const mine = {}
    lastLoad.current = mine
    mine.done = findStaff(userId, mine)
    return mine.done
  }
  async function findStaff(userId, mine, triedInvite) {
    if (!userId) {
      here.current = null
      setSwitchedOff(false)
      setStaff(null)
      return
    }
    const open = here.current?.userId === userId ? here.current.tenantId : null
    const guess = open || chosenBusiness(userId)
    const [{ data: rows, error }, early] = await Promise.all([supabase.from('staff').select(ROW).eq('user_id', userId).order('created_at'), guess && planOf(guess)])
    if (mine !== lastLoad.current) return lastLoad.current.done // someone else signed in meanwhile

    if (error) {
      const cached = readCachedProfile(userId)
      if (!open && cached) here.current = { userId, tenantId: cached.tenant_id }
      setStaff((now) => (open && now) || cached)
      return
    }

    const active = rows.filter((r) => r.active !== false)
    // Someone who already had a login when they were invited joins here.
    if (!active.length && !triedInvite) {
      const { data: joined } = await supabase.rpc('accept_my_invitation')
      if (joined) return findStaff(userId, mine, true)
    }
    setSwitchedOff(rows.length > 0 && !active.length)
    if (!active.length) {
      here.current = null
      setStaff(null)
      localStorage.removeItem(PROFILE_KEY)
      return
    }

    const data = active.find((r) => r.tenant_id === open) || active.find((r) => r.tenant_id === chosenBusiness(userId)) || active[0]
    const plan = guess === data.tenant_id ? early : await planOf(data.tenant_id)
    if (mine !== lastLoad.current) return lastLoad.current.done
    const profile = buildProfile(data, active, plan, userId)
    here.current = { userId, tenantId: data.tenant_id }
    // Only the business this device chose is kept for opening without internet.
    const choice = chosenBusiness(userId)
    const gone = open && open !== data.tenant_id
    if (gone || !active.some((r) => r.tenant_id === choice)) chooseBusiness(userId, data.tenant_id)
    if (gone || !choice || choice === data.tenant_id || !active.some((r) => r.tenant_id === choice)) cacheProfile(userId, profile)
    if (gone && wasOpen.current) { window.location.hash = '#/'; window.location.reload(); return new Promise(() => {}) } // no longer works in the one on screen
    wasOpen.current = true
    setStaff(profile)
  }

  // Opens another business of the same login. The app starts afresh, so nothing of the last one stays on screen.
  async function switchBusiness(tenantId, to = '/') {
    const userId = session.user.id
    const [{ data: rows, error }, plan] = await Promise.all([supabase.from('staff').select(ROW).eq('user_id', userId).eq('active', true).order('created_at'), planOf(tenantId)])
    if (error || plan.error) throw error || plan.error
    const data = rows.find((r) => r.tenant_id === tenantId)
    if (!data) throw new Error('You no longer work in that business.')
    chooseBusiness(userId, tenantId)
    cacheProfile(userId, buildProfile(data, rows, plan, userId))
    await renamePinProfile(userId, data.name, data.tenants?.name).catch(() => {})
    window.location.hash = `#${to}`
    window.location.reload()
    return new Promise(() => {}) // the page is going
  }

  useEffect(() => {
    // No internet can look like "not signed in". Only believe that when the saved sign-in is really gone.
    const lost = (session) => !session && !!savedSession()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (lost(session)) { setLoading(false); return }
      setSession(session)
      loadStaff(session?.user?.id).finally(() => { setCheckedUser(session?.user?.id || null); setLoading(false) })
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_OUT' && lost(session)) return
      setSession(session)
      loadStaff(session?.user?.id).finally(() => setCheckedUser(session?.user?.id || null))

      // Refresh tokens rotate on use — the cached one for PIN login
      // must be updated every time, or the next unlock attempt fails.
      if (['TOKEN_REFRESHED', 'SIGNED_IN'].includes(event) && session?.refresh_token) {
        updateCachedToken(session.user.id, session.refresh_token)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  async function signIn(email, password, { newPin } = {}) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    // Note: failed sign-ins can't be attributed to a user (no session
    // exists yet), so only successful sign-ins are logged here — RLS
    // requires actor_user_id = auth.uid(), which is null pre-auth.
    // Logging failed attempts would need a server-side function; not
    // built yet, noted as a real gap rather than faked.
    if (!error) {
      logAudit('signin_success', { email }); note('action', 'signed_in')
      if (newPin) for (const p of await listPinProfiles().catch(() => [])) if (p.userId === data.user.id) { await removePinProfile(p.staffId); await clearAttempts(p.staffId) }
      setStaff(null)
      await loadStaff(data.user.id)
      setCheckedUser(data.user.id)
      unlock()
    }
    return { error }
  }

  async function signUp(email, password) {
    const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: siteRoot() } })
    if (!error) note('action', 'signed_up')
    return { error }
  }

  async function sendPasswordReset(email, redirectTo = siteRoot()) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    if (!error) note('action', 'password_reset')
    return { error }
  }

  function lock() { if (!hasPin) return; rememberLocked(); if (deviceMode() !== 'shared') document.body.classList.add('is-locked'); setLocked(true) }
  function unlock() { rememberOpen(); setLocked(false) }
  const lockNow = useRef(lock)
  lockNow.current = lock

  // No PIN on this device yet: let them in to choose one. A browser that cannot keep a PIN is not locked at all.
  const staffId = staff?.id
  const tenantId = staff?.tenant_id || null
  useEffect(() => { setVisitor({ tenant: tenantId }) }, [tenantId])
  const pinUser = session?.user?.id
  useEffect(() => {
    if (!staffId) { setPin({}); return }
    let live = true
    hasPinProfile(staffId, pinUser).then((has) => { if (!live) return; if (!has && deviceMode() !== 'shared') unlock(); setPin({ id: staffId, has }) }, () => { if (live) { unlock(); setPin({ id: staffId, has: true, cannot: true }) } })
    return () => { live = false }
  }, [staffId, pinUser])
  const pinSaved = () => { rememberOpen(); setPin({ id: staffId, has: true }) }

  useEffect(() => {
    if (!hasPin || pin.cannot) return
    navigator.storage?.persist?.().catch(() => {}) // ask the phone not to clear the sign-in by itself
    const stop = watchScreen(() => { if (deviceMode() !== 'shared' || !wallScreen()) lockNow.current() })
    const other = (e) => { if (e.key === LOCK_KEY && document.visibilityState === 'visible' && e.newValue === '1') setLocked(true) }
    window.addEventListener('storage', other)
    return () => { stop(); window.removeEventListener('storage', other) }
  }, [hasPin, pin.cannot])

  // Ends this sign-in on this device only: their own phone stays signed in.
  async function signOut() {
    await Promise.race([pushOff().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]) // alerts stop with the sign-in
    localStorage.removeItem(PROFILE_KEY); forgetKept()
    const userId = session?.user?.id
    for (const p of await listPinProfiles().catch(() => [])) if (p.userId === userId || !p.userId) await removePinProfile(p.staffId)
    note('action', 'signed_out')
    await supabase.auth.signOut({ scope: 'local' })
    unlock()
  }

  async function refreshStaff() {
    await loadStaff(session?.user?.id)
  }

  // Used by the PIN-unlock screen: swaps the active Supabase session
  // to a different staff member's cached one, then updates the cache
  // with whatever NEW refresh token comes back (rotation).
  async function switchToStaffSession(who, refreshToken) {
    if (staff && (staff.id === who.staffId || session?.user.id === who.userId)) { unlock(); return { error: null } } // same person came back
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken })
    if (error) return { error }
    here.current = null; wasOpen.current = false
    setStaff(null) // nothing of the last person's may show while the next one loads
    localStorage.removeItem(PROFILE_KEY)
    await updateCachedToken(data.session.user.id, data.session.refresh_token)
    await loadStaff(data.session.user.id)
    setCheckedUser(data.session.user.id)
    unlock()
    return { error: null }
  }

  return (
    <AuthContext.Provider
      value={{ session, staff, loading: loading || (!!session && !staff && checkedUser !== session.user.id), switchedOff, sendPasswordReset, signIn, signUp, signOut, refreshStaff, locked, hasPin, pinSaved, lock, unlock, switchToStaffSession, switchBusiness }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
