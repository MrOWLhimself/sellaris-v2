import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { can } from '@/lib/permissions'
import { get, rpc } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Heading, Loading, Modal, Muted, Panel, useLoad, useSave } from '@/components/ui/Kit'
import { ReceiptSheet } from '@/components/ReceiptSheet'

export default function Payments() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const isFinance = can(staff, 'finance')
  const [openId, setOpenId] = useState(null)
  const [debt, setDebt] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const list = (status) => rpc('list_receipts', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_search: null, p_status: status, p_limit: 200, p_offset: 0 })
    const [open, account, debts] = await Promise.all([
      list('open'), list('on_account'),
      isFinance ? get(supabase.from('staff_debt').select('id, amount, reason, settled, settlement, created_at, staff:staff!staff_debt_staff_id_fkey(name)').eq('tenant_id', staff.tenant_id).order('settled').order('created_at', { ascending: false }).limit(30)) : [],
    ])
    return { open, account, debts }
  }, [staff.tenant_id, activeBranchId, isFinance])

  if (loading) return <Loading />
  const { open, account, debts } = data || { open: [], account: [], debts: [] }
  const waiting = [...open, ...account].filter((o) => Number(o.pending) > 0)
  const unpaid = open.filter((o) => !Number(o.pending))
  const left = (o) => o.total - o.paid - o.pending

  return (
    <div>
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section>
          <Heading>Payments to confirm ({waiting.length})</Heading>
          <List rows={waiting} empty="Nothing to confirm." onOpen={setOpenId} amount={(o) => o.pending} note={isFinance ? 'Check the money arrived, then confirm' : staff.floor?.on ? 'Open to see who confirms it' : 'Waiting for a manager'} />
        </section>
        <section>
          <Heading>Open tickets ({unpaid.length})</Heading>
          <List rows={unpaid} empty="No open tickets." onOpen={setOpenId} amount={left} />
        </section>
        <section>
          <Heading>Customers who owe you ({naira(account.reduce((s, o) => s + left(o), 0))})</Heading>
          <List rows={account} empty="No one is paying later. Open a ticket and choose Pay later to use this." onOpen={setOpenId} amount={left}
            tag={(o) => o.due_date && <Badge tone={o.due_date < today() ? 'danger' : 'neutral'}>{o.due_date < today() ? 'Overdue' : `Due ${fmtDate(o.due_date)}`}</Badge>} />
        </section>
        {isFinance && (
          <section>
            <Heading>Money staff owe</Heading>
            <DataTable rows={debts} empty="No staff debts. A rejected payment creates one." columns={[
              { label: 'Staff', get: (d) => <>{d.staff?.name}<Muted className="block">{d.reason}</Muted></> },
              { label: 'Amount', right: true, get: (d) => naira(d.amount) },
              { label: '', right: true, get: (d) => (d.settled ? <Badge tone="success">{d.settlement === 'waived' ? 'Waived' : 'Settled'}</Badge> : <Button size="sm" onClick={() => setDebt(d)}>Settle</Button>) },
            ]} />
          </section>
        )}
      </div>
      <p className="text-[13px] mt-6"><Link to="/receipts" className="text-[var(--violet)]">See all receipts, refunds and reprints</Link></p>
      {openId && <ReceiptSheet orderId={openId} onClose={() => setOpenId(null)} onChanged={reload} />}
      {debt && <SettleDebt debt={debt} onClose={() => setDebt(null)} onDone={() => { setDebt(null); reload() }} />}
    </div>
  )
}

function List({ rows, empty, onOpen, amount, note, tag }) {
  if (!rows.length) return <Panel className="p-5 text-[13px] text-[var(--ink-text-muted)]">{empty}</Panel>
  return (
    <Panel className="divide-y divide-[var(--line)] max-h-[420px] overflow-auto">
      {rows.map((o) => (
        <button key={o.id} onClick={() => onOpen(o.id)} className="w-full flex justify-between items-center gap-3 p-4 text-left hover:bg-[var(--surface-3)]">
          <span><span className="block text-[13.5px] font-medium">{o.customer || o.table_label || `Receipt ${o.receipt_no}`}</span><Muted>{note || `Receipt ${o.receipt_no}, ${o.staff || 'staff'}`}</Muted></span>
          <span className="flex items-center gap-2">{tag?.(o)}<span className="font-[var(--font-mono)] text-[13px]">{naira(amount(o))}</span></span>
        </button>
      ))}
    </Panel>
  )
}

function SettleDebt({ debt, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const go = async (how) => { if (await save(() => rpc('settle_staff_debt', { p_debt_id: debt.id, p_how: how }))) onDone() }
  return (
    <Modal title={`${debt.staff?.name} owes ${naira(debt.amount)}`} onClose={onClose}>
      <p className="text-[13px] text-[var(--ink-text-muted)] mb-4">Money paid back is recorded against the original sale. Waiving clears the debt without any money coming in.</p>
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-2">
        <Button variant="primary" disabled={busy} onClick={() => go('cash')}>Paid back in cash</Button>
        <Button disabled={busy} onClick={() => go('transfer')}>Paid back by transfer</Button>
        <Button variant="ghost" disabled={busy} onClick={() => go('waived')}>Waive the debt</Button>
      </div>
    </Modal>
  )
}
