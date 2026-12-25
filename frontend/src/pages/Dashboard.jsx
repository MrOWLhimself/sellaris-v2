import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { get, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtTime, naira, today } from '@/lib/format'
import { loadSales } from '@/lib/sales'
import { Button } from '@/components/ui/Button'
import { MetricCard } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Lines } from '@/pages/Insights'
import { RunningTotalStrip } from '@/components/ui/RunningTotalStrip'
import { STATUS } from '@/components/ReceiptSheet'
import { DataTable, ErrorText, Heading, Loading, Muted, useLoad } from '@/components/ui/Kit'

export default function Dashboard() {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const isFinance = can(staff, 'finance'); const sells = can(staff, 'sales') || isFinance; const stocks = can(staff, 'inventory')
  const { data, error, loading } = useLoad(async () => {
    const t = staff.tenant_id
    const [sales, open, low, recent] = await Promise.all([
      sells ? loadSales(t, today(), today(), '', isFinance) : [],
      sells ? get(supabase.from('orders').select('id').eq('tenant_id', t).in('status', ['open', 'sent_to_bar']).limit(1000)) : [],
      stocks || sells ? rpc('get_low_stock_items', { p_tenant_id: t }) : [],
      sells ? rpc('list_receipts', { p_tenant_id: t, p_branch_id: null, p_search: null, p_status: null, p_limit: 6, p_offset: 0 }) : [],
    ])
    return { total: sales.reduce((s, o) => s + o.total, 0), profit: sales.reduce((s, o) => s + o.net - o.cost, 0), count: sales.length, open: open.length, low, recent }
  }, [staff.tenant_id, isFinance, sells, stocks])
  const hour = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }))
  return (
    <>
      <div className="flex flex-wrap gap-3 items-start justify-between pb-5 mb-6 border-b border-[var(--line)]">
        <div>
          <h1 className="font-[var(--font-display)] text-[22px] font-medium">Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {staff.name}</h1>
          <p className="text-[13px] text-[var(--ink-text-muted)] mt-1">{staff.businessName}{staff.branchName ? `, ${staff.branchName}` : ''}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => navigate('/my-work')}>Clock in or out</Button>
          {can(staff, 'sales') && staff.enabledModules?.includes('pos') && <Button variant="primary" onClick={() => navigate('/pos')}>New sale</Button>}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : data && (
        <>
          {sells && <>
            <div className="mb-6"><RunningTotalStrip label="Sold today" value={naira(data.total)} /></div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-7">
              <MetricCard label="Sales today" value={data.count} accent />
              {isFinance && <MetricCard label="Gross profit today" value={naira(data.profit)} accent />}
              <MetricCard label="Open tickets" value={data.open} accent />
              <MetricCard label="Items running low" value={data.low.length} accent />
            </div>
            {isFinance && <Briefing tenantId={staff.tenant_id} />}
            <Heading>Latest sales</Heading>
            <DataTable rows={data.recent} onRow={() => navigate('/receipts')} empty="No sales yet. Make your first one at the till." columns={[
              { label: 'Receipt', get: (r) => <>#{r.receipt_no}{r.table_label && <Muted> {r.table_label}</Muted>}</> }, { label: 'Time', get: (r) => fmtTime(r.opened_at) },
              { label: 'Status', get: (r) => <Badge tone={STATUS[r.status]?.[1]}>{STATUS[r.status]?.[0] || r.status}</Badge> }, { label: 'Total', right: true, get: (r) => naira(r.total) },
            ]} />
          </>}
          {data.low.length > 0 && <div className="mt-7"><Heading>Running low</Heading>
            <DataTable rows={data.low.slice(0, 8)} empty="" columns={[{ label: 'Item', get: (l) => l.item_name }, { label: 'Store', get: (l) => l.branch_name }, { label: 'Left', right: true, get: (l) => Number(l.stock) }]} /></div>}
          {!sells && !stocks && <p className="text-[13px] text-[var(--ink-text-muted)]">Use My work to clock in, ask for leave and see your payslips.</p>}
        </>
      )}
    </>
  )
}

function Briefing({ tenantId }) {
  const { data } = useLoad(() => rpc('insights', { p_tenant_id: tenantId }), [tenantId])
  const lines = data ? [...data.brief, ...data.unusual].slice(0, 5) : []
  if (!lines.length) return null
  return <div className="mb-7"><Heading>What to know today</Heading><Lines lines={lines} /></div>
}
