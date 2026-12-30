import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { can, canAny } from '@/lib/permissions'
import { hasTool, TOOLS } from '@/lib/tools'
import { needsHotelPass } from '@/lib/hotel'
import { Button } from '@/components/ui/Button'

// A page opens for people with the right, and only while its tool is switched on.
export function RequirePermission({ any, tool, children }) {
  const { staff } = useAuth()
  const navigate = useNavigate()
  if (!canAny(staff, any)) return <Navigate to="/" replace />
  if (!tool || hasTool(staff, tool)) return children
  if (tool === 'hotelpass' && needsHotelPass(staff) && can(staff, 'settings')) return <Navigate to="/hotel-setup" replace />
  const name = tool === 'hotelpass' ? 'The hotel add-on' : TOOLS.find(([k]) => k === tool)?.[1] || 'This page'
  return (
    <div className="panel m-4 md:mt-8 p-6 max-w-[520px]"><h1 className="font-display text-[22px] font-semibold mb-1.5">{name} is switched off</h1>
      <p className="text-[15px] text-[var(--ink-text-muted)] mb-5">{can(staff, 'settings') ? 'Switch it on in Settings to use this page.' : 'Ask the owner if you need it.'}</p>
      <Button variant="primary" onClick={() => navigate(can(staff, 'settings') ? (tool === 'hotelpass' ? '/settings/add-ons' : '/settings/tools') : '/')}>{can(staff, 'settings') ? 'Open Settings' : 'Go to the first page'}</Button></div>
  )
}
