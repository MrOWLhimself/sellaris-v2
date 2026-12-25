import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { Badge } from '@/components/ui/Badge'
import { can } from '@/lib/permissions'
import { Logo } from '@/components/ui/Logo'
import { getNavItems } from '@/lib/modules'

export function AppShell() {
  const { staff, signOut } = useAuth()
  const { isOnline, pending, failedCount } = useOfflineSync(can(staff, 'sales') ? staff.tenant_id : null)
  const { activeBranchId, setActiveBranchId, availableBranches, canSwitch } = useBranch()
  const navItems = getNavItems(staff)

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="sidebar-dark w-full md:w-[220px] shrink-0 p-3 md:p-4 md:border-r border-[var(--line)] flex flex-col">
        <div className="font-[var(--font-display)] text-[20px] font-semibold px-2 mb-3 md:mb-4 flex items-center justify-between">
          <Logo white className="h-8" />
          <span
            className={`w-2 h-2 rounded-full ${isOnline ? 'bg-[#6EE7A0]' : 'bg-[#FFB4B8]'}`}
            title={isOnline ? 'Online' : 'Offline'}
          />
        </div>

        {canSwitch && (
          <div className="px-2 mb-4">
            <label className="text-[10px] uppercase tracking-wide text-[var(--ink-text-muted)] mb-1 block">
              Branch
            </label>
            <select
              value={activeBranchId || ''}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="w-full h-8 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line-strong)] px-2 text-[12.5px] text-[var(--ink-text)]"
            >
              {availableBranches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}
        <nav className="flex md:flex-col gap-0.5 flex-1 overflow-x-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `shrink-0 whitespace-nowrap px-3 py-2.5 rounded-[var(--radius-sm)] text-[13.5px] flex items-center gap-2.5 transition-colors ${
                  isActive
                    ? 'bg-white/15 text-[var(--ink-text)] font-medium'
                    : 'text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] hover:bg-[var(--surface-2)]'
                }`
              }
            >
              {({ isActive }) =>
                !isActive ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-text-muted)]" />
                    {item.label}
                  </>
                ) : (
                  item.label
                )
              }
            </NavLink>
          ))}
        </nav>
        {staff && (
          <div className="mt-2 md:mt-0 pt-2 md:pt-3 border-t border-[var(--line)] flex md:block items-center justify-between">
            <div className="px-2 md:mb-2">
              <div className="text-[13px] font-medium truncate">{staff.name}</div>
              <div className="text-[11px] text-[var(--ink-text-muted)] capitalize">{staff.roleName || staff.role}</div>
            </div>
            <button
              onClick={signOut}
              className="md:w-full text-left px-2 py-1.5 rounded-[var(--radius-sm)] text-[12.5px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] hover:bg-[var(--surface-2)]"
            >
              Sign out
            </button>
          </div>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {!isOnline && (
          <div className="bg-[var(--warning-bg)] text-[var(--warning)] text-[13px] px-6 py-2.5 flex items-center justify-between">
            <span>You're offline — sales at the till will save locally and sync automatically once you're back online.</span>
            {pending > 0 && <Badge tone="warning">{pending} pending</Badge>}
          </div>
        )}
        {isOnline && pending > 0 && (
          <div className="bg-[var(--info-bg)] text-[var(--info)] text-[13px] px-6 py-2.5">
            Syncing {pending} offline sale{pending > 1 ? 's' : ''}…
          </div>
        )}
        {failedCount > 0 && (
          <div className="bg-[var(--danger-bg)] text-[var(--danger)] text-[13px] px-6 py-2.5">
            {failedCount} offline sale{failedCount > 1 ? 's' : ''} couldn't sync yet. They'll retry automatically; open POS to see why.
          </div>
        )}

        <main className="flex-1 bg-[var(--surface)] p-4 md:p-7 overflow-auto">
          <div className="max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
