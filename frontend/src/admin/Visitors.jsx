import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtTime } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Change } from '@/components/ui/Change'
import { LineChart } from '@/components/ui/LineChart'
import { DataTable, ErrorText, Heading, Loading, PageIntro, Panel, useLoad } from '@/components/ui/Kit'
import { actionName, AREAS, kindName, pageName } from './visits'

const num = (n) => Number(n || 0).toLocaleString('en-NG')
const time = (s) => (!s ? '—' : s < 60 ? `${s} sec` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} sec` : ''}`.trim() : `${Math.floor(s / 3600)} hr ${Math.round((s % 3600) / 60)} min`)
const PERIODS = [[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '1 year']]
const day = (d, o) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-NG', { timeZone: 'UTC', ...o })
const country = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c) } catch { return c } }

export default function Visitors() {
  const [days, setDays] = useState(30)
  const [area, setArea] = useState('')
  const { data: d, error, loading } = useLoad(() => rpc('admin_traffic', { p_days: days, p_area: area || null }), [days, area])
  const [tab, setTab] = useState('seen')
  return (
    <>
      <PageIntro title="Visitors">Who comes to the website, the app and your businesses’ own websites, and what they do there. Your own visits as admin are left out.</PageIntro>
      <div className="flex flex-wrap gap-3 mb-6">
        <Choice label="Period" value={days} onChange={setDays} options={PERIODS} />
        <Choice label="Where" value={area} onChange={setArea} options={[['', 'Everywhere'], ...Object.entries(AREAS)]} />
      </div>
      {loading && !d ? <Loading /> : !d ? <ErrorText>{error}</ErrorText> : <Report d={d} area={area} tab={tab} setTab={setTab} old={loading} />}
    </>
  )
}

function Choice({ label, value, onChange, options }) {
  return (
    <div role="group" aria-label={label} className="panel p-1 flex max-w-full overflow-x-auto">
      {options.map(([v, name]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={`h-10 px-3.5 rounded-[var(--radius-sm)] text-[14.5px] whitespace-nowrap ${value === v ? 'bg-[var(--night)] text-white font-semibold' : 'text-[var(--ink-text-muted)] hover:bg-[var(--surface-2)]'}`}>{name}</button>)}
    </div>
  )
}

function Report({ d, area, tab, setTab, old }) {
  if (!d.now.views && !d.now.actions) return <Panel className="p-6 text-[15px] text-[var(--ink-text-muted)]">Nobody has been counted in this period yet. Counting starts when the new website and app files are uploaded.</Panel>
  const points = d.days_list.map((x) => ({ label: day(x.day, { day: 'numeric', month: 'short' }), long: day(x.day, { weekday: 'long', day: 'numeric', month: 'long' }), now: x.visitors }))
  const TABS = { seen: 'Pages and clicks', came: 'Where they came from', did: 'What they did', live: 'Live' }
  return (
    <div className={old ? 'opacity-60 transition-opacity' : ''}>
      <Panel className="p-5 md:p-7 mb-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 mb-6">
          <div>
            <h2 className="text-[15px] text-[var(--ink-text-muted)] mb-1.5">{d.days === 1 ? 'Visitors today' : 'Visitors'}</h2>
            <div className="font-display text-[44px] md:text-[54px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{num(d.now.visitors)}</div>
            <div className="mt-2.5"><Change now={d.now.visitors} before={d.before.visitors} /> <span className="text-[14px] text-[var(--ink-text-muted)]">against the {d.days === 1 ? 'same time yesterday' : `${d.days} days before`}</span></div>
          </div>
          <dl className="flex flex-wrap gap-x-9 gap-y-4">
            {[['Pages opened', num(d.now.views), d.before.views, d.now.views], ['Clicks', num(d.now.clicks), d.before.clicks, d.now.clicks], ['Things done', num(d.now.actions), d.before.actions, d.now.actions], ['Time each', time(d.now.secs)], ['Here now', num(d.here)]].map(([k, v, before, now]) => (
              <div key={k}><dt className="text-[14px] text-[var(--ink-text-muted)]">{k}</dt><dd className="font-display text-[24px] font-semibold tabular-nums mt-0.5">{v}</dd>{before !== undefined && <Change now={now} before={before} />}</div>
            ))}
          </dl>
        </div>
        {d.days > 1 && <LineChart points={points} names={['Visitors', '']} format={(v) => `${num(v)} ${v === 1 ? 'visitor' : 'visitors'}`} title="Visitors each day" />}
        <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-4">A person who comes back on another day, or on another phone, is counted again. We cannot tell who anyone is.</p>
      </Panel>

      {!area && <Steps steps={d.steps} />}

      <div role="tablist" aria-label="Details" className="flex gap-1 mt-9 mb-5 overflow-x-auto border-b border-[var(--line)]">
        {Object.entries(TABS).map(([k, name]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-12 px-3.5 text-[15px] whitespace-nowrap border-b-2 -mb-px ${tab === k ? 'border-[var(--brand)] font-semibold' : 'border-transparent text-[var(--ink-text-muted)]'}`}>{name}</button>)}
      </div>
      {tab === 'seen' && <>
        <Heading>Pages</Heading>
        <DataTable rows={d.pages} empty="No pages opened." columns={[{ label: 'Page', get: (x) => <Where area={x.area} path={x.path} /> }, { label: 'Opened', right: true, get: (x) => num(x.views) }, { label: 'Visitors', right: true, get: (x) => num(x.visitors) }, { label: 'Time each', right: true, get: (x) => time(x.secs) }]} />
        <Heading className="mt-8">Clicks</Heading>
        <DataTable rows={d.clicks} empty="No clicks in this period." columns={[{ label: 'Clicked', get: (x) => x.name }, { label: 'On page', get: (x) => pageName(x.path, 'site') }, { label: 'Times', right: true, get: (x) => num(x.n) }, { label: 'Visitors', right: true, get: (x) => num(x.visitors) }]} />
      </>}
      {tab === 'came' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Bars title="Came from" rows={d.sources} />
          <Bars title="Campaigns" rows={d.campaigns} empty="No campaign links yet. Add ?utm_source=facebook&utm_campaign=name to the end of a link in an advert, and it is counted here." />
          <Bars title="Device" rows={d.devices} />
          <Bars title="Phone or computer type" rows={d.systems} />
          <Bars title="Browser" rows={d.browsers} />
          <Bars title="Country" rows={d.countries.map((c) => ({ ...c, name: country(c.name) }))} empty="Countries are not known yet." />
        </div>
      )}
      {tab === 'did' && <>
        <Heading>Things people did</Heading>
        <DataTable rows={d.actions} empty="Nothing done in this period." columns={[{ label: 'Action', get: (x) => actionName(x.name) }, { label: 'Times', right: true, get: (x) => num(x.n) }, { label: 'Businesses', right: true, get: (x) => num(x.businesses) }]} />
        <Heading className="mt-8">Businesses using the app</Heading>
        <DataTable rows={d.businesses} empty="No business used the app in this period." columns={[{ label: 'Business', get: (x) => <Link to={`/businesses/${x.id}`} className="font-semibold underline underline-offset-4">{x.name}</Link> }, { label: 'Things done', right: true, get: (x) => num(x.actions) }, { label: 'Pages opened', right: true, get: (x) => num(x.views) }, { label: 'Days used', right: true, get: (x) => num(x.days) }, { label: 'Last used', get: (x) => fmtTime(x.last_at) }]} />
        <Heading className="mt-8">Visits to businesses’ websites</Heading>
        <DataTable rows={d.shops} empty="No visits to a business’s website in this period." columns={[{ label: 'Business', get: (x) => <Link to={`/businesses/${x.id}`} className="font-semibold underline underline-offset-4">{x.name}</Link> }, { label: 'Pages opened', right: true, get: (x) => num(x.views) }, { label: 'Visitors', right: true, get: (x) => num(x.visitors) }]} />
        <Heading className="mt-8">Problems people met</Heading>
        <DataTable rows={d.problems} empty="No problems in this period." columns={[{ label: 'Problem', get: (x) => x.name }, { label: 'Page', get: (x) => pageName(x.path, 'app') }, { label: 'Times', right: true, get: (x) => num(x.n) }, { label: 'Last time', get: (x) => fmtTime(x.last_at) }]} />
      </>}
      {tab === 'live' && <Live area={area} />}
    </div>
  )
}

const Where = ({ area, path }) => <><span className="font-semibold">{pageName(path, area)}</span><span className="block text-[13px] text-[var(--ink-text-muted)] break-all">{AREAS[area]}{area === 'site' ? `, ${path}` : ''}</span></>

// From a first visit to an open business: how many people got to each step.
function Steps({ steps }) {
  const top = Math.max(1, ...steps.map((s) => s.n))
  return (
    <Panel className="p-5 md:p-7">
      <Heading>From visitor to customer</Heading>
      <ol className="mt-4 grid gap-4">
        {steps.map((s, i) => (
          <li key={s.name} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[15px]">
            <span>{s.name}</span><span className="tabular-nums"><b className="font-semibold">{num(s.n)}</b>{i > 0 && steps[i - 1].n > 0 && <span className="text-[var(--ink-text-muted)]"> ({Math.min(100, Math.round((s.n / steps[i - 1].n) * 100))}% of the step before)</span>}</span>
            <span className="col-span-2 h-2.5 rounded-[4px] bg-[var(--surface-2)]" aria-hidden="true"><span className="block h-full rounded-[4px] bg-[#059669]" style={{ width: `${(s.n / top) * 100}%` }} /></span>
          </li>
        ))}
      </ol>
      <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-5">Steps are matched only when a person does them on the same day and phone, so read them as a guide.</p>
    </Panel>
  )
}

function Bars({ title, rows, empty = 'Nothing in this period.' }) {
  const sum = rows.reduce((s, r) => s + r.n, 0); const top = Math.max(1, ...rows.map((r) => r.n))
  return (
    <Panel className="p-5 md:p-6">
      <h3 className="font-display text-[18px] font-semibold mb-4">{title}</h3>
      {!rows.length && <p className="text-[14.5px] text-[var(--ink-text-muted)] break-words">{empty}</p>}
      <ul className="grid gap-3.5">
        {rows.map((r) => (
          <li key={r.name} title={`${r.name}: ${num(r.n)} visitors, ${Math.round((r.n / sum) * 100)}%`} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[14.5px]">
            <span className="min-w-0 break-words">{r.name}</span><span className="tabular-nums"><b className="font-semibold">{num(r.n)}</b> <span className="text-[var(--ink-text-muted)]">{Math.round((r.n / sum) * 100)}%</span></span>
            <span className="col-span-2 h-2 rounded-[4px] bg-[var(--surface-2)]" aria-hidden="true"><span className="block h-full rounded-[4px] bg-[#059669]" style={{ width: `${(r.n / top) * 100}%` }} /></span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function Live({ area }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [more, setMore] = useState(true)
  useEffect(() => {
    let on = true
    const read = () => rpc('admin_traffic_live', { p_area: area || null }).then((r) => { if (!on) return; setError(''); setRows((was) => [...r, ...(was || []).filter((x) => !r.some((y) => y.id === x.id) && x.id < (r.at(-1)?.id ?? 0))]) }, (e) => on && setError(e.message))
    setRows(null); setMore(true); read()
    const t = setInterval(() => document.visibilityState === 'visible' && read(), 10000)
    return () => { on = false; clearInterval(t) }
  }, [area])
  async function older() { const r = await rpc('admin_traffic_live', { p_area: area || null, p_before: rows.at(-1).id }).catch((e) => { setError(e.message); return null }); if (!r) return; setRows((was) => [...was, ...r]); if (r.length < 60) setMore(false) }
  if (!rows) return error ? <ErrorText>{error}</ErrorText> : <Loading />
  return (
    <>
      <p className="text-[14.5px] text-[var(--ink-text-muted)] mb-3">Every page, click and action as it happens. This list updates by itself.</p>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={rows} empty="Nothing yet." columns={[
        { label: 'When', get: (x) => fmtTime(x.at) }, { label: 'Visitor', get: (x) => <><span>Visitor {x.visitor}</span><span className="block text-[13px] text-[var(--ink-text-muted)]">{[x.device, x.system, x.country && country(x.country)].filter(Boolean).join(', ')}</span></> },
        { label: 'What happened', get: (x) => <><span className="font-semibold">{kindName(x)}</span>{x.source && <span className="block text-[13px] text-[var(--ink-text-muted)]">Came from {x.source}</span>}</> }, { label: 'Where', get: (x) => <>{x.kind === 'view' ? AREAS[x.area] : `${pageName(x.path, x.area)}, ${AREAS[x.area].toLowerCase()}`}{x.business && <span className="block text-[13px] text-[var(--ink-text-muted)]">{x.business}</span>}</> }]} />
      {rows.length >= 60 && more && <Button className="mt-4" onClick={older}>Show older</Button>}
    </>
  )
}
