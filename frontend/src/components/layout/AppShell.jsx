import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { fmtDate } from '@/lib/format'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { Badge } from '@/components/ui/Badge'
import { can } from '@/lib/permissions'
import { Bell } from '@/components/layout/Bell'
import { Logo } from '@/components/ui/Logo'
import { getNavItems } from '@/lib/modules'
import { deviceMode } from '@/lib/floor'
import { AlertStack, SoundButton } from '@/components/floor/Alerts'

// Reminds the owner before Sellaris stops selling, and says why once it has.
function PlanNotice({ staff }) {
  const [sub, setSub] = useState(null)
  const { pathname } = useLocation()
  useEffect(() => {
    let live = true
    supabase.rpc('my_subscription', { p_tenant_id: staff.tenant_id }).then(({ data }) => { if (live) setSub(data) })
    return () => { live = false }
  }, [staff.tenant_id, pathname])
  const notice = sub?.notice && <div className="no-print text-[13px] px-6 py-2.5 bg-[var(--info-bg)] text-[var(--info)]">{sub.notice}</div>
  if (sub?.state === 'paused') return <>{notice}<div role="alert" className="no-print text-[13px] px-6 py-2.5 bg-[var(--danger-bg)] text-[var(--danger)]">Sellaris has paused this business, so the till cannot make new sales. Reason: {sub.paused_reason}</div></>
  const soon = sub && ['trial', 'paid'].includes(sub.state) && new Date(sub.ends_at) - Date.now() < 5 * 86400000
  if (!sub || !(soon || ['grace', 'ended'].includes(sub.state)) || (soon && !can(staff, 'settings'))) return notice || null
  const bad = !soon
  return (
    <>{notice}<div className={`no-print text-[13px] px-6 py-2.5 ${bad ? 'bg-[var(--danger-bg)] text-[var(--danger)]' : 'bg-[var(--warning-bg)] text-[var(--warning)]'}`}>
      {soon ? `Your ${sub.state === 'trial' ? 'free trial' : 'plan'} ends on ${fmtDate(sub.ends_at)}. ` : sub.state === 'grace' ? 'Your Sellaris payment is due. The till will stop soon. ' : 'Your Sellaris plan has ended, so the till cannot make new sales. '}
      {can(staff, 'settings') ? <NavLink to="/settings/billing" className="underline">{sub.state === 'trial' ? 'Choose a plan' : 'Renew now'}</NavLink> : 'Tell the owner.'}
    </div></>
  )
}

export function AppShell() {
  const { staff, signOut, lock } = useAuth()
  const { isOnline, pending, failedCount } = useOfflineSync(can(staff, 'sales') || can(staff, 'serve') ? staff.tenant_id : null, staff.id)
  const { activeBranchId, setActiveBranchId, availableBranches, canSwitch } = useBranch()
  const navItems = getNavItems(staff)
  const nav = useRef(null)
  const { pathname } = useLocation()
  // On a phone the menu slides sideways: keep the open page in view.
  useEffect(() => {
    const on = nav.current?.querySelector('[aria-current="page"]')
    if (on) nav.current.scrollLeft = on.offsetLeft - nav.current.offsetLeft - nav.current.clientWidth / 2 + on.clientWidth / 2
  }, [pathname])

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="no-print sidebar-dark w-full md:w-[220px] shrink-0 p-3 md:p-4 md:border-r border-[var(--line)] flex flex-col">
        <div className="font-[var(--font-display)] text-[20px] font-semibold px-2 mb-3 md:mb-4 flex items-center justify-between">
          <Logo white className="h-8 md:h-5" />
          <span className="flex items-center gap-2 md:gap-0 md:-mr-3">
            <span
              className={`w-2 h-2 md:mr-1 shrink-0 rounded-full ${isOnline ? 'bg-[#6EE7A0]' : 'bg-[#FFB4B8]'}`}
              title={isOnline ? 'Online' : 'Offline'}
            />
            <SoundButton />
            {staff && <Bell tenantId={staff.tenant_id} />}
          </span>
        </div>

        {canSwitch && (
          <div className="px-2 mb-4">
            <label className="text-[12px] text-[var(--ink-text-muted)] mb-1 block" htmlFor="store">
              Store
            </label>
            <select id="store"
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
        <nav ref={nav} className="flex md:flex-col gap-0.5 flex-1 overflow-x-auto">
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
            {deviceMode() === 'shared' && <button onClick={lock} className="md:w-full text-left px-2 py-1.5 rounded-[var(--radius-sm)] text-[12.5px] text-[var(--ink-text)] hover:bg-[var(--surface-2)]">Switch person</button>}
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
        <PlanNotice staff={staff} />
        {!isOnline && (
          <div className="bg-[var(--warning-bg)] text-[var(--warning)] text-[13px] px-6 py-2.5 flex items-center justify-between">
            <span>You are offline. Sales are kept on this device and sent when the internet is back.</span>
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
        <AlertStack floating />
      </div>
    </div>
  )
}
