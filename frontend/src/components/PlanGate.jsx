import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { FEATURES, lockedBy, pageFeature } from '@/lib/plans'
import { Button } from '@/components/ui/Button'
import { TrialStart } from '@/components/TrialStart'

export function PlanNote({ feature, className = '' }) {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const plan = lockedBy(staff, feature)
  const settings = can(staff, 'settings')
  return (
    <div className={`panel p-6 max-w-[560px] ${className}`}>
      <Lock size={22} className="text-[var(--brand)] mb-3" />
      <h2 className="font-display text-[22px] font-semibold mb-1.5">{FEATURES.find(([k]) => k === feature)[1]}</h2>
      <p className="text-[15px] text-[var(--ink-text-muted)]">This comes with the {plan} plan{staff.extraOn?.[feature] && staff.extraOn[feature] !== plan && `, or as an extra on ${staff.extraOn[feature]}`}. Anything you recorded here before is safe, and shows again when you have the plan.{!settings && ' Ask the owner if you need it.'}</p>
      <div className="flex flex-wrap items-start gap-2 mt-5"><TrialStart />{settings && <Button variant={staff.trialDays ? 'secondary' : 'primary'} onClick={() => navigate('/settings/billing')}>See plans</Button>}</div>
    </div>
  )
}
export function HistoryNote() {
  const { staff } = useAuth()
  const plan = lockedBy(staff, 'history')
  return plan && <p className="text-[14px] text-[var(--ink-text-muted)] mb-5">You see the last 30 days. Older records are kept safe and open with the {plan} plan. {can(staff, 'settings') && <Link to="/settings/billing" className="font-semibold text-[var(--brand)]">See plans</Link>}</p>
}
// Shows what a page needs instead of a page the plan does not have.
const TABBED = /^\/(finance|inventory|staff|customers|settings)\//
export function PlanGate({ outer, children }) {
  const { staff } = useAuth()
  const { pathname } = useLocation()
  const feature = pageFeature(pathname)
  // Pages with tabs show the note under their tabs.
  return lockedBy(staff, feature) && !(outer && TABBED.test(pathname)) ? <PlanNote feature={feature} /> : children
}
