import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { downloadCsv, fmtDate, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Loading, Muted, PageIntro, useLoad } from '@/components/ui/Kit'
import { STATES, StateBadge, typeName } from './shared'

export default function Businesses() {
  const go = useNavigate()
  const { data, error, loading } = useLoad(() => rpc('admin_businesses'), [])
  const [q, setQ] = useState('')
  const [state, setState] = useState('')
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const rows = data.filter((b) => (!state || b.state === state) && [b.name, b.owner, b.email].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const csv = () => downloadCsv('sellaris-businesses.csv', ['Business', 'Type', 'Owner', 'Email', 'Status', 'Plan', 'Joined', 'Last sale', 'Sales in 30 days', 'Taken in 30 days'],
    rows.map((b) => [b.name, typeName(b.type), b.owner, b.email, STATES[b.state][0], b.plan, fmtDate(b.joined), fmtDate(b.last_sale), b.sales_30d, b.taken_30d]))
  return (
    <>
      <PageIntro title="Businesses" action={<Button onClick={csv}>Download list</Button>}>Open a business to see its people and payments, change its access, or pause it.</PageIntro>
      <div className="flex flex-wrap gap-3 mb-4">
        <Input aria-label="Search businesses" placeholder="Search by business, owner or email" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-[340px]" />
        <Select aria-label="Status" value={state} onChange={(e) => setState(e.target.value)} className="max-w-[180px]"><option value="">Every status</option>{Object.entries(STATES).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</Select>
      </div>
      <DataTable rows={rows} onRow={(b) => go(`/businesses/${b.id}`)} empty={data.length ? 'No business matches.' : 'No businesses yet.'} columns={[
        { label: 'Business', get: (b) => b.name }, { label: 'Owner', get: (b) => <>{b.owner || '—'}<Muted className="block">{b.email}</Muted></> }, { label: 'Status', get: (b) => <StateBadge state={b.state} /> },
        { label: 'Joined', get: (b) => fmtDate(b.joined) }, { label: 'Last sale', get: (b) => fmtDate(b.last_sale) }, { label: 'Sales, 30 days', right: true, get: (b) => b.sales_30d }, { label: 'Taken, 30 days', right: true, get: (b) => naira(b.taken_30d) }]} />
    </>
  )
}
