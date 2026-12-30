import { Fragment, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, GoodText, Modal, Muted, SaveBar, useSave } from '@/components/ui/Kit'
import { rpc } from '@/lib/api'
import { WAITING } from '@/lib/actions'
import { PurchaseForm } from '@/pages/Approvals'
import { Badge } from '@/components/ui/Badge'

const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

export default function PurchaseOrders() {
  const { staff } = useAuth()
  const [warehouseId, setWarehouseId] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const [said, setSaid] = useState(null)
  const [receiving, setReceiving] = useState(null)

  async function loadAll() {
    setLoading(true)
    const [{ data: branchList }, { data: poList, error: poErr }] =
      await Promise.all([
        supabase.from('branches').select('id, is_warehouse').eq('tenant_id', staff.tenant_id).is('archived_at', null),
        supabase
          .from('purchase_orders')
          .select('id, status, created_at, suppliers(name), purchase_order_items(id, item_id, qty_ordered, unit_cost, unit_name, unit_size, items(name, track_expiry))')
          .eq('tenant_id', staff.tenant_id)
          .order('created_at', { ascending: false }),
      ])

    setWarehouseId((branchList || []).find((b) => b.is_warehouse)?.id || null)
    if (poErr) setError(poErr.message)
    else setOrders(poList || [])
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [staff.tenant_id])

  if (loading) return <p className="text-[14px] text-[var(--ink-text-muted)]">Loading…</p>

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-[14px] text-[var(--ink-text-muted)]">
          Plan purchases and send to suppliers. When they arrive, mark them received to add the stock to your warehouse.
        </p>
        <Button variant="primary" onClick={() => { setSaid(null); setShowForm(true) }}>New purchase order</Button>
      </div>

      {error && <p className="text-[14px] text-[var(--danger)] mb-4">{error}</p>}

      <GoodText>{said}</GoodText>
      {showForm && <PurchaseForm onClose={() => setShowForm(false)} onDone={(now) => { setShowForm(false); setSaid(now ? null : WAITING); loadAll() }} />}

      <div className="panel overflow-hidden">
        {orders.length === 0 ? (
          <p className="text-[14px] text-[var(--ink-text-faint)] p-5">No purchase orders yet.</p>
        ) : (
          orders.map((po, i) => {
            const total = po.purchase_order_items.reduce((s, li) => s + li.qty_ordered * li.unit_cost, 0)
            return (
              <div key={po.id} className={`p-4 ${i !== orders.length - 1 ? 'border-b border-[var(--line)]' : ''}`}>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[14px] font-medium">{po.suppliers?.name || 'No supplier'}</span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-[14px] text-[var(--gold)]">{naira(total)}</span>
                    <Badge tone={po.status === 'received' ? 'success' : 'warning'}>{po.status}</Badge>
                  </div>
                </div>
                <div className="text-[13px] text-[var(--ink-text-muted)] mb-2">
                  {po.purchase_order_items.map((li) => `${Number(li.qty_ordered)} × ${li.items?.name}${li.unit_name ? ` (${li.unit_name.toLowerCase()} of ${Number(li.unit_size)})` : ''}`).join(', ')}
                </div>
                {po.status !== 'received' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setReceiving(po)}>Receive</Button>
                )}
              </div>
            )
          })
        )}
      </div>
      {receiving && <ReceiveForm po={receiving} branchId={warehouseId} onClose={() => setReceiving(null)} onDone={() => { setReceiving(null); loadAll() }} />}
    </div>
  )
}

// What arrived is often not what was ordered, so both numbers can be changed.
function ReceiveForm({ po, branchId, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [lines, setLines] = useState(po.purchase_order_items.map((l) => ({ id: l.id, name: l.items?.name, qty: l.qty_ordered, cost: l.unit_cost, unit: l.unit_name, size: Number(l.unit_size), expires: !!l.items?.track_expiry, date: '', batch: '' })))
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('receive_purchase_order', { p_po_id: po.id, p_branch_id: branchId, p_lines: lines.map((l) => ({ line_id: l.id, qty: Number(l.qty) || 0, cost: Number(l.cost) || 0, ...(l.expires ? { expires_on: l.date || null, batch_no: l.batch } : {}) })) }))) onDone()
  }
  return (
    <Modal title="What arrived?" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="text-[14px] text-[var(--ink-text-muted)] mb-4">Change anything that differs from the order. The stock goes into your warehouse, and the bill appears in Finance.</p>
        <div className="grid grid-cols-[1fr_72px_116px] gap-2 items-center text-[14px]">
          <Muted>Item</Muted><Muted>Quantity</Muted><Muted>Cost each</Muted>
          {lines.map((l, i) => <Fragment key={l.id}><span>{l.name}{l.unit && <Muted className="block">{l.unit} of {l.size}{Number(l.qty) > 0 && `, ${Math.round(l.qty * l.size * 100) / 100} pieces`}</Muted>}</span>
            <Input type="number" min="0" step="any" aria-label={`${l.name} quantity`} value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
            <Input type="number" min="0" step="any" aria-label={`${l.name} cost`} value={l.cost} onChange={(e) => set(i, { cost: e.target.value })} />
            {l.expires && Number(l.qty) > 0 && <div className="col-span-3 grid grid-cols-2 gap-2 pb-2"><label><Muted className="block mb-1">Expires on</Muted><Input type="date" aria-label={`${l.name} expiry date`} value={l.date} onChange={(e) => set(i, { date: e.target.value })} required /></label><label><Muted className="block mb-1">Batch number</Muted><Input aria-label={`${l.name} batch number`} value={l.batch} maxLength={60} placeholder="Optional" onChange={(e) => set(i, { batch: e.target.value })} /></label></div>}</Fragment>)}
        </div>
        <div className="mt-4"><ErrorText>{error}</ErrorText></div>
        <SaveBar busy={busy} label="Add to stock" onCancel={onClose} />
      </form>
    </Modal>
  )
}
