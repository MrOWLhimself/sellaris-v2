import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { buildReceiptBytes, printViaBluetooth, printViaSerial } from '@/lib/printer'
import { queueSale, getAllQueuedSales, retrySale, removeSale } from '@/lib/offlineQueue'
import { syncPendingSales } from '@/lib/offlineSync'
import { isNetworkError } from '@/lib/errors'
import { logAudit } from '@/lib/audit'

const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`

const ALL_ORDER_TYPES = [
  { value: 'table', label: 'Table' },
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'takeaway', label: 'Takeaway' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'bar_tab', label: 'Bar tab' },
]

// Non-hospitality businesses (retail, pharmacy, etc.) never see
// "Table" or "Bar tab" — those are the hospitality operational layer,
// not a universal-core assumption.
const CORE_ORDER_TYPES = ALL_ORDER_TYPES.filter((t) => !['table', 'bar_tab'].includes(t.value))

// Last menu seen on this device, so the till still opens without internet.
const menuKey = (branchId) => `sellaris-menu-${branchId}`
function readCachedMenu(branchId) {
  try {
    return JSON.parse(localStorage.getItem(menuKey(branchId)))
  } catch {
    return null
  }
}

export default function POS() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const [vatRate, setVatRate] = useState(0.075)
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null) // menu couldn't load: nothing to sell from
  const [saleError, setSaleError] = useState(null) // this sale was refused: shown beside the order
  const [reloadKey, setReloadKey] = useState(0)
  const saleKeyRef = useRef(null)
  const hasTables = staff.enabledModules?.includes('bar_flow')
  const ORDER_TYPES = hasTables ? ALL_ORDER_TYPES : CORE_ORDER_TYPES
  const [tableLabel, setTableLabel] = useState(hasTables ? 'Table 1' : 'Sale')
  const [orderType, setOrderType] = useState(hasTables ? 'table' : 'walk_in')

  const [activeCategory, setActiveCategory] = useState('All')
  const [cart, setCart] = useState([]) // [{ id, qty }]
  const [sentToBar, setSentToBar] = useState(false)
  const [saving, setSaving] = useState(false)
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerId, setCustomerId] = useState(null)
  const [customerLookupBusy, setCustomerLookupBusy] = useState(false)
  const [printing, setPrinting] = useState(null)
  const [printError, setPrintError] = useState(null)
  const [offlineQueued, setOfflineQueued] = useState(false)
  const [queuedSales, setQueuedSales] = useState([])
  const [retrying, setRetrying] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setLoadError(null)

      if (!activeBranchId) {
        setLoadError('No branch assigned to your account yet. Ask an owner to assign you to a store.')
        setLoading(false)
        return
      }

      // Open on the last known menu straight away, then refresh it.
      const cached = readCachedMenu(activeBranchId)
      if (cached) {
        setVatRate(cached.vatRate)
        setCategories(cached.categories)
        setItems(cached.items)
        setLoading(false)
      }

      const [{ data: tenant }, { data: cats, error: catErr }, { data: itms, error: itmErr }, { data: stockRows, error: stockErr }] = await Promise.all([
        supabase.from('tenants').select('vat_rate').eq('id', staff.tenant_id).maybeSingle(),
        supabase
          .from('categories')
          .select('id, name, sort_order')
          .eq('tenant_id', staff.tenant_id)
          .order('sort_order'),
        supabase
          .from('items')
          .select('id, name, price, low_stock_threshold, category_id, representation_type, color, image_url')
          .eq('tenant_id', staff.tenant_id)
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('item_stock')
          .select('item_id, stock')
          .eq('branch_id', activeBranchId),
      ])

      if (cancelled) return

      if (tenant?.vat_rate != null) setVatRate(Number(tenant.vat_rate))

      if (catErr || itmErr || stockErr) {
        if (!cached) setLoadError((catErr || itmErr || stockErr).message)
      } else {
        const stockByItem = Object.fromEntries((stockRows || []).map((s) => [s.item_id, s.stock]))
        setCategories(cats || [])
        const menuItems = (itms || []).map((i) => ({ ...i, stock: stockByItem[i.id] ?? 0 }))
        setItems(menuItems)
        try {
          localStorage.setItem(menuKey(activeBranchId), JSON.stringify({
            vatRate: Number(tenant?.vat_rate ?? 0.075), categories: cats || [], items: menuItems,
          }))
        } catch {
          // Storage full or blocked: only the offline menu is lost.
        }
      }
      setLoading(false)
    }

    load()
    return () => { cancelled = true }
  }, [staff.tenant_id, activeBranchId, reloadKey])

  async function refreshQueuedSales() {
    const all = await getAllQueuedSales()
    setQueuedSales(all.filter((s) => s.branchId === activeBranchId))
  }

  useEffect(() => {
    refreshQueuedSales()
    const interval = setInterval(refreshQueuedSales, 5000)
    return () => clearInterval(interval)
  }, [activeBranchId])

  async function handleRetrySale(localId) {
    setRetrying(localId)
    await retrySale(localId)
    await syncPendingSales(staff.tenant_id)
    await refreshQueuedSales()
    setRetrying(null)
  }

  async function handleDismissSale(sale) {
    if (!window.confirm(`Discard this ${naira(sale.total)} sale? It will never be recorded as a sale.`)) return
    await removeSale(sale.localId)
    logAudit('offline_sale_discarded', {
      total: sale.total, error: sale.errorMessage, soldAt: sale.createdAt,
      items: sale.cartLines?.map((l) => ({ name: l.name, qty: l.qty })),
    }, sale.tenantId)
    await refreshQueuedSales()
  }

  const categoryNames = useMemo(() => ['All', ...categories.map((c) => c.name)], [categories])

  const visibleItems = useMemo(() => {
    if (activeCategory === 'All') return items
    const cat = categories.find((c) => c.name === activeCategory)
    return items.filter((i) => i.category_id === cat?.id)
  }, [activeCategory, items, categories])

  // Any change to the order makes it a different sale, so it gets a new key.
  function orderChanged() {
    saleKeyRef.current = null
    setSaleError(null)
  }

  function addItem(item) {
    orderChanged()
    // The last order is already saved: start a fresh one, don't sell it twice.
    if (sentToBar) {
      clearOrder()
      setCart([{ id: item.id, qty: 1 }])
      return
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id)
      if (existing) {
        return prev.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c))
      }
      return [...prev, { id: item.id, qty: 1 }]
    })
  }

  function changeQty(id, delta) {
    if (sentToBar) return
    orderChanged()
    setCart((prev) =>
      prev.map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0)
    )
  }

  const cartLines = cart.filter((c) => items.some((m) => m.id === c.id)).map((c) => {
    const item = items.find((m) => m.id === c.id)
    return { ...item, qty: c.qty, lineTotal: item.price * c.qty }
  })

  const subtotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0)
  const vat = Math.round(subtotal * vatRate)
  const total = subtotal + vat

  async function findOrCreateCustomer() {
    if (!customerPhone.trim()) return null
    setCustomerLookupBusy(true)

    const { data: existing } = await supabase
      .from('customers')
      .select('id')
      .eq('tenant_id', staff.tenant_id)
      .eq('phone', customerPhone.trim())
      .maybeSingle()

    if (existing) {
      setCustomerLookupBusy(false)
      setCustomerId(existing.id)
      return existing.id
    }

    const { data: created, error: createErr } = await supabase
      .from('customers')
      .insert({ tenant_id: staff.tenant_id, name: customerPhone.trim(), phone: customerPhone.trim() })
      .select('id')
      .single()

    setCustomerLookupBusy(false)
    if (createErr) return null
    setCustomerId(created.id)
    return created.id
  }

  async function sendToBar() {
    if (cart.length === 0) return
    setSaving(true)
    setSaleError(null)

    // Generated once per sale attempt. If this exact sale gets retried
    // (offline sync, or a network hiccup mid-request), the same key is
    // reused — the RPC treats a repeat as "already done" instead of
    // creating a duplicate order.
    saleKeyRef.current ??= crypto.randomUUID()
    const idempotencyKey = saleKeyRef.current

    // Offline: skip the network entirely, queue locally. Customer
    // lookup/creation also needs the network, so it's deferred to sync time.
    if (!navigator.onLine) {
      await queueSale({
        tenantId: staff.tenant_id,
        branchId: activeBranchId,
        tableLabel,
        orderType,
        customerPhone: customerPhone.trim() || null,
        cartLines,
        subtotal,
        vat,
        total,
        idempotencyKey,
      })
      setSaving(false)
      setSentToBar(true)
      setOfflineQueued(true)
      return
    }

    try {
      const linkedCustomerId = customerId || (await findOrCreateCustomer())

      const { error: saleErr } = await supabase.rpc('create_pos_sale', {
        p_tenant_id: staff.tenant_id,
        p_branch_id: activeBranchId,
        p_table_label: tableLabel,
        p_order_type: orderType,
        p_customer_id: linkedCustomerId,
        p_items: cartLines.map((l) => ({ item_id: l.id, qty: l.qty, unit_price: l.price })),
        p_idempotency_key: idempotencyKey,
      })

      if (saleErr) throw saleErr

      setSaving(false)
      setSentToBar(true)
      setOfflineQueued(false)

      // Refresh stock levels locally to reflect the DB trigger's deduction
      const { data: refreshedStock } = await supabase
        .from('item_stock')
        .select('item_id, stock')
        .eq('branch_id', activeBranchId)
      if (refreshedStock) {
        const stockByItem = Object.fromEntries(refreshedStock.map((s) => [s.item_id, s.stock]))
        setItems((prev) => prev.map((i) => ({ ...i, stock: stockByItem[i.id] ?? i.stock })))
      }
    } catch (e) {
      // A genuine business-rule error (e.g. insufficient stock) should
      // surface normally. A network-level failure (fetch couldn't even
      // reach the server) should fall back to the offline queue instead
      // of just failing — the connection may have dropped mid-request.
      if (isNetworkError(e)) {
        await queueSale({
          tenantId: staff.tenant_id,
          branchId: activeBranchId,
          tableLabel,
          orderType,
          customerPhone: customerPhone.trim() || null,
          cartLines,
          subtotal,
          vat,
          total,
          idempotencyKey,
        })
        setSaving(false)
        setSentToBar(true)
        setOfflineQueued(true)
      } else {
        setSaleError(e.message)
        setSaving(false)
      }
    }
  }

  function clearOrder() {
    setCart([])
    setSentToBar(false)
    setOfflineQueued(false)
    setPrintError(null)
    orderChanged()
    setCustomerPhone('')
    setCustomerId(null)
  }

  async function handlePrint(method) {
    setPrintError(null)
    setPrinting(method)
    try {
      const { data: tenant } = await supabase
        .from('tenants')
        .select('receipt_header, receipt_footer')
        .eq('id', staff.tenant_id)
        .maybeSingle()

      const bytes = buildReceiptBytes({
        businessName: staff.businessName || 'Sellaris',
        branchName: staff.branchName || '',
        tableLabel,
        lines: cartLines,
        subtotal,
        vat,
        total,
        naira,
        header: tenant?.receipt_header,
        footer: tenant?.receipt_footer,
      })
      if (method === 'bluetooth') await printViaBluetooth(bytes)
      else await printViaSerial(bytes)
    } catch (e) {
      setPrintError(e.message)
    } finally {
      setPrinting(null)
    }
  }

  if (loading) {
    return (
      <div className="h-full min-h-[500px] flex items-center justify-center text-[13px] text-[var(--ink-text-muted)]">
        Loading menu…
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="h-full min-h-[500px] flex flex-col items-center justify-center text-center gap-2">
        <p className="text-[13px] text-[var(--danger)] max-w-[360px]">{loadError}</p>
        <Button size="sm" onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-0 -m-4 md:-m-7 md:min-h-[720px]">
      <div className="p-4 md:p-7 md:border-r border-[var(--line)]">
        {hasTables ? (
          <input
            value={tableLabel}
            onChange={(e) => setTableLabel(e.target.value)}
            className="font-[var(--font-display)] text-[18px] font-medium bg-transparent border-none outline-none focus:ring-2 focus:ring-[var(--violet-bright)] rounded-[var(--radius-sm)] px-1 -ml-1"
          />
        ) : (
          <h1 className="font-[var(--font-display)] text-[18px] font-medium">New sale</h1>
        )}
        <p className="text-[13px] text-[var(--ink-text-muted)] mt-1 mb-3">
          {staff.branchName || 'Main branch'}
        </p>

        <div className="flex gap-1.5 mb-5 flex-wrap">
          {ORDER_TYPES.map((t) => (
            <button
              key={t.value}
              onClick={() => setOrderType(t.value)}
              className={`px-2.5 py-1 rounded-full text-[11.5px] transition-colors ${
                orderType === t.value
                  ? 'bg-[var(--violet)] text-[#F5F3FA]'
                  : 'bg-[var(--surface-3)] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mb-5 flex-wrap">
          {categoryNames.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-[13px] transition-colors ${
                activeCategory === cat
                  ? 'bg-[var(--violet)] text-[#F5F3FA]'
                  : 'bg-[var(--surface-2)] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {visibleItems.length === 0 ? (
          <p className="text-[13px] text-[var(--ink-text-faint)]">No items in this category yet.</p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleItems.map((item) => {
              const outOfStock = item.stock <= 0
              const hasImage = item.representation_type === 'image' && item.image_url
              const swatchColor = item.color || '#6A3CB5'
              return (
                <button
                  key={item.id}
                  onClick={() => !outOfStock && addItem(item)}
                  disabled={outOfStock}
                  className={`text-left bg-[var(--surface-2)] border border-[var(--line)] rounded-[var(--radius)] overflow-hidden transition-colors ${
                    outOfStock
                      ? 'opacity-40 cursor-not-allowed'
                      : 'hover:border-[var(--violet-bright)]'
                  }`}
                >
                  {hasImage ? (
                    <img src={item.image_url} alt="" className="w-full h-16 object-cover" />
                  ) : (
                    <div
                      className="w-full h-16 flex items-center justify-center text-[20px] font-[var(--font-display)] font-medium text-white/90"
                      style={{ backgroundColor: swatchColor }}
                    >
                      {item.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="p-3">
                    <div className="text-[13px] font-medium mb-1.5">{item.name}</div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-[var(--font-mono)] text-[13px] text-[var(--gold)]">
                        {naira(item.price)}
                      </span>
                      {outOfStock ? (
                        <Badge tone="danger">Out of stock</Badge>
                      ) : item.stock <= item.low_stock_threshold ? (
                        <Badge tone="warning">{item.stock} left</Badge>
                      ) : null}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="p-4 md:p-7 bg-[var(--surface-2)] flex flex-col">
        <div className="text-[12px] uppercase tracking-wide text-[var(--ink-text-muted)] mb-3.5">
          Order
        </div>

        <input
          type="tel"
          value={customerPhone}
          onChange={(e) => { setCustomerPhone(e.target.value); setCustomerId(null) }}
          placeholder="Customer phone (optional — for loyalty points)"
          className="h-9 w-full rounded-[var(--radius)] bg-[var(--surface-3)] border border-[var(--line-strong)] px-3 text-[12.5px] text-[var(--ink-text)] placeholder:text-[var(--ink-text-faint)] mb-4 focus:outline-none focus:ring-2 focus:ring-[var(--violet-bright)]"
        />

        {cartLines.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-[13px] text-[var(--ink-text-faint)] text-center max-w-[180px]">
              Tap an item to add it to this order.
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            {cartLines.map((line) => (
              <div
                key={line.id}
                className="flex items-center justify-between py-2.5 border-b border-[var(--line)] text-[13.5px]"
              >
                <div className="flex-1">
                  <div>{line.name}</div>
                  <div className="font-[var(--font-mono)] text-[12px] text-[var(--ink-text-muted)]">
                    {naira(line.price)} each
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => changeQty(line.id, -1)}
                    className="w-6 h-6 rounded-full bg-[var(--surface-3)] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] flex items-center justify-center"
                    aria-label={`Remove one ${line.name}`}
                  >
                    &minus;
                  </button>
                  <span className="font-[var(--font-mono)] text-[13px] w-4 text-center">{line.qty}</span>
                  <button
                    onClick={() => changeQty(line.id, 1)}
                    className="w-6 h-6 rounded-full bg-[var(--surface-3)] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] flex items-center justify-center"
                    aria-label={`Add one ${line.name}`}
                  >
                    +
                  </button>
                  <span className="font-[var(--font-mono)] text-[13px] w-16 text-right">
                    {naira(line.lineTotal)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 mt-4 border-t border-[var(--line)]">
          <div className="flex justify-between text-[13px] text-[var(--ink-text-muted)] mb-2">
            <span>Subtotal</span>
            <span className="font-[var(--font-mono)]">{naira(subtotal)}</span>
          </div>
          <div className="flex justify-between text-[13px] text-[var(--ink-text-muted)] mb-2">
            <span>VAT ({(vatRate * 100).toFixed(1)}%)</span>
            <span className="font-[var(--font-mono)]">{naira(vat)}</span>
          </div>
          <div className="flex justify-between font-[var(--font-display)] text-[24px] font-medium mt-2 pt-2.5 border-t border-[var(--line)]">
            <span>Total</span>
            <span>{naira(total)}</span>
          </div>

          {sentToBar ? (
            <div className="mt-4">
              <div className={`text-[13px] rounded-[var(--radius)] px-4 py-3 text-center mb-2 ${offlineQueued ? 'bg-[var(--warning-bg)] text-[var(--warning)]' : 'bg-[var(--success-bg)] text-[var(--success)]'}`}>
                {offlineQueued ? 'Saved offline — will sync when back online' : hasTables ? 'Sent to bar and saved' : 'Sale saved'}
              </div>
              {printError && <p className="text-[12px] text-[var(--danger)] mb-2">{printError}</p>}
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" disabled={printing} onClick={() => handlePrint('bluetooth')}>
                  {printing === 'bluetooth' ? 'Printing…' : 'Print (Bluetooth)'}
                </Button>
                <Button variant="secondary" className="flex-1" disabled={printing} onClick={() => handlePrint('serial')}>
                  {printing === 'serial' ? 'Printing…' : 'Print (Cable)'}
                </Button>
              </div>
            </div>
          ) : (
            <>
            {saleError && (
              <div role="alert" className="mt-4 flex items-start justify-between gap-3 text-[13px] rounded-[var(--radius)] px-4 py-3 bg-[var(--danger-bg)] text-[var(--danger)]">
                <span>{saleError}</span>
                <button onClick={() => setSaleError(null)} aria-label="Dismiss message" className="shrink-0">✕</button>
              </div>
            )}
            <Button
              variant="primary"
              size="lg"
              className="w-full mt-4"
              disabled={cart.length === 0 || saving}
              onClick={sendToBar}
            >
              {saving ? 'Sending…' : hasTables ? 'Send to bar →' : 'Complete sale →'}
            </Button>
            </>
          )}

          {cart.length > 0 && (
            <Button variant="ghost" size="sm" className="w-full mt-2" onClick={clearOrder}>
              {sentToBar ? 'New order' : 'Clear order'}
            </Button>
          )}

          {queuedSales.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[var(--line)]">
              <div className="text-[11px] uppercase tracking-wide text-[var(--ink-text-muted)] mb-2">
                Offline queue ({queuedSales.length})
              </div>
              {queuedSales.map((s) => (
                <div key={s.localId} className="bg-[var(--surface-3)] rounded-[var(--radius-sm)] p-3 mb-2">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[12px] font-[var(--font-mono)]">{naira(s.total)}</span>
                    <Badge tone={s.status === 'failed' ? 'danger' : 'warning'}>
                      {s.status === 'failed' ? 'Failed' : 'Pending sync'}
                    </Badge>
                  </div>
                  {s.errorMessage && (
                    <p className="text-[11px] text-[var(--danger)] mb-2">{s.errorMessage}{s.status === 'failed' && ' · Retrying automatically.'}</p>
                  )}
                  {s.status === 'failed' && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" disabled={retrying === s.localId} onClick={() => handleRetrySale(s.localId)}>
                        {retrying === s.localId ? 'Retrying…' : 'Retry'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDismissSale(s)}>Discard</Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
