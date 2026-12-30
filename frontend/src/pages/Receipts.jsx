import { HistoryNote } from '@/components/PlanGate'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { naira, fmtTime } from '@/lib/format'
import { Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Loading, PageIntro, useLoad } from '@/components/ui/Kit'
import { ReceiptSheet, STATUS } from '@/components/ReceiptSheet'

const PAGE = 50
export default function Receipts() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const [params, setParams] = useSearchParams()
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState(null)
  const status = params.get('status') || ''
  const { data, error, loading, reload } = useLoad(() => rpc('list_receipts', {
    p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_search: search || null, p_status: status || null, p_limit: PAGE, p_offset: page * PAGE,
  }), [staff.tenant_id, activeBranchId, search, status, page])
  const rows = data || []

  return (
    <div>
      <PageIntro title="Receipts">Every sale in this store. Open one to reprint, send, split, refund or void it.</PageIntro>
      <form className="flex flex-wrap gap-2 mb-4" onSubmit={(e) => { e.preventDefault(); setPage(0); setSearch(typed) }}>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Receipt number, table, customer or phone" aria-label="Search receipts" className="max-w-[340px]" />
        <Button type="submit">Search</Button>
        <Select value={status} aria-label="Show" onChange={(e) => { setPage(0); setParams(e.target.value ? { status: e.target.value } : {}) }} className="w-auto">
          <option value="">All receipts</option><option value="open">Open</option><option value="on_account">On account</option><option value="settled">Paid</option><option value="voided">Voided</option>
        </Select>
      </form>
      <HistoryNote />
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : (
        <DataTable rows={rows} onRow={(r) => setOpenId(r.id)} empty="No receipts match." columns={[
          { label: 'Receipt', get: (r) => r.receipt_no },
          { label: 'For', get: (r) => r.table_label || r.customer || 'Sale' },
          { label: 'When', get: (r) => fmtTime(r.opened_at) },
          { label: 'Staff', get: (r) => r.staff },
          { label: 'Status', get: (r) => <Badge tone={STATUS[r.status]?.[1]}>{Number(r.pending) > 0 && r.status !== 'settled' ? 'To confirm' : STATUS[r.status]?.[0]}</Badge> },
          { label: 'Total', right: true, get: (r) => <>{naira(r.total)}{Number(r.refunded) > 0 && <span className="block text-[12px] text-[var(--danger)]">{naira(r.refunded)} refunded</span>}</> },
        ]} />
      )}
      <div className="flex gap-2 mt-4">
        {page > 0 && <Button size="sm" onClick={() => setPage(page - 1)}>Newer</Button>}
        {rows.length === PAGE && <Button size="sm" onClick={() => setPage(page + 1)}>Older</Button>}
      </div>
      {openId && <ReceiptSheet orderId={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  )
}
