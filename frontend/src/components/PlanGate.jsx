import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, Lock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { FEATURES, lockedBy, pageFeature } from '@/lib/plans'
import { STORIES } from '@/lib/planStories'
import { Button } from '@/components/ui/Button'
import { TrialStart } from '@/components/TrialStart'

const nameOf = (feature) => FEATURES.find(([k]) => k === feature)?.[1]
// A made-up example of the page, on the till ticket customers know.
function Example({ ticket: [title, under, rows, [lastName, lastFigure]] }) {
  return (
    <div className="night-glow grid content-center justify-items-center px-6 py-9 md:px-9">
      <div className="slot w-full max-w-[300px] drop-shadow-[0_22px_26px_rgba(3,20,13,0.4)]" aria-label={`An example: ${title}`}>
        <div className="paper ticket mx-2 bg-white px-5 pt-5 pb-8">
          <div className="font-display text-[20px] font-semibold leading-tight">{title}</div><div className="text-[13.5px] text-[var(--ink-text-muted)] mt-0.5 mb-3">{under}</div>
          <dl className="text-[14.5px]">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-1.5"><dt>{k}</dt><dd className="font-semibold whitespace-nowrap">{v}</dd></div>)}
            <div className="flex justify-between items-baseline gap-4 border-t-2 border-dashed border-[#CBD5E1] mt-2 pt-3"><dt className="font-semibold">{lastName}</dt><dd className="font-display text-[22px] font-semibold leading-none whitespace-nowrap">{lastFigure}</dd></div></dl>
        </div>
      </div>
      <p className="text-[13.5px] text-white/75 mt-4">An example, not your own figures</p>
    </div>
  )
}
export function PlanNote({ feature, className = '' }) {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const plan = lockedBy(staff, feature)
  const settings = can(staff, 'settings')
  const name = nameOf(feature)
  const [lead, parts, ticket] = STORIES[feature] || []
  const extra = staff.extraOn?.[feature] && staff.extraOn[feature] !== plan && staff.extraOn[feature]
  // What else opens with the same plan, named so the price is easy to judge.
  const more = FEATURES.filter(([k]) => k !== feature && lockedBy(staff, k) === plan)
  const buttons = <div className="flex flex-wrap items-start gap-2 mt-6"><TrialStart />{settings && <Button variant={staff.trialDays ? 'secondary' : 'primary'} onClick={() => navigate('/settings/billing')}>See plans and prices</Button>}</div>
  const which = <p className="text-[15px] font-semibold flex items-start gap-2"><Lock size={17} className="text-[var(--brand)] shrink-0 mt-0.5" aria-hidden="true" /><span>Opens with the {plan} plan{extra && `, or as an extra on ${extra}`}</span></p>
  const safe = <p className="text-[14px] text-[var(--ink-text-muted)] mt-1.5">Anything you recorded here before is safe, and shows again when you have the plan.{!settings && ' Ask the owner if you need it.'}</p>
  if (!lead || className) return <div className={`panel p-6 max-w-[560px] ${className}`}><h2 className="font-display text-[22px] font-semibold mb-2.5">{name}</h2>{which}{safe}{buttons}</div>
  return (
    <div className="max-w-[1080px]">
      <section className="panel overflow-hidden grid lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,1fr)]">
        <div className="p-6 md:p-9">
          <h2 className="font-display text-[27px] md:text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance">{lead}</h2>
          <ul className="grid gap-4 mt-6 mb-7">{parts.map(([Icon, title, text]) => <li key={title} className="flex gap-3.5"><span className="w-10 h-10 shrink-0 rounded-[11px] bg-[var(--surface-3)] text-[var(--brand)] grid place-items-center"><Icon size={20} strokeWidth={1.9} /></span><span><span className="block text-[15.5px] font-semibold leading-snug">{title}</span><span className="block text-[14.5px] text-[var(--ink-text-muted)]">{text}</span></span></li>)}</ul>
          <div className="pt-5 border-t border-[var(--line)]">{which}{safe}{buttons}</div>
        </div>
        <Example ticket={ticket} />
      </section>
      {more.length > 0 && <section className="mt-7"><h3 className="text-[16px] font-semibold mb-2.5">The {plan} plan also opens</h3><ul className="grid sm:grid-cols-2 gap-x-8 gap-y-1.5 text-[14.5px] text-[var(--ink-text-muted)]">{more.map(([k, title]) => <li key={k} className="flex gap-2"><Check size={17} className="text-[var(--brand)] shrink-0 mt-0.5" />{title}</li>)}</ul></section>}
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
