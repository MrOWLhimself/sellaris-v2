import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime, naira } from '@/lib/format'
import { DataTable, ErrorText, Loading, Muted, PageIntro, useLoad } from '@/components/ui/Kit'

const WHAT = { price_changed: 'Price changed', expense_changed: 'Expense changed', expense_deleted: 'Expense deleted', asset_deleted: 'Equipment deleted', payroll_approved: 'Payroll approved', payroll_paid: 'Payroll marked paid', payroll_draft: 'Payroll reopened', setting_changed: 'Setting changed' }
const SETTING = { vat_rate: 'VAT', loyalty_points_percentage: 'Points customers earn', auto_confirm: 'Payments that confirm themselves', till_discount_limit: 'Discount cashiers may give', loyalty_point_value: 'What a point is worth', bank_transfer: 'Bank account shown to customers' }
function show(key, v) {
  if (v === null || v === undefined || v === '') return 'none'
  if (key === 'vat_rate') return `${Number((v * 100).toFixed(2))}%`
  if (key === 'loyalty_points_percentage' || key === 'till_discount_limit') return `${v}%`
  if (key === 'loyalty_point_value') return naira(v)
  if (Array.isArray(v)) return v.join(', ') || 'none'
  return typeof v === 'object' ? Object.values(v).filter(Boolean).join(', ') || 'none' : String(v)
}
function detail({ action, details: d }) {
  if (!d) return ''
  if (action === 'setting_changed') return `${show(d.name, d.from)} to ${show(d.name, d.to)}`
  if (d.to !== undefined) return d.from === d.to ? `${naira(d.to)}, date or details changed` : `${naira(d.from)} to ${naira(d.to)}`
  if (d.from !== undefined) return `${naira(d.from)}${d.day ? `, dated ${fmtDate(d.day)}` : ''}`
  return ''
}
export default function Changes() {
  const { staff } = useAuth()
  const { data, error, loading } = useLoad(() => rpc('money_log', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (loading) return <Loading />
  return (
    <div>
      <PageIntro>Changes to prices, expenses, payroll and money settings, and who made them. Nobody can edit or delete this list.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={data || []} empty="No changes yet. They show here from today." columns={[
        { label: 'When', get: (r) => fmtTime(r.at) },
        { label: 'What', get: (r) => <>{WHAT[r.action] || r.action}<Muted className="block">{r.action === 'setting_changed' ? SETTING[r.details.name] : r.details?.name || (r.details?.month && new Date(r.details.month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))}</Muted></> },
        { label: 'Change', get: detail }, { label: 'By', get: (r) => r.who || 'Sellaris' },
      ]} />
    </div>
  )
}
