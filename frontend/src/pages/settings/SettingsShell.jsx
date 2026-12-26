import { Outlet } from 'react-router-dom'
import { Tabs } from '@/components/ui/Kit'

const tabs = [
  { to: '/settings', label: 'Till', end: true }, { to: '/settings/tools', label: 'Business tools' }, { to: '/settings/payment-types', label: 'Payment types' }, { to: '/settings/loyalty', label: 'Loyalty points' }, { to: '/settings/taxes', label: 'VAT' },
  { to: '/settings/receipt', label: 'Receipt' }, { to: '/settings/stores', label: 'Stores' }, { to: '/settings/tables', label: 'Tables' }, { to: '/settings/service', label: 'Table service' }, { to: '/settings/online', label: 'Online orders' }, { to: '/settings/shop', label: 'Online shop' }, { to: '/settings/approvals', label: 'Approvals' }, { to: '/settings/alerts', label: 'Alerts' }, { to: '/settings/software', label: 'Other software' }, { to: '/settings/billing', label: 'Billing' },
]
export default function SettingsShell() {
  return <div><h1 className="font-display text-[28px] leading-tight font-semibold mb-4">Settings</h1><Tabs tabs={tabs} /><Outlet /></div>
}
