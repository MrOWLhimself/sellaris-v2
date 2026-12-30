import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { deviceMode } from '@/lib/floor'
import { LockScreen } from '@/components/LockScreen'

const Wait = () => <div className="min-h-screen flex items-center justify-center text-[14px] text-[var(--ink-text-muted)]">Loading…</div>

export function ProtectedRoute({ children }) {
  const { session, staff, loading, locked, hasPin } = useAuth()
  const { pathname } = useLocation()
  if (loading) return <Wait />
  if (!session || !staff || (locked && deviceMode() === 'shared')) return <Navigate to="/login" replace />
  if (hasPin === undefined) return <Wait />
  // Everyone needs a PIN. A new owner first finishes telling us about the business.
  if (!hasPin && !['/welcome', '/hotel-setup'].includes(pathname)) return <Navigate to="/login" replace />
  return <>{children}{locked && hasPin && <LockScreen />}</>
}
