import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getAll, rpc } from '@/lib/api'
import { naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText } from '@/components/ui/Kit'
import { ItemForm } from '@/pages/inventory/ItemForm'
import { exportItemsCsv, parseItemsCsv, importItems } from '@/lib/itemsCsv'

export default function ItemsList() {
  const { staff } = useAuth()
  const [rows, setRows] = useState([])
  const [branches, setBranches] = useState([])
  const [categories, setCategories] = useState([])
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')
  const [archived, setArchived] = useState(false)

  const fileInputRef = useRef(null)
  const [importPreview, setImportPreview] = useState(null) // parsed rows awaiting confirmation
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState(null)
  const [importResult, setImportResult] = useState(null)

  async function load() {
    try {
      const [items, branchList, stock, cats, grps] = await Promise.all([
        getAll(() => supabase.from('items_costed').select('id, name, description, price, cost, sku, barcode, category_id, is_active, track_stock, low_stock_threshold, representation_type, color, image_url, parent_item_id, variant_label, archived_at, categories(name)').eq('tenant_id', staff.tenant_id).order('name').order('id')),
        get(supabase.from('branches').select('id, name, is_warehouse').eq('tenant_id', staff.tenant_id).is('archived_at', null).order('is_warehouse', { ascending: false })),
        getAll(() => supabase.from('item_stock').select('item_id, branch_id, stock').eq('tenant_id', staff.tenant_id).order('item_id').order('branch_id')),
        get(supabase.from('categories').select('id, name').eq('tenant_id', staff.tenant_id).order('name')),
        get(supabase.from('modifier_groups').select('id, name').eq('tenant_id', staff.tenant_id).order('name')),
      ])
      const stockMap = {}
      for (const s of stock) stockMap[`${s.item_id}:${s.branch_id}`] = Number(s.stock)
      const parents = new Set(items.filter((i) => !i.archived_at).map((i) => i.parent_item_id).filter(Boolean))
      setBranches(branchList); setCategories(cats); setGroups(grps); setError(null)
      setRows(items.map((i) => ({
        ...i, categoryName: i.categories?.name || '—', isParent: parents.has(i.id),
        margin: i.price > 0 ? Math.round(((i.price - i.cost) / i.price) * 100) : 0,
        stockByBranch: branchList.map((b) => ({ branchId: b.id, stock: stockMap[`${i.id}:${b.id}`] ?? 0 })),
      })))
    } catch (e) { setError(e.message) }
    setLoading(false)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [staff.tenant_id])

  function handleExport() {
    exportItemsCsv(rows.filter((r) => !r.archived_at && !r.isParent), branches)
  }

  async function handleFileChosen(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow re-choosing the same file later
    if (!file) return
    setImportError(null)
    setImportResult(null)
    try {
      const parsed = await parseItemsCsv(file)
      if (parsed.length === 0) {
        setImportError('No valid rows found — make sure the file has a "Name" column.')
        return
      }
      setImportPreview(parsed)
    } catch (err) {
      setImportError(err.message)
    }
  }

  async function confirmImport() {
    setImporting(true)
    setImportError(null)
    try {
      const count = await importItems(staff.tenant_id, importPreview)
      setImportResult(count)
      setImportPreview(null)
      load()
    } catch (err) {
      setImportError(err.message)
    } finally {
      setImporting(false)
    }
  }

  if (loading) return <p className="text-[13px] text-[var(--ink-text-muted)]">Loading items…</p>

  const q = search.trim().toLowerCase()
  const shown = rows.filter((r) => !!r.archived_at === archived && (!q || `${r.name} ${r.sku || ''} ${r.barcode || ''} ${r.categoryName}`.toLowerCase().includes(q)))
  const open = (r) => setEditing(rows.find((x) => x.id === r.parent_item_id) || r)
  async function restore(r) {
    try { await rpc('archive_record', { p_kind: 'items', p_id: r.id, p_restore: true }); load() } catch (e) { setError(e.message) }
  }

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center mb-4 gap-3">
        <p className="text-[13px] text-[var(--ink-text-muted)] max-w-[520px]">
          Tap an item to change it. Cost is worked out from what you pay in purchase orders.
        </p>
        <div className="flex gap-2 shrink-0">
          <Button variant="secondary" onClick={handleExport}>Export</Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>Import</Button>
          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleFileChosen} className="hidden" />
          <Button variant="primary" onClick={() => setEditing({})}>
            Add item
          </Button>
        </div>
      </div>

      {importError && <p className="text-[13px] text-[var(--danger)] mb-4">{importError}</p>}
      {importResult !== null && (
        <p className="text-[13px] text-[var(--success)] mb-4">Imported {importResult} item{importResult === 1 ? '' : 's'}.</p>
      )}

      {importPreview && (
        <div className="bg-[var(--surface-2)] border border-[var(--line)] rounded-[var(--radius)] p-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-[14px] font-medium">Import preview — {importPreview.length} items</h3>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setImportPreview(null)}>Cancel</Button>
              <Button variant="primary" size="sm" disabled={importing} onClick={confirmImport}>
                {importing ? 'Importing…' : `Import ${importPreview.length} items`}
              </Button>
            </div>
          </div>
          <p className="text-[12px] text-[var(--ink-text-muted)] mb-3">
            New categories will be created automatically. Cost isn't imported — items start at
            ₦0 and build up via real purchases, same as items added by hand.
          </p>
          <div className="max-h-64 overflow-auto bg-[var(--surface-3)] rounded-[var(--radius)]">
            <div className="grid grid-cols-4 px-3 py-2 text-[11px] uppercase tracking-wide text-[var(--ink-text-muted)] border-b border-[var(--line)] sticky top-0 bg-[var(--surface-3)]">
              <span>Name</span><span>Category</span><span className="text-right">Price</span><span>SKU</span>
            </div>
            {importPreview.slice(0, 200).map((r, i) => (
              <div key={i} className="grid grid-cols-4 px-3 py-1.5 text-[12.5px] border-b border-[var(--line)] last:border-0">
                <span className="truncate">{r.name}</span>
                <span className="truncate text-[var(--ink-text-muted)]">{r.category || '—'}</span>
                <span className="text-right font-[var(--font-mono)]">{naira(r.price)}</span>
                <span className="text-[var(--ink-text-muted)]">{r.sku || '—'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center mb-4">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, SKU, barcode or category" aria-label="Search items" className="max-w-[320px]" />
        <label className="text-[13px] flex gap-2 items-center"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="w-4 h-4 accent-[var(--violet)]" />Show removed</label>
      </div>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={shown} onRow={archived ? undefined : open} empty={q ? 'No item matches.' : archived ? 'No removed items.' : 'No items yet. Add one, or import a file from Loyverse.'} columns={[
        { label: 'Item', get: (r) => (
          <span className={`flex items-center gap-2 ${r.parent_item_id ? 'pl-5' : ''}`}>
            {r.representation_type === 'image' && r.image_url ? <img src={r.image_url} alt="" loading="lazy" className="w-6 h-6 rounded-full object-cover" /> : <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: r.color || '#6A3CB5' }} />}
            {r.name}{r.isParent ? <Badge tone="info">Has options</Badge> : !r.is_active && !archived && <Badge>Hidden</Badge>}
          </span>) },
        { label: 'Category', get: (r) => r.categoryName },
        { label: 'Price', right: true, get: (r) => (r.isParent ? '' : naira(r.price)) },
        { label: 'Cost', right: true, get: (r) => (r.isParent || !(r.cost > 0) ? '' : naira(r.cost)) },
        { label: 'Margin', right: true, get: (r) => (r.isParent || !(r.cost > 0) ? '' : `${r.margin}%`) },
        ...branches.map((b, i) => ({ label: b.name, right: true, get: (r) => (r.isParent || !r.track_stock ? '' : r.stockByBranch[i].stock <= 0 ? <Badge tone="danger">{r.stockByBranch[i].stock}</Badge> : r.stockByBranch[i].stock) })),
        ...(archived ? [{ label: '', right: true, get: (r) => <Button size="sm" onClick={() => restore(r)}>Bring back</Button> }] : []),
      ]} />
      {editing && <ItemForm item={editing} variantsOf={rows.filter((r) => r.parent_item_id && r.parent_item_id === editing.id && !r.archived_at)} categories={categories} groups={groups}
        totalStock={(editing.stockByBranch || []).reduce((s, b) => s + Math.max(b.stock, 0), 0)} onCategory={(c) => setCategories((x) => [...x, c])}
        onClose={() => { setEditing(null); load() }} onDone={() => { setEditing(null); load() }} />}
    </div>
  )
}
