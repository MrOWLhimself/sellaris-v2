import { Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { hasTool } from '@/lib/tools'
import { Tabs } from '@/components/ui/Kit'

export default function CustomersShell() {
  const { staff } = useAuth()
  const tabs = [{ to: '/customers', label: 'People', end: true }, ...(hasTool(staff, 'gift_cards') ? [{ to: '/customers/gift-cards', label: 'Gift cards' }] : []), { to: '/customers/offers', label: 'Offers and birthdays' }, ...(can(staff, 'settings') ? [{ to: '/customers/messages', label: 'Messages' }] : [])]
  return <div><h1 className="font-display text-[28px] leading-tight font-semibold mb-4">Customers</h1><Tabs tabs={tabs} /><Outlet /></div>
}
