import { Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { Tabs } from '@/components/ui/Kit'

const tabs = [
  { to: '/finance', label: 'Payments', end: true },
  { to: '/finance/reports', label: 'Reports' },
  { to: '/finance/expenses', label: 'Expenses' },
  { to: '/finance/budget', label: 'Budget' },
  { to: '/finance/bills', label: 'Supplier bills' },
  { to: '/finance/debts', label: 'Who owes what' },
  { to: '/finance/equipment', label: 'Equipment' },
  { to: '/finance/accounts', label: 'Accounts' },
  { to: '/finance/entries', label: 'Other money moves' },
  { to: '/finance/bank', label: 'Bank check' },
]

export default function FinanceShell() {
  const { staff } = useAuth()
  const isFinance = can(staff, 'finance')
  return (
    <div>
      <h1 className="no-print font-display text-[28px] leading-tight font-semibold mb-4">{isFinance ? 'Finance' : 'Payments'}</h1>
      {isFinance && <Tabs tabs={tabs} />}
      <Outlet />
    </div>
  )
}
