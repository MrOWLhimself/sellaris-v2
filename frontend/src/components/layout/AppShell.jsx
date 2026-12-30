import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ChevronDown, LogOut, Menu, Users, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { fmtDate } from '@/lib/format'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { Badge } from '@/components/ui/Badge'
import { can, isOwner } from '@/lib/permissions'
import { stores } from '@/lib/plans'
import { Bell } from '@/components/layout/Bell'
import { Logo } from '@/components/ui/Logo'
import { splitNav } from '@/lib/modules'
import { deviceMode } from '@/lib/floor'
import { AlertStack, SoundButton } from '@/components/floor/Alerts'
import { PageGuard } from '@/components/ErrorBoundary'
import { PlanGate } from '@/components/PlanGate'
import { BusinessMenu, Invites } from '@/components/layout/BusinessMenu'
import { PhoneBanner } from '@/components/ThisPhone'
import { tap } from '@/lib/pwa'
import { PullMark, usePull } from '@/hooks/usePull'

// Tells the owner before a plan runs out, and when the business has outgrown its plan.
function PlanNotice({ staff }) {
  const [sub, setSub] = useState(null)
  const { pathname } = useLocation()
  useEffect(() => {
    let live = true
    supabase.rpc('my_subscription', { p_tenant_id: staff.tenant_id }).then(({ data }) => { if (live) setSub(data) })
    return () => { live = false }
  }, [staff.tenant_id, pathname])
  const notice = sub?.notice && <div className="no-print text-[14px] px-4 md:px-8 py-2.5 bg-[var(--info-bg)] text-[var(--info)]">{sub.notice}</div>
  if (sub?.state === 'paused') return <>{notice}<div role="alert" className="no-print text-[14px] px-4 md:px-8 py-2.5 bg-[var(--danger-bg)] text-[var(--danger)]">Sellaris has paused this business, so the POS cannot make new sales. Reason: {sub.paused_reason}</div></>
  const soon = sub && ['trial', 'paid'].includes(sub.state) && new Date(sub.ends_at) - Date.now() < 5 * 86400000
  const over = sub?.state === 'free' && (sub.stores > sub.branch_limit || (sub.staff_limit != null && sub.staff > sub.staff_limit))
  if (sub?.can_trial && sub.state === 'free' && !over && pathname === '/' && isOwner(staff)) return <>{notice}<div className="no-print text-[14px] px-4 md:px-8 py-2.5 bg-[var(--info-bg)] text-[var(--info)]">You are on the Free plan. You can open every part of Sellaris free for {sub.trial_days} days. <NavLink to="/settings/billing" className="underline font-semibold">See how</NavLink></div></>
  if (!sub || !(soon || over || ['grace', 'ended'].includes(sub.state)) || (soon && !can(staff, 'settings'))) return notice || null
  const bad = !soon && !over
  return (
    <>{notice}<div className={`no-print text-[14px] px-4 md:px-8 py-2.5 ${bad ? 'bg-[var(--danger-bg)] text-[var(--danger)]' : 'bg-[var(--warning-bg)] text-[var(--warning)]'}`}>
      {soon ? `Your ${sub.state === 'trial' ? 'free trial' : 'plan'} ends on ${fmtDate(sub.ends_at)}. ${sub.state === 'trial' && sub.paid_until ? 'After that you go back to the plan you paid for. ' : 'After that you are on the Free plan. '}` : over ? `The Free plan covers ${stores(sub.branch_limit)}, the owner and ${sub.staff_limit} staff. Your other stores and staff cannot make new sales. ` : sub.state === 'grace' ? `Your plan ended on ${fmtDate(sub.ends_at)}. In a few days you move to the Free plan. ` : 'Your Sellaris plan has ended, so the POS cannot make new sales. '}
      {can(staff, 'settings') ? <NavLink to="/settings/billing" className="underline">{sub.state === 'trial' || over ? 'Choose a plan' : 'Renew now'}</NavLink> : 'Tell the owner.'}
    </div></>
  )
}

const ITEM = 'px-3.5 h-11 shrink-0 rounded-[var(--radius)] text-[14.5px] flex items-center gap-3 transition-colors'

export function AppShell() {
  const { staff, signOut, lock } = useAuth()
  const { isOnline, pending, failedCount } = useOfflineSync(staff)
  const { activeBranchId, setActiveBranchId, availableBranches, canSwitch } = useBranch()
  const { main, more } = splitNav(staff)
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  useEffect(() => setMenu(false), [pathname])
  const inMore = more.some((i) => pathname.startsWith(i.to))
  const [wide, setWide] = useState(false)
  // Pulling down opens the page again with fresh numbers. Not where an order is being written.
  const pull = usePull(!menu && !/^\/(pos|serve\/new|serve\/add)/.test(pathname))
  const shared = deviceMode() === 'shared'
  const quick = main.slice(0, 4)
  const inMenu = !quick.some((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)))

  const store = canSwitch && (
    <label className="block mb-4">
      <span className="text-[13.5px] text-[var(--ink-text-muted)] mb-1.5 block px-1">Store</span>
      <select value={activeBranchId || ''} onChange={(e) => setActiveBranchId(e.target.value)} className="w-full h-10 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--line)] px-2.5 text-[14.5px] text-[var(--ink-text)]">
        {availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
    </label>
  )
  const link = ({ to, end, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => `${ITEM} ${isActive ? 'bg-white text-[var(--navy)] font-semibold' : 'font-medium text-[var(--ink-text-muted)] hover:text-white hover:bg-white/8'}`}><Icon size={19} strokeWidth={1.9} />{label}</NavLink>
  )
  const tile = ({ to, end, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={end} aria-label={label} onClick={() => { tap(); setMenu(false) }} className="group flex flex-col items-center gap-1.5 py-1 text-[12.5px] leading-tight text-center text-white/80 aria-[current=page]:text-white active:scale-95 transition-transform">
      <span className="w-12 h-12 rounded-[15px] grid place-items-center bg-white/8 group-aria-[current=page]:bg-[var(--brand-bright)] group-aria-[current=page]:text-[#03140D]"><Icon size={21} strokeWidth={1.8} /></span><span className="max-w-full break-words">{label}</span></NavLink>
  )
  const spot = (on) => `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 text-[12px] active:scale-95 transition-transform ${on ? 'text-[var(--brand)] font-semibold' : 'font-medium text-[var(--ink-text-muted)]'}`
  const pill = (on) => `h-[26px] w-[46px] rounded-full grid place-items-center transition-colors ${on ? 'bg-[#D3F5E7]' : ''}`
  const showMore = wide || inMore
  const links = <>{main.map(link)}{more.length > 0 && !inMore && <button type="button" aria-expanded={showMore} onClick={() => setWide(!showMore)} className={`${ITEM} max-md:hidden font-medium text-[var(--ink-text-muted)] hover:text-white hover:bg-white/8`}><ChevronDown size={19} strokeWidth={1.9} className={`transition-transform ${showMore ? 'rotate-180' : ''}`} />{showMore ? 'Show less' : 'More'}</button>}<div className={`grid gap-0.5 ${showMore ? '' : 'md:hidden'}`}>{more.map(link)}</div></>
  const account = (
    <div className="pt-3 mt-3 border-t border-[var(--line)]">
      <div className="flex items-center gap-3 px-1 mb-2">
        <span aria-hidden="true" className="w-9 h-9 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[14px] font-semibold shrink-0">{staff.name.charAt(0).toUpperCase()}</span>
        <div className="min-w-0"><div className="text-[14.5px] font-semibold truncate">{staff.name}</div><div className="text-[13.5px] text-[var(--ink-text-muted)] capitalize truncate">{staff.roleName || staff.role}</div></div>
      </div>
      {shared && <button onClick={lock} className={`${ITEM} w-full text-white hover:bg-white/7`}><Users size={18} />Switch person</button>}
      <button onClick={signOut} className={`${ITEM} w-full text-[var(--ink-text-muted)] hover:text-white hover:bg-white/7`}><LogOut size={18} strokeWidth={1.9} />Log out</button>
    </div>
  )
  const tools = (
    <span className="flex items-center">
      <span className={`w-2 h-2 mr-1.5 shrink-0 rounded-full ${isOnline ? 'bg-[#6EE7A0]' : 'bg-[#FFB4B8]'}`} title={isOnline ? 'Online' : 'Offline'} />
      <SoundButton /><Bell tenantId={staff.tenant_id} />
    </span>
  )

  return (
    <div className="min-h-dvh md:flex side-safe">
      <aside className="no-print sidebar-dark hidden md:flex w-[256px] shrink-0 sticky top-0 h-dvh flex-col p-4">
        <div className="flex items-center justify-between pl-1 mb-5 mt-1"><Logo white className="h-6" />{tools}</div>
        <BusinessMenu />{store}
        <nav className="flex-1 min-h-0 overflow-y-auto grid gap-0.5 content-start [scrollbar-width:thin] [scrollbar-color:#334155_transparent]">{links}</nav>
        {account}
      </aside>

      <header className="no-print sidebar-dark md:hidden sticky top-0 z-20 bar-top pl-4 pr-2 flex items-center justify-between gap-3">{staff.businesses?.length > 1 ? <span className="font-display text-[18px] font-semibold truncate">{staff.businessName}</span> : <Logo white className="h-6" />}{tools}</header>
      {menu && (
        <>
          <div aria-hidden="true" onClick={() => setMenu(false)} className="shade no-print md:hidden fixed inset-0 z-20 bg-[#05070B]/60" />
          <div className="sheet no-print sidebar-dark md:hidden fixed inset-x-0 z-30 overflow-y-auto overscroll-contain rounded-t-[24px] px-4 pt-4 pb-3 shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.7)]">
            <BusinessMenu />{store}
            <nav aria-label="All pages" className="grid grid-cols-4 max-[339px]:grid-cols-3 gap-x-1 gap-y-3 pt-1">{[...main, ...more].map(tile)}</nav>
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--line)]">
              <span aria-hidden="true" className="w-9 h-9 rounded-full bg-[var(--surface-2)] grid place-items-center text-[14px] font-semibold shrink-0">{staff.name.charAt(0).toUpperCase()}</span>
              <div className="min-w-0 flex-1"><div className="text-[14.5px] font-semibold truncate">{staff.name}</div><div className="text-[13px] text-[var(--ink-text-muted)] capitalize truncate">{staff.roleName || staff.role}</div></div>
              {shared && <button onClick={lock} className="h-11 px-3 rounded-[var(--radius)] text-[14px] font-medium flex items-center gap-2 active:bg-white/10"><Users size={17} />Switch person</button>}
              <button onClick={signOut} className="h-11 px-3 rounded-[var(--radius)] text-[14px] font-medium text-[var(--ink-text-muted)] flex items-center gap-2 active:bg-white/10"><LogOut size={17} strokeWidth={1.9} />Log out</button>
            </div>
          </div>
        </>
      )}
      <div aria-label="Main menu" role="navigation" className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bar-bottom bg-[var(--surface)] border-t border-[var(--line)] flex px-1">
        {quick.map(({ to, end, label, short, icon: Icon }) => (
          <NavLink key={to} to={to} end={end} onClick={() => { tap(); setMenu(false) }} className={({ isActive }) => spot(isActive && !menu)}>{({ isActive }) => <><span className={pill(isActive && !menu)}><Icon size={19} strokeWidth={1.9} /></span><span className="truncate max-w-full px-0.5 leading-[1.2]">{short || label}</span></>}</NavLink>
        ))}
        <button type="button" aria-expanded={menu} onClick={() => { tap(); setMenu(!menu) }} className={spot(menu || inMenu)}><span className={pill(menu || inMenu)}>{menu ? <X size={19} /> : <Menu size={19} />}</span><span className="leading-[1.2]">{menu ? 'Close' : 'More'}</span></button>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <PhoneBanner />
        <Invites />
        <PlanNotice staff={staff} />
        {!isOnline && (
          <div className="bg-[var(--warning-bg)] text-[var(--warning)] text-[14px] px-4 md:px-8 py-2.5 flex items-center justify-between">
            <span>You are offline. Sales are kept on this device and sent when the internet is back.</span>
            {pending > 0 && <Badge tone="warning">{pending} pending</Badge>}
          </div>
        )}
        {isOnline && pending > 0 && <div className="bg-[var(--info-bg)] text-[var(--info)] text-[14px] px-4 md:px-8 py-2.5">Sending {pending} offline sale{pending > 1 ? 's' : ''}…</div>}
        {failedCount > 0 && <div className="bg-[var(--danger-bg)] text-[var(--danger)] text-[14px] px-4 md:px-8 py-2.5">{failedCount} offline sale{failedCount > 1 ? 's' : ''} could not be sent yet. We keep trying. Open the POS to see why.</div>}
        <PullMark {...pull} />
        <main className="work flex-1 min-w-0"><div className="max-w-[1440px]"><PlanGate outer><PageGuard key={pull.turn} /></PlanGate></div></main>
        <AlertStack floating />
      </div>
    </div>
  )
}
