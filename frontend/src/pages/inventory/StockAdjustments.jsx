import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { stockable } from '@/lib/api'
import { submitAction, WAITING } from '@/lib/actions'
import { GoodText } from '@/components/ui/Kit'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Label, Select, Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'

const REASONS = [
  { value: 'receive_items', label: 'Receive items' },
  { value: 'damage', label: 'Damage' },
  { value: 'loss', label: 'Loss' },
  { value: 'theft', label: 'Theft' },
  { value: 'expired', label: 'Expired' },
  { value: 'correction', label: 'Correction' },
]

export default function StockAdjustments() {
  const { staff } = useAuth()
  const [branches, setBranches] = useState([])
  const [items, setItems] = useState([])
  const [adjustments, setAdjustments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const [branchId, setBranchId] = useState('')
  const [reason, setReason] = useState('receive_items')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([{ itemId: '', qty: '' }])
  const [saving, setSaving] = useState(false)
  const [said, setSaid] = useState(null)

  async function loadAll() {
    setLoading(true)
    const [{ data: branchList }, { data: itemList }, { data: adjList, error: adjErr }] = await Promise.all([
      supabase.from('branches').select('id, name').eq('tenant_id', staff.tenant_id).is('archived_at', null),
      supabase.from('items').select('id, name, parent_item_id').is('archived_at', null).eq('tenant_id', staff.tenant_id).order('name'),
      supabase
        .from('stock_adjustments')
        .select('id, reason, notes, created_at, branches(name), stock_adjustment_items(id, qty_change, items(name))')
        .eq('tenant_id', staff.tenant_id)
        .order('created_at', { ascending: false }),
    ])
    setBranches(branchList || [])
    setItems(stockable(itemList))
    if (adjErr) setError(adjErr.message)
    else setAdjustments(adjList || [])
    if (branchList?.[0]) setBranchId(staff.branch_id || branchList[0].id)
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [staff.tenant_id])

  function updateLine(i, field, value) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [field]: value } : l)))
  }
  const key = useRef(crypto.randomUUID()) // goes with every retry, so stock never moves twice
  function addLine() { setLines((prev) => [...prev, { itemId: '', qty: '' }]) }
  function removeLine(i) { setLines((prev) => prev.filter((_, idx) => idx !== i)) }

  // "Receive items" and "correction" (positive) add stock; damage/loss/theft/expired remove it
  const isPositiveReason = reason === 'receive_items' || reason === 'correction'

  async function submitAdjustment(e) {
    e.preventDefault()
    setError(null)
    const validLines = lines.filter((l) => l.itemId && Number(l.qty) > 0)
    if (validLines.length === 0 || !branchId) {
      setError('Add at least one item with a quantity, and pick a branch.')
      return
    }
    setSaving(true)

    let done
    try {
      done = await submitAction(staff, 'stock', { branch_id: branchId, reason, note: notes, lines: validLines.map((l) => ({ item_id: l.itemId, qty: isPositiveReason ? Number(l.qty) : -Number(l.qty) })) }, notes, key.current)
      key.current = crypto.randomUUID()
    } catch (err) { setError(err.message); setSaving(false); return }
    setSaving(false)
    setSaid(done ? null : WAITING)

    setLines([{ itemId: '', qty: '' }])
    setNotes('')
    setShowForm(false)
    loadAll()
  }

  if (loading) return <p className="text-[14px] text-[var(--ink-text-muted)]">Loading…</p>

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-[14px] text-[var(--ink-text-muted)]">
          Correct stock for damage, loss, theft, or counting mistakes, outside normal purchases and transfers.
        </p>
        <Button variant="primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ New adjustment'}
        </Button>
      </div>

      <GoodText>{said}</GoodText>
      {error && <p className="text-[14px] text-[var(--danger)] mb-4">{error}</p>}

      {showForm && (
        <form onSubmit={submitAdjustment} className="panel p-5 md:p-6 mb-6">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <Label>Branch</Label>
              <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Reason</Label>
              <Select value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            </div>
          </div>

          <Label>Notes</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" className="mb-4" />

          <Label>Items {isPositiveReason ? '(quantity to add)' : '(quantity to remove)'}</Label>
          {lines.map((line, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <Select value={line.itemId} onChange={(e) => updateLine(i, 'itemId', e.target.value)} className="flex-1">
                <option value="">Select item…</option>
                {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
              </Select>
              <Input type="number" min="0" placeholder="Qty" value={line.qty} onChange={(e) => updateLine(i, 'qty', e.target.value)} className="w-24" />
              {lines.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removeLine(i)}>&times;</Button>}
            </div>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={addLine} className="mb-4">+ Add item</Button>

          <Button type="submit" variant={isPositiveReason ? 'primary' : 'danger'} disabled={saving} className="w-full">
            {saving ? 'Applying…' : isPositiveReason ? 'Add stock' : 'Remove stock'}
          </Button>
        </form>
      )}

      <div className="panel overflow-hidden">
        {adjustments.length === 0 ? (
          <p className="text-[14px] text-[var(--ink-text-faint)] p-5">No adjustments yet.</p>
        ) : (
          adjustments.map((a, i) => (
            <div key={a.id} className={`p-4 ${i !== adjustments.length - 1 ? 'border-b border-[var(--line)]' : ''}`}>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[14px] font-medium">{a.branches?.name}</span>
                <Badge tone={a.reason === 'receive_items' || a.reason === 'correction' ? 'success' : 'danger'}>
                  {REASONS.find((r) => r.value === a.reason)?.label || a.reason}
                </Badge>
              </div>
              <div className="text-[13px] text-[var(--ink-text-muted)]">
                {a.stock_adjustment_items.map((li) => `${li.items?.name} ${li.qty_change > 0 ? '+' : ''}${li.qty_change}`).join(', ')}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
