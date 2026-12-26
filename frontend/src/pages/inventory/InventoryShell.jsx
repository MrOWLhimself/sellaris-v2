import { Outlet } from 'react-router-dom'
import { Tabs } from '@/components/ui/Kit'
import { useAuth } from '@/context/AuthContext'
import { hasTool } from '@/lib/tools'

const tabs = [
  { to: '/inventory', label: 'Items', end: true },
  { to: '/inventory/categories', label: 'Categories and extras' },
  { to: '/inventory/expiry', label: 'Expiry dates', tool: 'expiry' },
  { to: '/inventory/serials', label: 'Serial numbers', tool: 'serials' },
  { to: '/inventory/purchase-orders', label: 'Purchase orders' },
  { to: '/inventory/transfer-orders', label: 'Transfer orders' },
  { to: '/inventory/adjustments', label: 'Adjustments' },
  { to: '/inventory/counts', label: 'Counts' },
  { to: '/inventory/production', label: 'Production' },
  { to: '/inventory/suppliers', label: 'Suppliers' },
  { to: '/inventory/history', label: 'History' },
  { to: '/inventory/valuation', label: 'Valuation' },
]

export default function InventoryShell() {
  const { staff } = useAuth()
  return <div><h1 className="font-display text-[28px] leading-tight font-semibold mb-4">Inventory</h1><Tabs tabs={tabs.filter((t) => !t.tool || hasTool(staff, t.tool))} /><Outlet /></div>
}
