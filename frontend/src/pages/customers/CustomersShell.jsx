import { Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { hasTool } from '@/lib/tools'
import { PlanGate } from '@/components/PlanGate'
import { withLocks } from '@/lib/plans'
import { Stage, Tabs } from '@/components/ui/Kit'

export default function CustomersShell() {
  const { staff } = useAuth()
  const tabs = [{ to: '/customers', label: 'People', end: true }, ...(hasTool(staff, 'appointments') ? [{ to: '/customers/packages', label: 'Packages' }] : []), ...(hasTool(staff, 'wholesale') ? [{ to: '/customers/prices', label: 'Price lists' }] : []), ...(hasTool(staff, 'gift_cards') ? [{ to: '/customers/gift-cards', label: 'Gift cards' }] : []), { to: '/customers/offers', label: 'Offers and birthdays' }, ...(can(staff, 'settings') ? [{ to: '/customers/messages', label: 'Messages' }] : [])]
  return <div><Stage title="Customers" tabs={<Tabs tabs={withLocks(staff, tabs)} />} /><PlanGate><Outlet /></PlanGate></div>
}
