import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { addDays, daysBetween, downloadCsv, fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { Change } from '@/components/ui/Change'
import { LineChart } from '@/components/ui/LineChart'
import { DataTable, ErrorText, Field, Loading, Panel, useLoad } from '@/components/ui/Kit'

const CARDS = [['gross', 'Gross sales', true], ['refund', 'Refunds', false], ['discount', 'Discounts', false], ['net', 'Net sales', true], ['profit', 'Gross profit', true]]
const TIMES = [['0-24', 'All day'], ['6-12', 'Morning, 6 am to 12 pm'], ['12-17', 'Afternoon, 12 pm to 5 pm'], ['17-24', 'Evening, 5 pm to 12 am'], ['0-6', 'Night, 12 am to 6 am'], ['own', 'Choose the hours']]
const hourName = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`
const dayMonth = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const span = (a, b) => (a === b ? fmtDate(a) : `${dayMonth(a)} to ${fmtDate(b)}`)
const BY = { hour: 'Hours of the day', day: 'Days', week: 'Weeks', month: 'Months' }

export default function SalesSummary() {
  const { staff } = useAuth()
  const { from, to } = useOutletContext()
  const [who, setWho] = useState('')
  const [store, setStore] = useState('')
  const [time, setTime] = useState('0-24')
  const [own, setOwn] = useState([18, 2])
  const [by, setBy] = useState('')
  const [card, setCard] = useState('net')
  const days = daysBetween(from, to) + 1
  // One day is best read by the hour, a year by the month.
  const fits = { hour: true, day: days > 1 && days <= 92, week: days > 13, month: days > 45 }
  const view = by && fits[by] ? by : days === 1 ? 'hour' : days <= 45 ? 'day' : days <= 182 ? 'week' : 'month'
  const [h1, h2] = time === 'own' ? own : time.split('-').map(Number)
  const { data, error, loading } = useLoad(async () => {
    if (from > to) throw new Error('The first day must come before the last day.')
    // A late-night end such as 12 am is hour 24.
    return { ...(await rpc('sales_summary', { p_tenant_id: staff.tenant_id, p_from: from, p_to: to, p_by: view, p_branch_id: store || null, p_staff_id: who || null, p_hour_from: h1, p_hour_to: h2 || 24 })), view }
  }, [staff.tenant_id, from, to, view, store, who, h1, h2])
  if (loading) return <Loading />
  const pick = 'w-full sm:w-auto sm:min-w-[160px]'
  const filters = (
    <div className="flex flex-wrap items-end gap-3 mb-6">
      <Field label="Employee" className={pick}><Select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{(data?.people || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      {(data?.stores.length > 1 || store) && <Field label="Store" className={pick}><Select value={store} onChange={(e) => setStore(e.target.value)}><option value="">All stores</option>{(data?.stores || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>}
      <Field label="Time of day" className={pick}><Select value={time} onChange={(e) => setTime(e.target.value)}>{TIMES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Select></Field>
      {time === 'own' && [['From hour', 0], ['To hour', 1]].map(([label, i]) => <Field key={label} label={label}><Select value={own[i]} onChange={(e) => setOwn(own.map((x, j) => (j === i ? Number(e.target.value) : x)))}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourName(h)}</option>)}</Select></Field>)}
      <Field label="Show by" className={pick}><Select value={view} onChange={(e) => setBy(e.target.value)}>{Object.keys(BY).filter((k) => fits[k]).map((k) => <option key={k} value={k}>{BY[k]}</option>)}</Select></Field>
    </div>
  )
  if (!data) return <>{filters}<ErrorText>{error}</ErrorText></>
  const { now, before, view: shown } = data
  const byHour = shown === 'hour'
  const name = (r) => (byHour ? `${hourName(r.hour)} to ${hourName(r.hour + 1)}` : shown === 'month' ? new Date(`${r.from}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : span(r.from, r.to))
  const oneDay = from === to
  const hourNow = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Lagos' })) % 24
  const later = (r) => (byHour ? from === today() && r.hour > hourNow : r.from > today())
  const inTime = (r) => !byHour || (h1 < (h2 || 24) ? r.hour >= h1 && r.hour < (h2 || 24) : h1 === h2 || r.hour >= h1 || r.hour < h2)
  const points = data.rows.filter(inTime).map((r) => ({
    label: byHour ? hourName(r.hour) : shown === 'month' ? new Date(`${r.from}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) : dayMonth(r.from),
    long: byHour && oneDay ? `${name(r)}, ${dayMonth(from)}` : name(r), now: later(r) ? null : Number(r[card]), before: before && !later(r) ? Number(r.before[card]) : null,
    beforeLabel: byHour ? (oneDay ? `${name(r)}, ${dayMonth(data.before_from)}` : 'In the days before') : span(addDays(r.from, -days), addDays(r.to, -days)),
  }))
  if (byHour && h1 > h2 && h2) points.push(...points.splice(0, h2)) // an evening that runs past midnight reads from its first hour
  const rows = data.rows.filter((r) => (byHour ? r.sold || Number(r.refund) : !later(r)))
  if (!byHour) rows.reverse()
  const cols = [['Sales made', (r) => r.sold, true], ['Gross sales', (r) => r.gross], ['Refunds', (r) => r.refund], ['Discounts', (r) => r.discount], ['Net sales', (r) => r.net], ['VAT', (r) => r.vat], ['Cost of goods', (r) => r.cost], ['Gross profit', (r) => r.profit]]
  const title = CARDS.find(([k]) => k === card)[1]
  const quiet = !now.sold && !Number(now.refund) && !before?.sold
  return (
    <div>
      {filters}
      <ErrorText>{error}</ErrorText>
      <p className="text-[14.5px] text-[var(--ink-text-muted)] mb-3">{before ? `Compared with ${span(data.before_from, data.before_to)}, the ${days === 1 ? 'day' : `${days} days`} before${data.so_far ? ', up to this time of day' : ''}.` : 'The Free plan keeps 30 days, so there is nothing to compare these days with. Choose fewer days to see it.'}</p>
      <div role="group" aria-label="What the chart shows" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-5">{CARDS.map(([k, label, good]) => (
        <button key={k} type="button" aria-pressed={card === k} onClick={() => setCard(k)} className={`panel text-left p-4 md:p-5 transition-colors ${card === k ? 'border-[var(--brand)]! ring-1 ring-[var(--brand)]' : 'hover:bg-[var(--surface-2)]'} ${k === 'profit' ? 'max-md:col-span-2' : ''}`}>
          <span className="block text-[14px] text-[var(--ink-text-muted)]">{label}</span><span className="block font-display text-[23px] md:text-[27px] font-semibold leading-tight tracking-[-0.03em] mt-1.5 mb-1 break-words">{naira(now[k])}</span>{before && <Change now={now[k]} before={before[k]} good={good} />}</button>))}</div>
      <Panel className="p-4 md:p-6 mb-6">
        <h2 className="font-display text-[21px] font-semibold leading-tight">{title}</h2>
        <p className="text-[14.5px] text-[var(--ink-text-muted)] mt-1 mb-4">{now.sold} sale{now.sold === 1 ? '' : 's'}{now.sold > 0 && `, ${naira(Math.round(now.net / now.sold))} each on average`}</p>
        {quiet ? <p className="text-[14.5px] text-[var(--ink-text-muted)] py-8">No sales in these dates.</p> : points.length > 1 ? <LineChart key={shown} points={points} title={title} names={[byHour && oneDay ? fmtDate(from) : span(from, to), before && span(data.before_from, data.before_to)]} format={naira} /> : <p className="text-[14.5px] text-[var(--ink-text-muted)]">Choose more days or hours to see a line.</p>}
      </Panel>
      <DataTable rows={rows} empty="No sales in these dates." columns={[{ label: byHour ? 'Hour' : { day: 'Day', week: 'Week', month: 'Month' }[shown], get: name }, ...cols.map(([label, get, count]) => ({ label, right: true, get: (r) => (count ? get(r) : naira(get(r))) }))]}
        foot={rows.length > 1 ? ['Total', ...cols.map(([, get, count]) => (count ? get(now) : naira(get(now))))] : undefined} />
      <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-3 max-w-[760px]">Gross sales is before discounts and VAT. Net sales is what is left after discounts and refunds. Gross profit also takes off what the goods cost you. For profit after rent, salaries and other costs, open Accounts. A refund counts on the day it was given{who && ', against the person who made the sale'}.</p>
      {rows.length > 0 && <Button className="mt-4" onClick={() => downloadCsv(`sales-summary-${from}-to-${to}.csv`, [byHour ? 'Hour' : 'Dates', ...cols.map(([l]) => l)], rows.map((r) => [name(r), ...cols.map(([, get]) => Math.round(get(r) * 100) / 100)]))}>Download</Button>}
    </div>
  )
}
