import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { lockedBy } from '@/lib/plans'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { get, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { addDays, fmtTime, naira, today } from '@/lib/format'
import { lagosDay, loadSales } from '@/lib/sales'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { FirstSteps } from '@/components/FirstSteps'
import { Lines } from '@/pages/Insights'
import { STATUS } from '@/components/ReceiptSheet'
import { DataTable, ErrorText, Heading, Loading, Muted, Panel, Stage, useLoad } from '@/components/ui/Kit'

export default function Dashboard() {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const isFinance = can(staff, 'finance'); const sells = can(staff, 'sales') || isFinance; const stocks = can(staff, 'inventory')
  const { data, error, loading } = useLoad(async () => {
    const t = staff.tenant_id; const now = today(); const first = addDays(now, -6)
    const [week, open, low, recent] = await Promise.all([
      sells ? loadSales(t, first, now, '', isFinance) : [],
      sells ? get(supabase.from('orders').select('id').eq('tenant_id', t).in('status', ['open', 'sent_to_bar']).limit(1000)) : [],
      stocks || sells ? rpc('get_low_stock_items', { p_tenant_id: t }) : [],
      sells ? rpc('list_receipts', { p_tenant_id: t, p_branch_id: null, p_search: null, p_status: null, p_limit: 7, p_offset: 0 }) : [],
    ])
    const days = Array.from({ length: 7 }, (_, n) => { const day = addDays(first, n); const rows = week.filter((o) => lagosDay(o.at) === day); return { day, count: rows.length, total: rows.reduce((s, o) => s + o.total, 0) } })
    const sales = week.filter((o) => lagosDay(o.at) === now)
    return { total: days[6].total, profit: sales.reduce((s, o) => s + o.net - o.cost, 0), count: sales.length, open: open.length, low, recent, days }
  }, [staff.tenant_id, isFinance, sells, stocks])
  const hour = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }))
  const low = data?.low.length > 0 && (
    <section><Heading>Running low</Heading>
      <Panel className="divide-y divide-[var(--line)]">
        {data.low.slice(0, 7).map((l, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="min-w-0"><div className="text-[14.5px] font-semibold truncate">{l.item_name}</div><Muted>{l.branch_name}</Muted></div>
            <Badge tone={Number(l.stock) > 0 ? 'warning' : 'danger'}>{Number(l.stock) > 0 ? `${Number(l.stock)} left` : 'Finished'}</Badge>
          </div>
        ))}
        {stocks && <Link to="/inventory" className="block px-5 py-3.5 text-[14px] font-semibold text-[var(--brand)]">See all stock</Link>}
      </Panel></section>
  )
  return (
    <>
      <Stage title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${staff.name}`} note={`${staff.businessName}${staff.branchName ? `, ${staff.branchName}` : ''}`}
        action={<>{!lockedBy(staff, 'team') && <Button onClick={() => navigate('/my-work')}>Clock in or out</Button>}
          {can(staff, 'sales') && staff.enabledModules?.includes('pos') && <Button variant="primary" onClick={() => navigate('/pos')}>New sale</Button>}</>}>
        {sells && <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] gap-x-14 gap-y-8 mt-9 md:mt-11 min-h-[330px]">
          {loading ? <Loading /> : data && <>
            <div className="flex flex-col justify-between gap-8 min-w-0">
              <div><p className="text-[16px] text-[var(--ink-text-muted)]">Sold today</p>
                <p className="font-display text-[clamp(3.2rem,8vw,5.6rem)] leading-none font-semibold tracking-[-0.045em] tabular-nums mt-2 break-words">{naira(data.total)}</p>
                <p className="text-[15px] text-[var(--ink-text-muted)] mt-3">{data.count === 0 ? 'Your first sale of the day will show here.' : `From ${data.count} sale${data.count === 1 ? '' : 's'}`}</p></div>
              <Week days={data.days} />
            </div>
            <Ticket {...{ data, isFinance, stocks }} />
          </>}
        </div>}
      </Stage>
      {can(staff, 'settings') && <div className="mb-9 mt-4 empty:hidden"><FirstSteps /></div>}
      <ErrorText>{error}</ErrorText>
      {!sells && loading && <Loading />}
      {data && <div className="grid gap-10 mt-4">
        {isFinance && <Briefing tenantId={staff.tenant_id} />}
        {sells ? (
          <div className={`grid gap-x-7 gap-y-10 items-start ${low ? 'xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]' : ''}`}>
            <section className="min-w-0"><Heading>Latest sales</Heading>
              <DataTable rows={data.recent} onRow={() => navigate('/receipts')} empty="No sales yet. Make your first one at the till." columns={[
                { label: 'Receipt', get: (r) => <>#{r.receipt_no}{r.table_label && <Muted> {r.table_label}</Muted>}</> }, { label: 'Time', get: (r) => fmtTime(r.opened_at) },
                { label: 'Status', get: (r) => <Badge tone={STATUS[r.status]?.[1]}>{STATUS[r.status]?.[0] || r.status}</Badge> }, { label: 'Total', right: true, get: (r) => <span className="font-semibold">{naira(r.total)}</span> },
              ]} /></section>
            {low}
          </div>
        ) : low}
        {!sells && !stocks && <p className="text-[14.5px] text-[var(--ink-text-muted)]">Use My work to clock in, ask for leave and see your payslips.</p>}
      </div>}
    </>
  )
}

// Today on a torn till ticket, the same one customers see on the homepage.
function Ticket({ data, isFinance, stocks }) {
  const line = (label, value, to) => {
    const inside = <><dt>{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></>
    return <div className="py-2.5 text-[15px]">{to ? <Link to={to} className="flex justify-between gap-4 hover:text-[var(--brand)]">{inside}</Link> : <div className="flex justify-between gap-4">{inside}</div>}</div>
  }
  return (
    <div className="slot self-start w-full max-lg:max-w-[440px] lg:-mb-9 drop-shadow-[0_26px_30px_rgba(3,20,13,0.4)]">
      <div className="paper ticket mx-2 bg-white px-6 pt-6 pb-9">
        <h2 className="font-display text-[23px] font-semibold leading-tight">Today so far</h2>
        <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-0.5 mb-3">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })}</p>
        <dl>
          {line('Sales today', data.count)}
          {line('Average sale', naira(data.count ? Math.round(data.total / data.count) : 0))}
          {line('Open tickets', data.open, '/receipts')}
          {line('Items running low', data.low.length, stocks && '/inventory')}
          {isFinance && <div className="border-t-2 border-dashed border-[#CBD5E1] mt-2.5 pt-4"><dt className="text-[14px] text-[var(--ink-text-muted)]">Gross profit today</dt><dd className="font-display text-[32px] font-semibold leading-tight tracking-[-0.035em] tabular-nums">{naira(data.profit)}</dd></div>}
        </dl>
      </div>
    </div>
  )
}

const dayName = (day, weekday) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', weekday === 'long' ? { weekday, day: 'numeric', month: 'long' } : { weekday })
// Seven days of sales. Each column is a button-sized target, so a tap shows the figure on a phone too.
function Week({ days }) {
  const [at, setAt] = useState(6)
  const top = Math.max(...days.map((d) => d.total))
  if (!top) return null
  const on = days[at]
  return (
    <section aria-label="Sales in the last seven days">
      <p className="text-[14px] text-[var(--ink-text-muted)] mb-3" aria-live="polite"><span className="text-white font-semibold tabular-nums">{naira(on.total)}</span> {at === 6 ? 'today' : `on ${dayName(on.day, 'long')}`}, {on.count} sale{on.count === 1 ? '' : 's'}</p>
      <div className="grid grid-cols-7 gap-2 md:gap-3 max-w-[620px]" onMouseLeave={() => setAt(6)}>
        {days.map((d, i) => (
          <button key={d.day} type="button" aria-label={`${dayName(d.day, 'long')}: ${naira(d.total)}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)} className="group text-center outline-none">
            <span className="flex items-end justify-center h-[104px] border-b border-white/25"><span className={`w-full max-w-[44px] rounded-t-[6px] transition-colors ${at === i ? 'bg-white' : 'bg-[#10B981]'} group-focus-visible:ring-2 ring-white ring-offset-2 ring-offset-[var(--night)]`} style={{ height: d.total ? `${Math.max(4, (d.total / top) * 100)}%` : 0 }} /></span>
            <span className={`block text-[13px] mt-2 ${at === i ? 'text-white font-semibold' : 'text-[var(--ink-text-muted)]'}`}>{i === 6 ? 'Today' : dayName(d.day, 'short')}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function Briefing({ tenantId }) {
  const { data } = useLoad(() => rpc('insights', { p_tenant_id: tenantId }), [tenantId])
  const lines = data ? [...data.brief, ...data.unusual].slice(0, 5) : []
  if (!lines.length) return null
  return <div><Heading>What to know today</Heading><Lines lines={lines} /></div>
}
