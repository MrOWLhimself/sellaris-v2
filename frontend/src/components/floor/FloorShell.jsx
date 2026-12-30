import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { lockedBy } from '@/lib/plans'
import { useAuth } from '@/context/AuthContext'
import { useFloor } from '@/context/FloorContext'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { deviceMode, floorHome, servesTables } from '@/lib/floor'
import { LanguagePicker } from '@/i18n/LanguagePicker'
import { Bell } from '@/components/layout/Bell'
import { AlertStack, SoundButton } from '@/components/floor/Alerts'
import { PageGuard } from '@/components/ErrorBoundary'
import { Invites, useSwitch } from '@/components/layout/BusinessMenu'
import { PhoneBanner } from '@/components/ThisPhone'
import { can } from '@/lib/permissions'

export function FloorShell() {
  const { staff, lock, signOut } = useAuth()
  const { on } = useFloor()
  const { isOnline } = useOfflineSync(staff)
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  const { go, going, error } = useSwitch()
  const others = (staff.businesses || []).filter((b) => b.id !== staff.tenant_id)
  const box = useRef(null)
  const shared = deviceMode() === 'shared'
  const makes = staff.permissions.bar || staff.permissions.kitchen; const books = can(staff, 'own_bookings')
  useEffect(() => setMenu(false), [pathname])
  useEffect(() => {
    if (!menu) return
    const away = (e) => { if (!box.current?.contains(e.target)) setMenu(false) }
    const esc = (e) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [menu])

  // A shared tablet locks itself, so the next order never goes under the wrong name. Wall screens stay open.
  const wait = Math.max(15, Number(staff.floor.lock_seconds) || 60) * 1000
  const locks = shared && servesTables(staff) && pathname !== '/bar-flow'
  useEffect(() => {
    if (!locks) return
    let t = setTimeout(lock, wait)
    const again = () => { clearTimeout(t); t = setTimeout(lock, wait) }
    const kinds = ['pointerdown', 'keydown', 'scroll']
    kinds.forEach((k) => window.addEventListener(k, again, true))
    return () => { clearTimeout(t); kinds.forEach((k) => window.removeEventListener(k, again, true)) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locks, wait])

  const row = 'block w-full text-left px-4 py-3.5 text-[15px] hover:bg-[var(--surface-2)]'
  return (
    <div className="h-dvh flex flex-col bg-[var(--ink)] side-safe">
      <header className="no-print sidebar-dark relative z-30 flex items-center gap-1 pl-4 pr-2 bar-floor shrink-0 bg-[radial-gradient(22rem_10rem_at_75%_0%,rgba(16,185,129,0.28)_0%,transparent_75%)]!">
        <Link to={floorHome(staff)} className="mr-auto min-w-0"><span className="block font-display text-[19px] font-semibold leading-tight truncate">{staff.name}</span><span className="block text-[13px] text-[var(--ink-text-muted)] truncate">{staff.businessName}</span></Link>
        {on && <SoundButton />}
        <Bell tenantId={staff.tenant_id} />
        {shared && servesTables(staff) && <button type="button" onClick={lock} className="h-10 px-3.5 rounded-[var(--radius)] bg-white text-[var(--brand)] text-[14px] font-medium">Done</button>}
        <div ref={box} className="relative">
          <button type="button" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)} className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/10"><Menu size={20} /></button>
          {menu && (
            <nav className="absolute right-0 top-12 z-40 w-60 bg-[var(--surface)] text-[#17151F] rounded-[var(--radius)] shadow-xl border border-black/10 overflow-hidden [--surface-2:#F5F3FA]">
              {servesTables(staff) && <NavLink to="/serve" className={row}>Tables</NavLink>}
              {books && <NavLink to="/my-bookings" className={row}>My bookings</NavLink>}
              {makes && <NavLink to="/bar-flow" className={row}>Orders to make</NavLink>}
              <NavLink to="/my-work" className={row}>{lockedBy(staff, 'team') ? 'My work' : 'Clock in, leave and pay'}</NavLink>
              <NavLink to="/approvals" className={row}>My requests</NavLink>
              {others.map((b) => <button key={b.id} type="button" className={row} disabled={!!going} onClick={() => go(b.id)}>{going === b.id ? 'Opening…' : `Open ${b.name}`}</button>)}
              {error && <p role="alert" className="px-4 py-2 text-[14px] text-[var(--danger)]">{error}</p>}
              <div className="px-4 py-2.5"><LanguagePicker /></div>
              {shared && <button type="button" className={row} onClick={lock}>Switch person</button>}
              <button type="button" className={row} onClick={() => { if (!shared || window.confirm('Remove your name from this device? You will need your email and password next time.')) signOut() }}>{shared ? 'Remove me from this device' : 'Log out'}</button>
            </nav>
          )}
        </div>
      </header>
      {!isOnline && <p role="status" className="shrink-0 bg-[var(--warning-bg)] text-[#7A5806] text-[14px] px-4 py-2.5">No internet. {servesTables(staff) ? 'New orders wait on this phone, so tell the kitchen and bar yourself.' : !makes ? 'You see what was here before.' : 'New orders will not show until it is back.'}</p>}
      <PhoneBanner />
      <Invites />
      <AlertStack />
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col">
        <div className={pathname === '/bar-flow' ? 'p-3 md:p-4' : pathname.startsWith('/serve') ? 'flex-1 flex flex-col' : 'p-4 w-full max-w-[760px] mx-auto'}><PageGuard /></div>
      </main>
    </div>
  )
}
