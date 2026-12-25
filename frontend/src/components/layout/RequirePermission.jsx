import { Navigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { canAny } from '@/lib/permissions'

export function RequirePermission({ any, children }) {
  const { staff } = useAuth()
  return canAny(staff, any) ? children : <Navigate to="/" replace />
}
