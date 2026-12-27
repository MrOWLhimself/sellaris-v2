import { useState } from 'react'
import { Link, Navigate, Outlet, useOutletContext } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { WAITING } from '@/lib/actions'
import { fmtDate, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, GoodText, Heading, Loading, Muted, PageIntro, Panel, Stage, Tabs, useLoad } from '@/components/ui/Kit'
import { PurchaseForm } from '@/pages/Approvals'

export default function InsightsShell() {
  const { staff } = useAuth()
  const money = can(staff, 'finance')
  const { data, error, loading } = useLoad(() => (money ? rpc('insights', { p_tenant_id: staff.tenant_id }) : null), [staff.tenant_id, money])
  const tabs = [...(money ? [{ to: '/insights', label: 'Overview', end: true }] : []), ...(can(staff, 'inventory') ? [{ to: '/insights/stock', label: 'What to reorder' }] : []), ...(money ? [{ to: '/insights/sales', label: 'Sales ahead' }, { to: '/insights/cash', label: 'Cash ahead' }] : [])]
  return (
    <div>
      <Stage title="Insights" note="Worked out from your own records, using simple arithmetic. Treat anything about the future as a guide, not a promise." tabs={<Tabs tabs={tabs} />} />
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <Outlet context={data} />}
    </div>
  )
}

export function Lines({ lines }) {
  return <Panel className="divide-y divide-[var(--line)]">{lines.map((l, i) => <Link key={i} to={l.link || '/insights'} className="block px-4 py-3 text-[14.5px] hover:bg-[var(--surface-3)]">{l.text}</Link>)}</Panel>
}

const word = (s) => (s >= 75 ? ['Strong', 'success'] : s >= 50 ? ['Fair', 'warning'] : ['Needs attention', 'danger'])
export function Overview() {
  const { staff } = useAuth()
  const d = useOutletContext()
  if (!can(staff, 'finance')) return <Navigate to="/insights/stock" replace />
  if (!d) return null
  const { health } = d
  return (
    <div className="grid lg:grid-cols-2 gap-x-8 gap-y-8 items-start">
      <section><Heading>What to know today</Heading>{d.brief.length ? <Lines lines={d.brief} /> : <Muted>Nothing yet. This fills up after your first full day of sales.</Muted>}
        <div className="mt-8"><Heading>Worth a look</Heading>{d.unusual.length ? <Lines lines={d.unusual} /> : <Muted>Nothing unusual in the last two weeks.</Muted>}</div></section>
      <section><Heading>Business health</Heading>
        {health.score == null ? <p className="text-[14px] text-[var(--ink-text-muted)] mb-4">There is not enough history for an overall score yet. It needs at least two weeks of sales.</p>
          : <div className="flex items-baseline gap-3 mb-5"><span className="text-[48px] leading-none font-semibold">{health.score}</span><span className="text-[14px]">out of 100</span><Badge tone={word(health.score)[1]}>{word(health.score)[0]}</Badge></div>}
        <ul className="grid gap-4">{health.parts.map((p) => (
          <li key={p.name}><div className="flex justify-between text-[14px] mb-1.5"><span className="font-medium">{p.name}</span><span>{word(p.score)[0]}, {p.score}</span></div>
            <div className="h-2 rounded-full bg-[var(--surface-3)] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(p.score, 2)}%`, background: `var(--${word(p.score)[1]})` }} /></div>
            <Muted className="block mt-1.5">{p.why}</Muted></li>))}</ul>
      </section>
    </div>
  )
}

export function Stock() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(() => rpc('reorder_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const [off, setOff] = useState({})
  const [ordering, setOrdering] = useState(false)
  const [said, setSaid] = useState(null)
  if (loading) return <Loading />
  const rows = data || []
  const pick = rows.filter((r) => Number(r.order_qty) > 0 && !off[r.id])
  const history = rows[0]?.history
  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4"><p className="text-[14px] text-[var(--ink-text-muted)] max-w-[560px]">Items that may run out within two weeks, and enough to last two weeks.{history ? ` Based on ${history === 1 ? 'one day' : `the last ${history} days`} of sales.` : ''}{history < 14 ? ' That is a short time, so check the numbers yourself.' : ''}</p>
        {pick.length > 0 && <Button variant="primary" onClick={() => { setSaid(null); setOrdering(true) }}>Order {pick.length === 1 ? '1 item' : `${pick.length} items`}</Button>}</div>
      <ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>
      <DataTable rows={rows} empty="Nothing is close to running out." columns={[
        { label: 'Item', get: (r) => <label className="flex items-center gap-2.5">{Number(r.order_qty) > 0 && <input type="checkbox" className="w-4 h-4 accent-[var(--violet)]" checked={!off[r.id]} onChange={(e) => setOff({ ...off, [r.id]: !e.target.checked })} />}{r.name}</label> },
        { label: 'Lasts', get: (r) => (r.days_left == null ? <Muted>Low, not selling</Muted> : <Badge tone={r.days_left <= 2 ? 'danger' : r.days_left <= 7 ? 'warning' : 'neutral'}>{r.days_left < 1 ? 'Less than a day' : `About ${Math.round(r.days_left)} ${Math.round(r.days_left) === 1 ? 'day' : 'days'}`}</Badge>) },
        { label: 'In stock', right: true, get: (r) => Number(r.stock) }, { label: 'Sold a day', right: true, get: (r) => Number(r.per_day) }, { label: 'On order', right: true, get: (r) => Number(r.coming) || '—' }, { label: 'Order', right: true, get: (r) => Number(r.order_qty) || '—' },
      ]} />
      {ordering && <PurchaseForm start={pick.map((r) => ({ item_id: r.id, qty: String(r.order_qty), cost: r.cost ? String(r.cost) : '' }))} onClose={() => setOrdering(false)} onDone={(now) => { setOrdering(false); setSaid(now ? 'Purchase order made. You can see it in Inventory.' : WAITING); reload() }} />}
    </div>
  )
}

const FORE = '#A98BDC'
export function SalesForecast() {
  const d = useOutletContext()
  if (!d) return null
  const past = (d.past || []).map((x) => ({ ...x, sales: Number(x.sales) })); const next = (d.sales_forecast || []).map((x) => ({ ...x, sales: Number(x.sales), guess: true }))
  if (!past.length) return <Muted>This fills up after your first full day of sales.</Muted>
  return (
    <div>
      {next.length ? <p className="text-[14px] mb-6">You may sell about <span className="font-medium">{naira(d.sales_week)}</span> in the next seven days, going by what each day of the week usually brings.</p>
        : <p className="text-[14px] text-[var(--ink-text-muted)] mb-6">Two weeks of sales are needed before Sellaris can look ahead. You have {d.history_days === 1 ? 'one day' : `${d.history_days} days`} so far.</p>}
      <DayColumns rows={[...past, ...next]} />
      <details className="mt-6 text-[14px]"><summary className="cursor-pointer text-[var(--violet)] mb-3">Show as a table</summary>
        <DataTable rows={[...past, ...next]} empty="" columns={[{ label: 'Day', get: (r) => fmtDate(r.day) }, { label: '', get: (r) => (r.guess ? 'Expected' : 'Sold') }, { label: 'Sales', right: true, get: (r) => naira(r.sales) }]} /></details>
    </div>
  )
}

const nice = (m) => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((v) => v >= m) }
const short = (n) => (n >= 1e6 ? `₦${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `₦${+(n / 1000).toFixed(1)}K` : `₦${n}`)
function DayColumns({ rows }) {
  const [at, setAt] = useState(null)
  const top = nice(Math.max(...rows.map((r) => r.sales), 1))
  const ticks = [top, top / 2, 0]
  const x = at == null ? null : rows[at]
  return (
    <figure>
      <figcaption className="flex flex-wrap justify-between gap-2 text-[14px] mb-3"><span className="font-medium">Sales each day</span>
        <span className="flex gap-4 text-[var(--ink-text-muted)]"><span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-[var(--violet)]" />Sold</span>{rows.some((r) => r.guess) && <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm" style={{ background: FORE }} />Expected</span>}</span></figcaption>
      <div className="flex gap-2">
        <div className="h-56 flex flex-col justify-between text-[12px] text-[var(--ink-text-muted)] text-right tabular-nums -my-2">{ticks.map((t) => <span key={t}>{short(t)}</span>)}</div>
        <div className="relative flex-1 h-56 min-w-0" onPointerLeave={() => setAt(null)}>
          {ticks.map((t, i) => <span key={t} className="absolute inset-x-0 border-t border-[var(--line)]" style={{ top: `${i * 50}%` }} />)}
          <div className="absolute inset-0 flex items-end">{rows.map((r, i) => (
            <button key={r.day} type="button" aria-label={`${fmtDate(r.day)}, ${r.guess ? 'expected' : 'sold'} ${naira(r.sales)}`} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="flex-1 min-w-0 h-full flex items-end justify-center px-px outline-none">
              <span className="block w-full max-w-6 rounded-t-[4px]" style={{ height: `${(r.sales / top) * 100}%`, background: r.guess ? FORE : 'var(--violet)', opacity: at == null || at === i ? 1 : 0.55 }} /></button>))}</div>
          {x && <div className="absolute top-0 pointer-events-none bg-[var(--surface)] border border-[var(--line-strong)] rounded-[var(--radius)] px-3 py-2 text-[13px] shadow-sm whitespace-nowrap" style={at < rows.length / 2 ? { left: `${((at + 1) / rows.length) * 100}%` } : { right: `${((rows.length - at) / rows.length) * 100}%` }}><div className="text-[14px] font-semibold">{naira(x.sales)}</div><Muted>{x.guess ? 'Expected' : 'Sold'}, {fmtDate(x.day)}</Muted></div>}
        </div>
      </div>
      <div className="flex justify-between text-[12px] text-[var(--ink-text-muted)] mt-2 pl-12"><span>{fmtDate(rows[0].day)}</span><span>{fmtDate(rows[rows.length - 1].day)}</span></div>
    </figure>
  )
}

export function Cash() {
  const d = useOutletContext()
  if (!d) return null
  const c = d.cash; const left = Number(c.have) + Number(c.expected_in || 0) - Number(c.out_total)
  const row = (label, v, strong) => <div className={`flex justify-between gap-4 px-4 py-3 text-[14.5px] ${strong ? 'font-medium' : ''}`}><span>{label}</span><span className="tabular-nums">{naira(v)}</span></div>
  return (
    <div className="max-w-[620px]">
      <p className="text-[14px] mb-6">{Number(c.have) < 0 ? 'Your accounts show less than nothing in cash and bank, so some money is not recorded. Add the money you started with in Finance, Other money moves. The figures here will then make sense.' : c.expected_in == null ? 'Two weeks of sales are needed before Sellaris can guess what will come in. This is what you have and what you will likely have to pay.' : left >= 0 ? <>If sales stay as usual, you may have about <span className="font-medium">{naira(left)}</span> in 30 days.</> : <>If sales stay as usual, you may be about <span className="font-medium">{naira(-left)}</span> short in 30 days.</>}</p>
      <Panel className="divide-y divide-[var(--line)] mb-6">{row('Cash, bank and card money now', c.have, true)}{c.expected_in != null && row('Sales in 30 days, at the usual rate', c.expected_in)}</Panel>
      <Heading>Likely to go out in 30 days</Heading>
      <Panel className="divide-y divide-[var(--line)]">{c.out.map((o) => <div key={o.label}>{row(o.label, o.amount)}</div>)}{row('Total', c.out_total, true)}</Panel>
      <p className="text-[13px] text-[var(--ink-text-muted)] mt-3">“Money now” comes from your accounts, so it is only right if you record your expenses, and your opening money, in Finance.</p>
    </div>
  )
}
