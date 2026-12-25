import { Fragment, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { stockable } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Label, Select, Input } from '@/components/ui/Input'
import { ErrorText, Modal, Muted, SaveBar, useSave } from '@/components/ui/Kit'
import { rpc } from '@/lib/api'
import { Badge } from '@/components/ui/Badge'

const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

export default function PurchaseOrders() {
  const { staff } = useAuth()
  const [suppliers, setSuppliers] = useState([])
  const [items, setItems] = useState([])
  const [warehouseId, setWarehouseId] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const [supplierId, setSupplierId] = useState('')
  const [lines, setLines] = useState([{ itemId: '', qty: '', unitCost: '' }])
  const [saving, setSaving] = useState(false)
  const [receiving, setReceiving] = useState(null)

  async function loadAll() {
    setLoading(true)
    const [{ data: supplierList }, { data: itemList }, { data: branchList }, { data: poList, error: poErr }] =
      await Promise.all([
        supabase.from('suppliers').select('id, name').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('name'),
        supabase.from('items').select('id, name, parent_item_id').is('archived_at', null).eq('tenant_id', staff.tenant_id).order('name'),
        supabase.from('branches').select('id, is_warehouse').eq('tenant_id', staff.tenant_id).is('archived_at', null),
        supabase
          .from('purchase_orders')
          .select('id, status, created_at, suppliers(name), purchase_order_items(id, item_id, qty_ordered, unit_cost, items(name))')
          .eq('tenant_id', staff.tenant_id)
          .order('created_at', { ascending: false }),
      ])

    setSuppliers(supplierList || [])
    setItems(stockable(itemList))
    setWarehouseId((branchList || []).find((b) => b.is_warehouse)?.id || null)
    if (poErr) setError(poErr.message)
    else setOrders(poList || [])
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [staff.tenant_id])

  function updateLine(i, field, value) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)))
  }
  function addLine() { setLines((prev) => [...prev, { itemId: '', qty: '', unitCost: '' }]) }
  function removeLine(i) { setLines((prev) => prev.filter((_, idx) => idx !== i)) }

  async function submitPO(e) {
    e.preventDefault()
    setError(null)
    const validLines = lines.filter((l) => l.itemId && Number(l.qty) > 0 && Number(l.unitCost) >= 0)
    if (validLines.length === 0) {
      setError('Add at least one item with a quantity and unit cost.')
      return
    }
    setSaving(true)

    const { data: po, error: poErr } = await supabase
      .from('purchase_orders')
      .insert({ tenant_id: staff.tenant_id, branch_id: warehouseId, supplier_id: supplierId || null, status: 'sent' })
      .select('id')
      .single()

    if (poErr) { setError(poErr.message); setSaving(false); return }

    const { error: linesErr } = await supabase.from('purchase_order_items').insert(
      validLines.map((l) => ({
        purchase_order_id: po.id,
        item_id: l.itemId,
        qty_ordered: Number(l.qty),
        unit_cost: Number(l.unitCost),
      }))
    )

    setSaving(false)
    if (linesErr) { setError(linesErr.message); return }

    setLines([{ itemId: '', qty: '', unitCost: '' }])
    setSupplierId('')
    setShowForm(false)
    loadAll()
  }

  if (loading) return <p className="text-[13px] text-[var(--ink-text-muted)]">Loading…</p>

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-[13px] text-[var(--ink-text-muted)]">
          Plan purchases and send to suppliers. When they arrive, mark them received to add the stock to your warehouse.
        </p>
        <Button variant="primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ New purchase order'}
        </Button>
      </div>

      {error && <p className="text-[13px] text-[var(--danger)] mb-4">{error}</p>}

      {showForm && (
        <form onSubmit={submitPO} className="bg-[var(--surface-2)] border border-[var(--line)] rounded-[var(--radius)] p-5 mb-6">
          <Label>Supplier</Label>
          <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="mb-4">
            <option value="">No supplier selected</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>

          <Label>Items</Label>
          {lines.map((line, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <Select value={line.itemId} onChange={(e) => updateLine(i, 'itemId', e.target.value)} className="flex-1">
                <option value="">Select item…</option>
                {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
              </Select>
              <Input type="number" min="0" placeholder="Qty" value={line.qty} onChange={(e) => updateLine(i, 'qty', e.target.value)} className="w-20" />
              <Input type="number" min="0" placeholder="Unit cost" value={line.unitCost} onChange={(e) => updateLine(i, 'unitCost', e.target.value)} className="w-28" />
              {lines.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removeLine(i)}>&times;</Button>}
            </div>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={addLine} className="mb-4">+ Add item</Button>

          <Button type="submit" variant="primary" disabled={saving} className="w-full">
            {saving ? 'Sending…' : 'Send purchase order'}
          </Button>
        </form>
      )}

      <div className="bg-[var(--surface-2)] rounded-[var(--radius)] overflow-hidden">
        {orders.length === 0 ? (
          <p className="text-[13px] text-[var(--ink-text-faint)] p-5">No purchase orders yet.</p>
        ) : (
          orders.map((po, i) => {
            const total = po.purchase_order_items.reduce((s, li) => s + li.qty_ordered * li.unit_cost, 0)
            return (
              <div key={po.id} className={`p-4 ${i !== orders.length - 1 ? 'border-b border-[var(--line)]' : ''}`}>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[13px] font-medium">{po.suppliers?.name || 'No supplier'}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-[var(--font-mono)] text-[13px] text-[var(--gold)]">{naira(total)}</span>
                    <Badge tone={po.status === 'received' ? 'success' : 'warning'}>{po.status}</Badge>
                  </div>
                </div>
                <div className="text-[12px] text-[var(--ink-text-muted)] mb-2">
                  {po.purchase_order_items.map((li) => `${li.items?.name} ×${li.qty_ordered}`).join(', ')}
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
  const [lines, setLines] = useState(po.purchase_order_items.map((l) => ({ id: l.id, name: l.items?.name, qty: l.qty_ordered, cost: l.unit_cost })))
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('receive_purchase_order', { p_po_id: po.id, p_branch_id: branchId, p_lines: lines.map((l) => ({ line_id: l.id, qty: Number(l.qty) || 0, cost: Number(l.cost) || 0 })) }))) onDone()
  }
  return (
    <Modal title="What arrived?" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="text-[13px] text-[var(--ink-text-muted)] mb-4">Change anything that differs from the order. The stock goes into your warehouse, and the bill appears in Finance.</p>
        <div className="grid grid-cols-[1fr_80px_110px] gap-2 items-center text-[13px]">
          <Muted>Item</Muted><Muted>Quantity</Muted><Muted>Cost each</Muted>
          {lines.map((l, i) => <Fragment key={l.id}><span>{l.name}</span>
            <Input type="number" min="0" step="any" aria-label={`${l.name} quantity`} value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
            <Input type="number" min="0" step="any" aria-label={`${l.name} cost`} value={l.cost} onChange={(e) => set(i, { cost: e.target.value })} /></Fragment>)}
        </div>
        <div className="mt-4"><ErrorText>{error}</ErrorText></div>
        <SaveBar busy={busy} label="Add to stock" onCancel={onClose} />
      </form>
    </Modal>
  )
}
