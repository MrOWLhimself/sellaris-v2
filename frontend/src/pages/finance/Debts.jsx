import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { downloadCsv, naira, today, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { DataTable, ErrorText, Heading, Loading, PageIntro, useLoad } from '@/components/ui/Kit'

const AGES = [['not_due', 'Not due yet'], ['d30', '1 to 30 days late'], ['d60', '31 to 60'], ['d90', '61 to 90'], ['older', 'Over 90']]
export default function Debts() {
  const { staff } = useAuth()
  const { data, error, loading } = useLoad(() => rpc('debt_ageing', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (loading) return <Loading />
  const rows = data || []
  const table = (side, empty) => {
    const mine = rows.filter((r) => r.side === side); const sum = (k) => naira(mine.reduce((s, r) => s + Number(r[k]), 0))
    return <DataTable rows={mine} empty={empty} foot={mine.length ? ['Total', ...AGES.map(([k]) => sum(k)), sum('total'), ...(side === 'customer' ? [''] : [])] : null} columns={[
      { label: side === 'customer' ? 'Customer' : 'Supplier', get: (r) => r.who }, ...AGES.map(([k, label]) => ({ label, right: true, get: (r) => (Number(r[k]) ? naira(r[k]) : '—') })), { label: 'Total', right: true, get: (r) => naira(r.total) },
      ...(side === 'customer' ? [{ label: '', get: (r) => r.phone && <a className="text-[var(--violet)] whitespace-nowrap" target="_blank" rel="noreferrer" href={whatsappLink(r.phone, `Hello ${r.who}, a reminder that you owe ${staff.businessName} ${naira(r.total)}. Thank you.`)}>Remind them</a> }] : []),
    ]} />
  }
  return (
    <div>
      <PageIntro action={<Button disabled={!rows.length} onClick={() => downloadCsv(`who-owes-what-${today()}.csv`, ['Side', 'Name', ...AGES.map((a) => a[1]), 'Total'], rows.map((r) => [r.side, r.who, ...AGES.map(([k]) => Number(r[k])), Number(r.total)]))}>Download</Button>}>How much is owed and how late it is. Late means past the agreed date, or past the sale or delivery if no date was set.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <Heading>Customers owe you</Heading><div className="mb-8">{table('customer', 'No customer owes you money.')}</div>
      <Heading>You owe suppliers</Heading>{table('supplier', 'You do not owe any supplier.')}
    </div>
  )
}
