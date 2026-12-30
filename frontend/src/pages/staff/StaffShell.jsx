import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { can, canAny } from '@/lib/permissions'
import { hasTool } from '@/lib/tools'
import { PlanGate } from '@/components/PlanGate'
import { withLocks } from '@/lib/plans'
import { Stage, Tabs } from '@/components/ui/Kit'

const tabs = [
  { to: '/staff', label: 'Logins', end: true, needs: ['staff'] },
  { to: '/staff/roles', label: 'Access rights', needs: ['staff'] },
  { to: '/staff/records', label: 'Employee records', needs: ['payroll'] },
  { to: '/staff/departments', label: 'Departments', needs: ['payroll'] },
  { to: '/staff/time', label: 'Hours', needs: ['staff', 'payroll'] },
  { to: '/staff/timetable', label: 'Timetable', needs: ['staff', 'payroll'], tool: 'rosters' },
  { to: '/staff/tasks', label: 'Tasks', needs: ['staff', 'payroll'] },
  { to: '/staff/queries', label: 'Queries', needs: ['staff', 'payroll'] },
  { to: '/staff/hiring', label: 'Hiring', needs: ['staff', 'payroll'], tool: 'hiring' },
  { to: '/staff/leave', label: 'Leave', needs: ['staff', 'payroll'] },
  { to: '/staff/payroll', label: 'Payroll', needs: ['payroll'] },
  { to: '/staff/loans', label: 'Staff loans', needs: ['payroll'] },
]

export default function StaffShell() {
  const { staff } = useAuth()
  const { pathname } = useLocation()
  const mine = tabs.filter((t) => canAny(staff, t.needs) && (!t.tool || hasTool(staff, t.tool)))
  const here = tabs.find((t) => t.to === pathname)
  if (here && !mine.includes(here)) return <Navigate to={can(staff, 'payroll') ? '/staff/records' : mine[0]?.to || '/'} replace />
  return (
    <div>
      <Stage title="Staff" tabs={<Tabs tabs={withLocks(staff, mine)} />} />
      <PlanGate><Outlet /></PlanGate>
    </div>
  )
}
