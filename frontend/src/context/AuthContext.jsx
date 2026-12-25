import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { updateCachedToken } from '@/lib/pinAuth'
import { logAudit } from '@/lib/audit'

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

// Emailed links come back here; main.jsx reads what they carry.
const siteRoot = () => window.location.origin + window.location.pathname

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [staff, setStaff] = useState(null) // { id, tenant_id, branch_id, name, role }
  const [loading, setLoading] = useState(true)
  const [checkedUser, setCheckedUser] = useState(null) // whose staff record we have finished looking up
  const [switchedOff, setSwitchedOff] = useState(false) // the owner turned this login off
  const staffIdRef = useRef(null)

  async function loadStaff(userId, triedInvite) {
    if (!userId) {
      setSwitchedOff(false)
      setStaff(null)
      staffIdRef.current = null
      return
    }
    const { data, error } = await supabase
      .from('staff')
      .select('id, tenant_id, branch_id, name, role, role_id, active, roles(name, permissions, back_office_access), tenants(name, enabled_modules, settings), branches(name)')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      const cached = readCachedProfile(userId)
      staffIdRef.current = cached?.id || null
      setStaff(cached)
      return
    }

    // Someone who already had a login when they were invited joins here.
    if (!data && !triedInvite) {
      const { data: joined } = await supabase.rpc('accept_my_invitation')
      if (joined) return loadStaff(userId, true)
    }
    setSwitchedOff(data?.active === false)
    if (!data || data.active === false) {
      setStaff(null)
      staffIdRef.current = null
      localStorage.removeItem(PROFILE_KEY)
      return
    }

    staffIdRef.current = data.id
    const profile = {
      ...data,
      roleName: data.roles?.name || null,
      permissions: data.roles?.permissions || {},
      backOfficeAccess: data.roles?.back_office_access ?? null,
      businessName: data.tenants?.name || null,
      branchName: data.branches?.name || null,
      onlineOrders: !!data.tenants?.settings?.online_orders?.on,
      enabledModules: data.tenants?.enabled_modules || [],
    }
    setStaff(profile)
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ userId, staff: profile }))
    } catch {
      // Storage full or blocked: only the offline fallback is lost.
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      loadStaff(session?.user?.id).finally(() => { setCheckedUser(session?.user?.id || null); setLoading(false) })
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      loadStaff(session?.user?.id).finally(() => setCheckedUser(session?.user?.id || null))

      // Refresh tokens rotate on use — the cached one for PIN login
      // must be updated every time, or the next unlock attempt fails.
      if (event === 'TOKEN_REFRESHED' && session?.refresh_token && staffIdRef.current) {
        updateCachedToken(staffIdRef.current, session.refresh_token)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  async function signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    // Note: failed sign-ins can't be attributed to a user (no session
    // exists yet), so only successful sign-ins are logged here — RLS
    // requires actor_user_id = auth.uid(), which is null pre-auth.
    // Logging failed attempts would need a server-side function; not
    // built yet, noted as a real gap rather than faked.
    if (!error) logAudit('signin_success', { email })
    return { error }
  }

  async function signUp(email, password) {
    const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: siteRoot() } })
    return { error }
  }

  async function sendPasswordReset(email, redirectTo = siteRoot()) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    return { error }
  }

  async function signOut() {
    localStorage.removeItem(PROFILE_KEY)
    await supabase.auth.signOut()
  }

  async function refreshStaff() {
    await loadStaff(session?.user?.id)
  }

  // Used by the PIN-unlock screen: swaps the active Supabase session
  // to a different staff member's cached one, then updates the cache
  // with whatever NEW refresh token comes back (rotation).
  async function switchToStaffSession(staffId, refreshToken) {
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken })
    if (error) return { error }
    if (data.session?.refresh_token) {
      await updateCachedToken(staffId, data.session.refresh_token)
    }
    return { error: null }
  }

  return (
    <AuthContext.Provider
      value={{ session, staff, loading: loading || (!!session && !staff && checkedUser !== session.user.id), switchedOff, sendPasswordReset, signIn, signUp, signOut, refreshStaff, switchToStaffSession }}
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
