import { HashRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { Logo } from '@/components/ui/Logo'
import Overview from './Overview'
import Businesses from './Businesses'
import Business from './Business'
import People from './People'
import Plans from './Plans'
import Messages from './Messages'
import Activity from './Activity'
import Visitors from './Visitors'
import PlatformSettings from './PlatformSettings'

const PAGES = [['/', 'Overview'], ['/visitors', 'Visitors'], ['/businesses', 'Businesses'], ['/people', 'People'], ['/plans', 'Plans and payments'], ['/messages', 'Messages'], ['/activity', 'Activity'], ['/settings', 'Settings']]

export default function Console() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Overview />} />
          <Route path="visitors" element={<Visitors />} />
          <Route path="businesses" element={<Businesses />} />
          <Route path="businesses/:id" element={<Business />} />
          <Route path="people" element={<People />} />
          <Route path="plans" element={<Plans />} />
          <Route path="messages" element={<Messages />} />
          <Route path="activity" element={<Activity />} />
          <Route path="settings" element={<PlatformSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

function Shell() {
  const { session, signOut } = useAuth()
  return (
    <div className="min-h-screen md:flex bg-[var(--ink)]">
      <aside className="bg-[var(--night)] text-white md:w-[230px] md:shrink-0 md:h-screen md:sticky md:top-0 md:flex md:flex-col p-4 md:p-5">
        <div className="flex items-center justify-between md:block md:mb-8">
          <div><Logo white className="h-7" /><p className="text-[14px] mt-1.5">Platform admin</p></div>
          <button onClick={signOut} className="md:hidden text-[14px] underline">Sign out</button>
        </div>
        <nav aria-label="Admin" className="flex md:flex-col gap-1 mt-4 md:mt-0 -mx-1 overflow-x-auto">
          {PAGES.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `px-3.5 h-11 flex items-center shrink-0 rounded-[var(--radius)] text-[14.5px] whitespace-nowrap ${isActive ? 'bg-white text-[var(--navy)] font-semibold' : 'font-medium text-white/66 hover:text-white hover:bg-white/8'}`}>{label}</NavLink>
          ))}
        </nav>
        <div className="hidden md:block mt-auto text-[13px]">
          <p className="break-all mb-1">{session.user.email}</p>
          <button onClick={signOut} className="text-[14px] underline">Sign out</button>
        </div>
      </aside>
      <main className="work flex-1 min-w-0"><div className="max-w-[1320px]"><Outlet /></div></main>
    </div>
  )
}
