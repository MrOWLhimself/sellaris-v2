import { Link, useNavigate } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtDate, naira } from '@/lib/format'
import { MetricCard } from '@/components/ui/Card'
import { DataTable, ErrorText, Heading, Loading, PageIntro, Panel, useLoad } from '@/components/ui/Kit'
import { StateBadge } from './shared'

export default function Overview() {
  const go = useNavigate()
  const { data, error, loading } = useLoad(async () => {
    const [stats, businesses] = await Promise.all([rpc('admin_overview'), rpc('admin_businesses')])
    return { stats, businesses }
  }, [])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const { stats: s, businesses } = data
  const quiet = (b) => !b.last_sale || Date.now() - new Date(b.last_sale) > 14 * 86400000
  const attention = businesses.map((b) => ({ ...b, why: b.state === 'paused' ? `Paused: ${b.paused_reason}` : b.state === 'grace' ? 'Payment is due' : b.state === 'ended' ? 'Access has ended' : !b.email ? 'No owner login' : quiet(b) ? (b.last_sale ? `No sale since ${fmtDate(b.last_sale)}` : 'Has not made a sale yet') : null })).filter((b) => b.why)
  return (
    <>
      <PageIntro title="Overview">Everything happening on Sellaris, across all businesses.</PageIntro>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 mb-8">
        <MetricCard label="Businesses" value={s.businesses} />
        <MetricCard label="Joined this month" value={s.new_this_month} />
        <MetricCard label="Made a sale in the last 30 days" value={s.active_30d} />
        <MetricCard label="Taken by businesses this month" value={naira(s.taken_month)} />
        <MetricCard label="Paid to Sellaris this month" value={naira(s.income_month)} />
        <MetricCard label="App problems in the last 7 days" value={s.errors_7d} />
      </div>
      {!s.enforce && <Panel className="p-4 text-[13px] mb-8">Charging is off, so every business uses Sellaris free. <Link to="/plans" className="text-[var(--violet)] underline">Change this in Plans and payments</Link></Panel>}
      <Heading>Needs your attention</Heading>
      <DataTable rows={attention} onRow={(b) => go(`/businesses/${b.id}`)} empty="Nothing right now. Every business is selling and up to date." columns={[
        { label: 'Business', get: (b) => b.name }, { label: 'Why', get: (b) => b.why }, { label: 'Status', get: (b) => <StateBadge state={b.state} /> }, { label: 'Owner', get: (b) => b.email || '—' }]} />
    </>
  )
}
