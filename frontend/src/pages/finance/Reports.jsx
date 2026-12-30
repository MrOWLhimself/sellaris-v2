import { useState } from 'react'
import { Outlet, useOutletContext } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { downloadCsv, fmtDate, naira } from '@/lib/format'
import { lagosDay, loadPayments, loadRefunds, loadSales } from '@/lib/sales'
import { lockedBy } from '@/lib/plans'
import { HistoryNote } from '@/components/PlanGate'
import { DateRangePicker, daysAgo } from '@/components/ui/DateRangePicker'
import { Button } from '@/components/ui/Button'
import { MetricCard } from '@/components/ui/Card'
import { DataTable, ErrorText, Loading, Tabs, useLoad } from '@/components/ui/Kit'

const tabs = [
  { to: '/finance/reports', label: 'Sales by day', end: true }, { to: '/finance/reports/by-item', label: 'By item' }, { to: '/finance/reports/by-category', label: 'By category' },
  { to: '/finance/reports/by-employee', label: 'By employee' }, { to: '/finance/reports/by-payment-type', label: 'By payment type' }, { to: '/finance/reports/discounts', label: 'Discounts' }, { to: '/finance/reports/taxes', label: 'VAT' }, { to: '/finance/reports/by-store', label: 'Profit by store' },
]
const METHODS = { pos: 'POS', loyalty: 'Points', online: 'Online', wallet: 'Wallet', 'gift card': 'Gift card' }

// Holds the dates, so they stay the same from one report to the next.
export default function Reports() {
  const { staff } = useAuth()
  const min = lockedBy(staff, 'history') ? daysAgo(29) : undefined
  const [from, setFrom] = useState(daysAgo(29))
  const [to, setTo] = useState(daysAgo(0))
  return (
    <div>
      <Tabs tabs={tabs} />
      <DateRangePicker from={from} to={to} min={min} onFromChange={(v) => v && (!min || v >= min) && setFrom(v)} onToChange={(v) => v && (!min || v >= min) && setTo(v)} />
      {min && <HistoryNote />}
      <Outlet context={{ from, to }} />
    </div>
  )
}

function group(rows, key, values) {
  const m = new Map()
  for (const r of rows) {
    const k = key(r)
    if (!m.has(k)) m.set(k, { name: k, count: 0, qty: 0, sales: 0, cost: 0, discount: 0, vat: 0, refunds: 0 })
    const g = m.get(k); g.count++
    for (const [f, v] of Object.entries(values(r))) g[f] += Number(v)
  }
  return [...m.values()].sort((a, b) => b.sales - a.sales)
}
// Each line carries its share of the sale's discount, so items add up to what was sold.
const linesOf = (sales) => sales.flatMap((o) => o.order_items.map((l) => {
  const full = l.qty * l.unit_price
  return { name: l.items?.name || 'Removed item', category: l.items?.categories?.name || 'No category', qty: l.qty * (l.unit_size || 1), sales: o.subtotal ? full * (o.net / o.subtotal) : 0, cost: l.qty * (l.unit_cost || 0) }
}))
const text = (label, get) => ({ label, get, csv: get })
const money = (label, get) => ({ label, right: true, get: (r) => naira(get(r)), csv: (r) => Math.round(get(r) * 100) / 100, sum: get })

function Report({ name, load, note, columns, cards, empty = 'No sales in these dates.' }) {
  const { staff } = useAuth()
  const { from, to } = useOutletContext()
  const { data, error, loading } = useLoad(() => load(staff.tenant_id, from, to), [staff.tenant_id, from, to])
  if (loading) return <Loading />
  const rows = data || []
  return (
    <div>
      <ErrorText>{error}</ErrorText>
      {cards && <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">{cards(rows).map(([label, v]) => <MetricCard key={label} label={label} value={v} />)}</div>}
      <DataTable rows={rows} empty={empty} columns={columns} foot={rows.length > 1 && columns.some((c) => c.sum) ? columns.map((c, i) => (i === 0 ? 'Total' : c.sum ? naira(total(rows, c.sum)) : '')) : undefined} />
      {note && <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-3">{note}</p>}
      {rows.length > 0 && <Button className="mt-4" onClick={() => downloadCsv(`${name}-${from}-to-${to}.csv`, columns.map((c) => c.label), rows.map((r) => columns.map((c) => c.csv(r))))}>Download</Button>}
    </div>
  )
}
const total = (rows, f) => rows.reduce((s, r) => s + f(r), 0)

export const ByDay = () => <Report name="sales" note="Refunds are listed but not taken off the profit here. For profit after refunds and running costs, open Accounts." load={async (t, a, b) => {
  const [sales, refunds] = await Promise.all([loadSales(t, a, b), loadRefunds(t, a, b)])
  return group([...sales.map((o) => ({ day: lagosDay(o.at), sales: o.subtotal, discount: o.discount, vat: o.vat, cost: o.cost, one: 1 })), ...refunds.map((r) => ({ day: lagosDay(r.created_at), refunds: r.amount }))],
    (r) => r.day, (r) => ({ sales: r.sales || 0, discount: r.discount || 0, vat: r.vat || 0, cost: r.cost || 0, refunds: r.refunds || 0, qty: r.one || 0 })).sort((x, y) => (x.name < y.name ? 1 : -1))
}} cards={(rows) => { const net = total(rows, (r) => r.sales - r.discount); const n = total(rows, (r) => r.qty); return [['Sales before VAT', naira(net)], ['Number of sales', n], ['Average sale', naira(n ? net / n : 0)], ['Profit before running costs', naira(net - total(rows, (r) => r.cost))]] }}
  columns={[text('Day', (r) => fmtDate(r.name)), { ...text('Sales made', (r) => r.qty), right: true }, money('Before discount', (r) => r.sales), money('Discounts', (r) => r.discount), money('VAT', (r) => r.vat), money('Refunds, VAT included', (r) => r.refunds), money('Cost of goods', (r) => r.cost), money('Gross profit', (r) => r.sales - r.discount - r.cost)]} />

const lineCols = (label) => [text(label, (r) => r.name), { ...text('Quantity', (r) => Math.round(r.qty * 1000) / 1000), right: true }, money('Sales', (r) => r.sales), money('Cost', (r) => r.cost), money('Gross profit', (r) => r.sales - r.cost)]
const lineValues = (l) => ({ qty: l.qty, sales: l.sales, cost: l.cost })
export const ByItem = () => <Report name="sales-by-item" note="Refunds and returned goods are not taken off here. For profit after refunds, open Accounts." load={async (t, a, b) => group(linesOf(await loadSales(t, a, b)), (l) => l.name, lineValues)} columns={lineCols('Item')} />
export const ByCategory = () => <Report name="sales-by-category" note="Refunds and returned goods are not taken off here. For profit after refunds, open Accounts." load={async (t, a, b) => group(linesOf(await loadSales(t, a, b)), (l) => l.category, lineValues)} columns={lineCols('Category')} />
export const ByEmployee = () => <Report name="sales-by-employee" note="Refunds and returned goods are not taken off here. For profit after refunds, open Accounts." load={async (t, a, b) => group(await loadSales(t, a, b, ', staff:staff!orders_opened_by_fkey(name)'), (o) => o.staff?.name || 'Unknown', (o) => ({ sales: o.net, discount: o.discount }))}
  columns={[text('Employee', (r) => r.name), { ...text('Sales made', (r) => r.count), right: true }, money('Discounts given', (r) => r.discount), money('Sales', (r) => r.sales)]} />
export const ByPaymentType = () => <Report name="payments" empty="No confirmed payments in these dates." load={async (t, a, b) => group(await loadPayments(t, a, b), (p) => p.method, (p) => ({ sales: p.amount }))}
  columns={[text('Paid by', (r) => METHODS[r.name] || r.name[0].toUpperCase() + r.name.slice(1)), { ...text('Payments', (r) => r.count), right: true }, money('Amount', (r) => r.sales)]} />
export const Discounts = () => <Report name="discounts" empty="No discounts in these dates." load={async (t, a, b) => (await loadSales(t, a, b, ', staff:staff!orders_opened_by_fkey(name)')).filter((o) => o.discount > 0)}
  columns={[text('Receipt', (o) => `#${o.receipt_no}`), text('Day', (o) => fmtDate(o.at)), text('Employee', (o) => o.staff?.name || ''), text('Reason', (o) => o.discount_reason || 'None given'), money('Before discount', (o) => o.subtotal), money('Discount', (o) => o.discount)]} />
export const Vat = () => <Report name="vat" load={async (t, a, b) => group(await loadSales(t, a, b), (o) => String(Number(o.vat_rate || 0)), (o) => ({ sales: o.net, vat: o.vat }))}
  columns={[text('VAT rate', (r) => `${Math.round(r.name * 10000) / 100}%`), money('Sales before VAT', (r) => r.sales), money('VAT charged', (r) => r.vat)]} />

export function ByStore() {
  const { staff } = useAuth()
  const { from, to } = useOutletContext()
  const { data, error, loading } = useLoad(() => rpc('store_profit', { p_tenant_id: staff.tenant_id, p_from: from, p_to: to }), [staff.tenant_id, from, to])
  if (loading) return <Loading />
  const sum = (k) => (data || []).reduce((s, r) => s + Number(r[k]), 0)
  return (
    <>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={data || []} empty="Nothing recorded in these dates." columns={[
        { label: 'Store', get: (r) => r.store }, { label: 'Sales, less VAT and refunds', right: true, get: (r) => naira(r.sales) }, { label: 'Cost of goods', right: true, get: (r) => naira(r.goods) }, { label: 'Running costs', right: true, get: (r) => naira(r.costs) }, { label: 'Profit', right: true, get: (r) => naira(r.profit) },
      ]} foot={['Total', naira(sum('sales')), naira(sum('goods')), naira(sum('costs')), naira(sum('profit'))]} />
      <p className="text-[13px] text-[var(--ink-text-muted)] mt-3">Wages and other costs not tied to one store are under “Shared by all stores”.</p>
    </>
  )
}
