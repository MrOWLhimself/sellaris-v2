import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { addDays, naira, today } from '@/lib/format'
import { isOwner } from '@/lib/permissions'
import { Button } from '@/components/ui/Button'
import { ErrorText, Loading, Muted, Panel, Stage, useLoad } from '@/components/ui/Kit'
import { TradeTile, useSwitch } from '@/components/layout/BusinessMenu'
import { NewBusiness } from '@/pages/Signup'
import { Change } from '@/components/ui/Change'

const RANGES = [['Today', 0, 0, 'yesterday by this time'], ['Yesterday', 1, 1, 'the day before'], ['7 days', 6, 0, 'the 7 days before'], ['30 days', 29, 0, 'the 30 days before']]

// Every business of this login side by side. Each is counted alone in the database; only the total at the top adds them up.
export default function Businesses() {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const { go, going, error: goError } = useSwitch()
  const [at, setAt] = useState(0)
  const [, first, last, before] = RANGES[at]
  const { data, error, loading } = useLoad(async () => {
    const [mine, sums] = await Promise.all([rpc('my_businesses'), rpc('all_businesses', { p_from: addDays(today(), -first), p_to: addDays(today(), -last) })])
    return { ...mine, sums: Object.fromEntries(sums.map((s) => [s.id, s])) }
  }, [at])
  if (loading) return <Loading />
  const list = data?.businesses || []
  const seen = list.map((b) => data.sums[b.id]).filter((s) => s?.now)
  const add = (k, f) => seen.reduce((n, s) => n + Number(s[k]?.[f] || 0), 0)
  const comparable = seen.length > 0 && seen.every((s) => s.before)
  return (
    <>
      <Stage title="All your businesses" note="Each business keeps its own items, staff, money and plan. This page only puts the totals side by side."
        action={data?.can_add && isOwner(staff) && <Button onClick={() => navigate('/businesses/new')}><Plus size={18} />Add another business</Button>}>
        <div role="group" aria-label="Days" className="flex flex-wrap gap-1 mt-6">{RANGES.map(([name], i) => <button key={name} type="button" aria-pressed={at === i} onClick={() => setAt(i)} className={`px-3.5 h-10 rounded-[var(--radius)] text-[14.5px] ${at === i ? 'bg-[var(--fill)] text-[var(--on-fill)] font-semibold' : 'font-medium text-[var(--ink-text-muted)] hover:text-white hover:bg-[var(--surface-2)]'}`}>{name}</button>)}</div>
        {seen.length > 0 && <div className="mt-7"><p className="text-[16px] text-[var(--ink-text-muted)]">Net sales from {seen.length === 1 ? 'one business' : `${seen.length} businesses`}</p>
          <p className="font-display text-[clamp(2.8rem,7vw,4.8rem)] leading-none font-semibold tracking-[-0.045em] mt-2 break-words">{naira(add('now', 'net'))}</p>
          <p className="text-[15px] text-[var(--ink-text-muted)] mt-3">{add('now', 'sold')} sale{add('now', 'sold') === 1 ? '' : 's'}{comparable && <>, <Change now={add('now', 'net')} before={add('before', 'net')} dark /> than {before}</>}</p></div>}
      </Stage>
      <ErrorText>{error || goError}</ErrorText>
      <ul className="grid lg:grid-cols-2 gap-4 mt-2">{list.map((b) => {
        const s = data.sums[b.id]; const here = b.id === staff.tenant_id
        return (
          <li key={b.id}><Panel className="p-5 md:p-6 h-full flex flex-col">
            <div className="flex items-center gap-3.5"><TradeTile type={b.type} className="w-12 h-12" /><div className="min-w-0 flex-1"><h2 className="font-display text-[21px] font-semibold leading-tight truncate">{b.name}</h2><Muted>{b.role}{b.plan ? `, ${b.plan} plan` : ''}</Muted></div>
              <Button size="sm" disabled={here ? false : !!going} onClick={() => (here ? navigate('/') : go(b.id))}>{going === b.id ? 'Opening…' : 'Open'}</Button></div>
            {s?.now ? <>
              <div className="mt-5"><Muted>Net sales</Muted><div className="flex flex-wrap items-baseline gap-x-3"><span className="font-display text-[34px] font-semibold leading-tight tracking-[-0.035em]">{naira(s.now.net)}</span>{s.before && <Change now={s.now.net} before={s.before.net} />}</div></div>
              <dl className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-[var(--line)] text-[14.5px]">{[['Sales made', s.now.sold], ['Refunds', naira(s.now.refund)], ['Gross profit', naira(s.now.profit)]].map(([k, v]) => <div key={k}><dt className="text-[13px] text-[var(--ink-text-muted)]">{k}</dt><dd className="font-semibold mt-0.5 break-words">{v}</dd></div>)}</dl></>
              : <p className="text-[14.5px] text-[var(--ink-text-muted)] mt-5">{b.money ? 'The Free plan shows the last 30 days.' : 'You do not see money in this business.'}</p>}
          </Panel></li>
        )
      })}</ul>
      <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-5">Net sales is what was sold, less discounts, refunds and VAT.</p>
    </>
  )
}

// Another business under the same login: the same two pages as signing up.
export function AddBusiness() {
  const { staff, switchBusiness } = useAuth()
  const navigate = useNavigate()
  if (!isOwner(staff)) return <Navigate to="/" replace />
  return <NewBusiness owner={staff.name} from={staff.businessName} onLeave={() => navigate(-1)} onMade={(type, id) => switchBusiness(id, type === 'hotel' ? '/hotel-setup' : '/welcome')} />
}

// Where an alert about another business lands: that business opens first, then the page.
export function OpenBusiness() {
  const { staff } = useAuth()
  const { tenant, '*': rest } = useParams()
  const { go, error } = useSwitch()
  const here = tenant === staff.tenant_id; const mine = staff.businesses?.some((b) => b.id === tenant)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!here && mine) go(tenant, `/${rest}`) }, [tenant])
  if (here || !mine) return <Navigate to={here ? `/${rest}` : '/'} replace />
  return <div className="min-h-dvh grid place-items-center p-6 text-center">{error ? <div><p role="alert" className="text-[15px] mb-4">{error}</p><Button onClick={() => { window.location.hash = '#/' }}>Stay in {staff.businessName}</Button></div> : <Loading />}</div>
}
