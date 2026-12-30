import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Modal, Muted, useSave } from '@/components/ui/Kit'
import { ItemOptions } from '@/components/pos/ItemOptions'
import { AllergyField, AllergyNote, WantedField } from '@/components/OrderNotes'
import { PayDialog } from '@/components/pos/PayDialog'
import { PrintButtons, ReceiptSheet } from '@/components/ReceiptSheet'
import { Scanner, canScan } from '@/components/Scanner'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, getSettings, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { hasTool } from '@/lib/tools'
import { naira, whenText } from '@/lib/format'
import { readWeightBarcode, saleTotals } from '@/lib/money'
import { buildMenu } from '@/lib/menu'
import { listPrice } from '@/lib/prices'
import { PrescriptionDialog } from '@/components/pos/PrescriptionDialog'
import { queueSale, getAllQueuedSales, retrySale, removeSale } from '@/lib/offlineQueue'
import { syncPendingSales } from '@/lib/offlineSync'
import { sellingPlaces } from '@/lib/business'
import { isNetworkError } from '@/lib/errors'
import { logAudit } from '@/lib/audit'

const ORDER_TYPES = [
  { value: 'table', label: 'Table', tables: true },
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'takeaway', label: 'Takeaway' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'bar_tab', label: 'Bar tab', tables: true },
]

// Last menu seen on this device, so the till still opens without internet.
const menuKey = (branchId) => `sellaris-till-${branchId}`
const draftKey = (branchId, staffId) => `sellaris-draft-${branchId}-${staffId}`
function readStore(store, key) {
  try { return JSON.parse(store.getItem(key)) } catch { return null }
}
function writeStore(store, key, value) {
  try { store.setItem(key, JSON.stringify(value)) } catch { /* storage full or blocked */ }
}

async function loadTill(staff, branchId) {
  const tenantId = staff.tenant_id
  const extra = (tool, build) => (hasTool(staff, tool) ? getAll(build) : [])
  const [settings, categories, items, stock, groups, links, tables, units, parts, priceLists, listPrices] = await Promise.all([
    getSettings(tenantId),
    get(supabase.from('categories').select('id, name, sort_order, station').eq('tenant_id', tenantId).order('sort_order')),
    getAll(() => supabase.from('items').select('id, name, price, low_stock_threshold, category_id, representation_type, color, image_url, sku, barcode, track_stock, is_active, parent_item_id, variant_label, prescription, directions')
      .eq('tenant_id', tenantId).is('archived_at', null).order('name').order('id')),
    getAll(() => supabase.from('item_stock').select('item_id, stock').eq('branch_id', branchId).order('item_id')),
    get(supabase.from('modifier_groups').select('id, name, min_select, max_select, modifier_options(id, name, price, sort_order)').eq('tenant_id', tenantId).order('name')),
    getAll(() => supabase.from('item_modifier_groups').select('item_id, group_id').order('item_id').order('group_id')),
    get(supabase.from('dining_tables').select('id, name, area, seats').eq('branch_id', branchId).order('sort').order('name')),
    extra('packs', () => supabase.from('item_units').select('id, item_id, name, size, price, barcode').eq('tenant_id', tenantId).order('size').order('id')),
    extra('combos', () => supabase.from('combo_parts').select('combo_id, part_id, qty').eq('tenant_id', tenantId).order('combo_id').order('part_id')),
    extra('wholesale', () => supabase.from('price_lists').select('id, name, percent_off').eq('tenant_id', tenantId).order('name').order('id')),
    extra('wholesale', () => supabase.from('price_list_prices').select('id, list_id, item_id, unit_id, price').eq('tenant_id', tenantId).order('id')),
  ])
  const { vat_rate, payment_types, settings: s } = settings
  return {
    vatRate: Number(vat_rate ?? 0.075), paymentTypes: payment_types.length ? payment_types : ['cash'], settings: s, categories, items, links, tables, units, parts, priceLists, listPrices,
    stock: Object.fromEntries(stock.map((r) => [r.item_id, Number(r.stock)])),
    groups: groups.map((g) => ({ ...g, options: [...g.modifier_options].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)) })),
  }
}

export default function POS() {
  const { staff } = useAuth()
  const { activeBranchId, availableBranches } = useBranch()
  const isFinance = can(staff, 'finance')
  const hasTables = !!staff.enabledModules?.includes('bar_flow')
  const branchName = availableBranches.find((b) => b.id === activeBranchId)?.name || staff.branchName

  const [till, setTill] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [scanNote, setScanNote] = useState(null)
  const [online, setOnline] = useState(navigator.onLine)

  const [lines, setCart] = useState([])
  const [label, setLabel] = useState('')
  const [orderType, setOrderType] = useState(hasTables ? 'table' : 'walk_in')
  const [phone, setPhone] = useState('')
  const [customer, setCustomer] = useState(null)
  const [discount, setDiscount] = useState(null)
  const [ticket, setTicket] = useState(null) // open ticket being added to
  const [allergy, setAllergy] = useState(null) // null while nobody has asked
  const [wanted, setWanted] = useState(null) // the time it should be ready
  const [rx, setRx] = useState(null) // the prescription for this sale
  const [after, setAfter] = useState(null) // what to do once it is written down
  const saleKey = useRef(null)

  const [dialog, setDialog] = useState(null) // options | pay | tickets | scan | discount
  const [choosing, setChoosing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saleError, setSaleError] = useState(null)
  const [done, setDone] = useState(null) // { receipt, offline, change }
  const [openReceipt, setOpenReceipt] = useState(null)
  const [queuedSales, setQueuedSales] = useState([])
  const [retrying, setRetrying] = useState(null)
  const searchRef = useRef(null)
  const showCart = useRef(null)
  const [cartInView, setCartInView] = useState(false)

  // ---------- Loading ----------
  useEffect(() => {
    let cancelled = false
    if (!activeBranchId) { setLoadError('No store is assigned to you yet. Ask the owner to assign you to one.'); return }
    setLoadError(null)
    const cached = readStore(localStorage, menuKey(activeBranchId))
    setTill(cached)
    loadTill(staff, activeBranchId).then((fresh) => {
      if (cancelled) return
      setTill(fresh)
      writeStore(localStorage, menuKey(activeBranchId), fresh)
    }).catch((e) => { if (!cancelled && !cached) setLoadError(e.message) })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.tenant_id, activeBranchId, reloadKey])

  // An unfinished order survives a refresh, with the same sale key.
  useEffect(() => {
    const d = activeBranchId && readStore(sessionStorage, draftKey(activeBranchId, staff.id))
    resetOrder()
    if (d?.cart?.length) {
      setCart(d.cart); setLabel(d.label); setOrderType(d.orderType); setPhone(d.phone); setCustomer(d.customer); setDiscount(d.discount); setTicket(d.ticket); setRx(d.rx || null); setAllergy(d.allergy ?? null); setWanted(d.wanted ?? null)
      saleKey.current = d.key
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBranchId, staff.id])
  const saveDraft = useCallback(() => {
    if (activeBranchId) writeStore(sessionStorage, draftKey(activeBranchId, staff.id), done ? null : { cart: lines, label, orderType, phone, customer, discount, ticket, rx, allergy, wanted, key: saleKey.current })
  }, [activeBranchId, staff.id, lines, label, orderType, phone, customer, discount, ticket, rx, allergy, wanted, done])
  useEffect(saveDraft, [saveDraft])

  const refreshQueue = useCallback(async () => {
    setQueuedSales((await getAllQueuedSales()).filter((s) => s.branchId === activeBranchId))
  }, [activeBranchId])
  useEffect(() => {
    refreshQueue()
    const timer = setInterval(refreshQueue, 5000)
    const flip = () => setOnline(navigator.onLine)
    window.addEventListener('online', flip)
    window.addEventListener('offline', flip)
    return () => { clearInterval(timer); window.removeEventListener('online', flip); window.removeEventListener('offline', flip) }
  }, [refreshQueue])

  // A USB scanner types like a keyboard, so send its keys to the search box.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- The order ----------
  const menu = useMemo(() => (till ? buildMenu(till) : []), [till])
  const settings = till?.settings || {}
  // A customer or ticket with a price list pays that list's prices, worked out as the lines are shown.
  const listId = ticket ? ticket.list : customer?.price_list_id
  const priced = (itemId, unitId, usual) => listPrice(till, listId, itemId, unitId, usual)
  const cart = lines.map((l) => ({ ...l, price: priced(l.item_id, l.unit?.id, l.base ?? l.price) + (l.base == null ? 0 : l.modifiers.reduce((s, m) => s + m.price, 0)) }))
  const partsOf = (id) => till.parts?.filter((p) => p.combo_id === id) || []
  const inCart = (id) => cart.filter((l) => l.item_id === id).reduce((s, l) => s + l.qty, 0)
  const stockOf = (i) => till.stock[i.id] ?? 0
  const soldOut = (i) => (i.hasVariants ? i.variants.every((v) => soldOut(v)) : (i.track_stock !== false && stockOf(i) <= 0) || partsOf(i.id).some((p) => { const x = till.items.find((y) => y.id === p.part_id); return x && x.track_stock !== false && stockOf(x) < Number(p.qty) }))
  const packOut = (i, u) => i.track_stock !== false && stockOf(i) < u.size
  const needsRx = hasTool(staff, 'pharmacy') && cart.some((l) => till?.items.find((i) => i.id === l.item_id)?.prescription)
  // Asks for the prescription first when something in the order needs one.
  function begin(next) { setSaleError(null); if (needsRx && !rx) { setAfter(next); setDialog('rx'); return } if (next === 'pay' && totals.total > 0) setDialog('pay'); else save() }
  const totals = saleTotals(cart, till?.vatRate ?? 0, discount)

  function changed() { saleKey.current = null; setSaleError(null) }
  function resetOrder() {
    setCart([]); setLabel(''); setPhone(''); setCustomer(null); setDiscount(null); setTicket(null); setRx(null); setAllergy(null); setWanted(null); setDone(null); setDialog(null); changed()
  }

  function addLine({ item, unit = null, qty = 1, modifiers = [], note = '' }) {
    const key = [item.id, ...(unit ? [unit.id] : []), ...modifiers.map((m) => m.id).sort(), note].join('|')
    if (done) resetOrder() // the last order is saved: never sell it twice
    else changed()
    setCart((prev) => {
      const now = done ? [] : prev
      const at = now.find((l) => l.key === key)
      if (at) return now.map((l) => (l === at ? { ...l, qty: Math.round((l.qty + qty) * 100) / 100 } : l))
      return [...now, { key, item_id: item.id, name: unit ? `${item.name}, ${unit.name}` : item.name, unit: unit && { id: unit.id, name: unit.name, size: Number(unit.size) }, base: Number(unit ? unit.price : item.price), qty, note, modifiers: modifiers.map((m) => ({ id: m.id, name: m.name, price: Number(m.price) })) }]
    })
  }
  function tapItem(item) {
    if (soldOut(item)) return
    if (item.hasVariants || item.groups.length || item.units.length) { setChoosing(item); setDialog('options') } else addLine({ item })
  }
  // The ticket's customer may have their own prices.
  function openTicket(t, name) {
    setTicket({ id: t.id, label: name })
    if (till.priceLists?.length) get(supabase.from('orders').select('customers(price_list_id)').eq('id', t.id).maybeSingle()).then((o) => setTicket((x) => (x?.id === t.id ? { ...x, list: o?.customers?.price_list_id } : x))).catch(() => {})
  }
  function setQty(key, qty) {
    changed()
    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, qty: Math.round(qty * 100) / 100 } : l)).filter((l) => l.qty > 0))
  }

  function findCode(code) {
    const c = code.trim().toLowerCase()
    const match = (x) => till.items.find((i) => i.is_active && ((i.barcode || '').toLowerCase() === x || (i.sku || '').toLowerCase() === x))
    const exact = match(c)
    if (exact) return { item: exact, qty: 1 }
    const unit = till.units?.find((u) => (u.barcode || '').toLowerCase() === c); const whole = unit && till.items.find((i) => i.id === unit.item_id && i.is_active)
    if (whole) return { item: whole, unit, qty: 1 }
    const w = settings.weight_embedded_barcodes && readWeightBarcode(c)
    const item = w && (match(w.itemCode) || match(String(Number(w.itemCode))))
    return item ? { item, qty: w.qty } : null
  }
  function applyCode(code) {
    const hit = findCode(code)
    if (!hit) { setScanNote({ bad: true, text: `No item has the code ${code.trim()}.` }); return false }
    if (soldOut(hit.item) || (hit.unit && packOut(hit.item, hit.unit))) { setScanNote({ bad: true, text: hit.unit && !soldOut(hit.item) ? `There is not enough ${hit.item.name} for one ${hit.unit.name}.` : `${hit.item.name} is out of stock.` }); return true }
    const top = menu.find((m) => m.id === (hit.item.parent_item_id || hit.item.id))
    if (top?.groups.length) { setChoosing({ ...top, ...hit.item, price: Number(hit.item.price), variants: [], units: hit.unit ? [{ ...hit.unit, size: Number(hit.unit.size), price: Number(hit.unit.price) }] : top.units, unit: hit.unit && { ...hit.unit, size: Number(hit.unit.size), price: Number(hit.unit.price) }, groups: top.groups }); setDialog('options') } else addLine(hit)
    setScanNote({ text: `Added ${hit.item.name}${hit.unit ? `, ${hit.unit.name}` : ''}${hit.qty !== 1 ? `, ${hit.qty}` : ''}.` })
    return true
  }
  function submitSearch(e) {
    e.preventDefault()
    if (!search.trim()) return
    if (findCode(search)) { applyCode(search); setSearch(''); return }
    if (visible.length === 1) { tapItem(visible[0]); setSearch(''); setScanNote(null) } else if (!visible.length) applyCode(search)
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (q) return menu.filter((i) => [i, ...i.variants].some((x) => `${x.name} ${x.sku || ''} ${x.barcode || ''}`.toLowerCase().includes(q)))
    if (category === 'All') return menu
    const cat = till?.categories.find((c) => c.name === category)
    return menu.filter((i) => i.category_id === cat?.id)
  }, [search, menu, category, till])

  async function lookUpCustomer() {
    const p = phone.trim()
    if (!p || !navigator.onLine) { setCustomer(null); return }
    const { data } = await supabase.from('customers').select('id, name, phone, loyalty_points, price_list_id, allergy').eq('tenant_id', staff.tenant_id).in('phone', samePhone(p)).is('archived_at', null).order('created_at').limit(1)
    const found = data?.[0]
    const [wallet, packs] = found ? await Promise.all([rpc('wallet_info', { p_customer_id: found.id }).then((w) => Number(w.balance), () => 0), hasTool(staff, 'appointments') ? rpc('package_info', { p_customer_id: found.id }).then((r) => r.filter((p) => p.state === 'active'), () => []) : []]) : [0, []]
    setCustomer(found ? { ...found, points: Number(found.loyalty_points), wallet, visits: packs.filter((p) => p.kind === 'visits') } : null)
    const member = packs.filter((p) => p.kind === 'member').sort((a, b) => b.percent_off - a.percent_off)[0]
    if (member) { saleKey.current = null; setDiscount((d) => d || { member: member.id, type: 'percent', value: Number(member.percent_off), reason: member.name }) }
  }

  // ---------- Second screen ----------
  useEffect(() => {
    if (!settings.customer_display || !('BroadcastChannel' in window)) return
    const ch = new BroadcastChannel('sellaris-display')
    const send = () => ch.postMessage({ business: staff.businessName, thanks: !!done, lines: done ? [] : cart, ...totals })
    ch.onmessage = (e) => { if (e.data === 'hello') send() }
    send()
    return () => ch.close()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, customer, discount, done, till])

  // ---------- Saving ----------
  async function save({ payments = [], points = 0, change = 0 } = {}) {
    if (!cart.length || saving) return
    if (wanted && !ticket && new Date(wanted) <= new Date()) { setSaleError('Choose a time that has not passed.'); return }
    if (!payments.length && !points && totals.total > 0 && !ticket && !label.trim()) {
      setSaleError(hasTables ? 'Enter the table or a name for this ticket first.' : 'Enter a name for this ticket first.'); return
    }
    setSaving(true); setSaleError(null)
    // One key per order. A retry of the same order can never sell it twice.
    saleKey.current ??= crypto.randomUUID()
    saveDraft()
    const payload = {
      order_id: ticket?.id || null, table_label: label.trim() || null, order_type: orderType,
      customer_id: customer?.id || null, customer_phone: phone.trim() || null, discount: ticket ? null : discount, points,
      items: cart.map((l) => ({ item_id: l.item_id, unit_id: l.unit?.id || null, qty: l.qty, options: l.modifiers.map((m) => m.id), note: l.note || null })), payments, ...(allergy?.trim() ? { allergy: allergy.trim() } : {}), ...(wanted && !ticket ? { wanted_at: wanted } : {}), ...(needsRx && rx ? { prescription: rx } : {}),
    }
    try {
      if (!navigator.onLine) throw new Error('Failed to fetch')
      const receipt = await rpc('till_sale', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_sale: payload, p_key: saleKey.current })
      setDone({ receipt, change, added: !!ticket })
      getAll(() => supabase.from('item_stock').select('item_id, stock').eq('branch_id', activeBranchId).order('item_id'))
        .then((rows) => setTill((t) => ({ ...t, stock: Object.fromEntries(rows.map((r) => [r.item_id, Number(r.stock)])) }))).catch(() => {})
    } catch (e) {
      if (!isNetworkError(e) || points > 0) { setSaleError(isNetworkError(e) ? 'Points can only be spent while online.' : e.message); setSaving(false); return }
      await queueSale({ tenantId: staff.tenant_id, branchId: activeBranchId, idempotencyKey: saleKey.current, payload, total: totals.total, cartLines: cart })
      setTill((t) => {
        const stock = { ...t.stock }
        const take = (id, n) => { stock[id] = (stock[id] ?? 0) - n }
        for (const l of cart) { take(l.item_id, l.qty * (l.unit?.size || 1)); for (const p of partsOf(l.item_id)) take(p.part_id, l.qty * Number(p.qty)) }
        const next = { ...t, stock }
        writeStore(localStorage, menuKey(activeBranchId), next)
        return next
      })
      setDone({
        offline: true, change, added: !!ticket,
        receipt: {
          branch: branchName, staff: staff.name, table_label: label.trim() || ticket?.label, opened_at: new Date().toISOString(), customer: customer || (phone.trim() ? { phone: phone.trim() } : null),
          lines: cart.map((l) => ({ ...l, unit_price: l.price })), payments: payments.map((p) => ({ ...p, status: 'pending' })), ...totals,
        },
      })
      refreshQueue()
    }
    saleKey.current = null
    setSaving(false)
    setDialog(null)
  }

  async function retry(localId) {
    setRetrying(localId)
    await retrySale(localId)
    await syncPendingSales(sellingPlaces(staff))
    await refreshQueue()
    setRetrying(null)
  }
  async function discard(sale) {
    if (!window.confirm(`Discard this ${naira(sale.total)} sale? It will never be recorded as a sale.`)) return
    await removeSale(sale.localId)
    logAudit('offline_sale_discarded', {
      total: sale.total, error: sale.errorMessage, soldAt: sale.createdAt, items: sale.cartLines?.map((l) => ({ name: l.name, qty: l.qty })),
    }, sale.tenantId)
    refreshQueue()
  }

  // On a phone the floating bar leads to the order; once there it would cover the buttons.
  const loaded = !!till
  // Runs once the prescription is part of this order.
  useEffect(() => { if (after === 'go' && rx) { setAfter(null); save() } })
  useEffect(() => {
    if (!loaded || !showCart.current) return
    const watch = new IntersectionObserver(([e]) => setCartInView(e.isIntersecting), { rootMargin: '0px 0px -360px 0px' })
    watch.observe(showCart.current)
    return () => watch.disconnect()
  }, [loaded])

  if (loadError) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center text-center gap-3">
        <p className="text-[14px] text-[var(--danger)] max-w-[360px]">{loadError}</p>
        <Button size="sm" onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>
      </div>
    )
  }
  if (!till) return <div className="min-h-[400px] flex items-center justify-center text-[14px] text-[var(--ink-text-muted)]">Loading menu…</div>

  const limit = Number(settings.till_discount_limit || 0)
  const types = ORDER_TYPES.filter((t) => hasTables || !t.tables)
  const chip = (on) => `shrink-0 px-4 h-10 rounded-full text-[14.5px] transition-colors ${on ? 'bg-[var(--fill)] text-[var(--on-fill)] font-semibold' : 'bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--line-strong)] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)]'}`
  const food = hasTool(staff, 'bar_flow')
  const count = cart.reduce((s, l) => s + (Number.isInteger(l.qty) ? l.qty : 1), 0)

  return (
    <div className="night-glow grid grid-cols-1 md:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)] -mx-4 -mt-4 md:-m-8 md:min-h-dvh">
      <div className="flex flex-col min-w-0">
        <div className="on-night px-4 pt-5 md:px-7 md:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="font-display text-[32px] md:text-[38px] leading-[1.05] tracking-[-0.035em] font-semibold">{ticket ? `Adding to ${ticket.label}` : 'New sale'}</h1>
            <Muted>{branchName}</Muted>
          </div>
          <div className="flex gap-2">
            {settings.customer_display && <Button size="sm" onClick={() => window.open('#/display', 'sellaris-display', 'width=1000,height=700')}>Customer screen</Button>}
            {till.tables?.length > 0 && <Button size="sm" onClick={() => setDialog('tables')} disabled={!online}>Tables</Button>}
            <Button size="sm" onClick={() => setDialog('tickets')} disabled={!online}>Open tickets</Button>
          </div>
        </div>

        <form onSubmit={submitSearch} className="paper flex gap-2 mb-4">
          <Input ref={searchRef} value={search} onChange={(e) => { setSearch(e.target.value); setScanNote(null) }} placeholder="Search or scan a barcode" aria-label="Search or scan" autoComplete="off" />
          {canScan() && <Button type="button" onClick={() => setDialog('scan')}>Scan</Button>}
        </form>
        {scanNote && <p role="status" className={`text-[14px] mb-3 ${scanNote.bad ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'}`}>{scanNote.text}</p>}

        {!search.trim() && (
          <div className="no-bar flex gap-2 overflow-x-auto pb-5">
            {['All', ...till.categories.map((c) => c.name)].map((c) => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>{c}</button>)}
          </div>
        )}
        </div>
        <div className="flex-1 bg-[var(--ink)] rounded-t-[26px] md:rounded-t-[32px] p-4 pt-5 md:p-7">

        {visible.length === 0 ? (
          <p className="text-[14px] text-[var(--ink-text-muted)]">{search.trim() ? 'Nothing matches that search.' : menu.length ? 'No items in this category yet.' : 'No items yet. Add them in Inventory.'}</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] md:grid-cols-[repeat(auto-fill,minmax(172px,1fr))] gap-3 md:gap-4">
            {visible.map((item) => {
              const out = soldOut(item)
              const low = !item.hasVariants && item.track_stock !== false && stockOf(item) <= item.low_stock_threshold
              const prices = item.variants.map((v) => v.price)
              return (
                <button key={item.id} onClick={() => tapItem(item)} disabled={out}
                  className={`flex flex-col items-stretch justify-start text-left bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow-card)] rounded-[20px] overflow-hidden transition-[border-color,transform] active:scale-[0.98] ${out ? 'opacity-40 cursor-not-allowed' : 'hover:border-[var(--brand-bright)]'}`}>
                  {item.representation_type === 'image' && item.image_url
                    ? <img src={item.image_url} alt="" loading="lazy" className="w-full h-32 object-cover" />
                    : <div className="w-full h-32 flex items-center justify-center font-display text-[44px] font-semibold text-white bg-[radial-gradient(120%_120%_at_85%_0%,rgba(255,255,255,0.28)_0%,transparent_60%)]" style={{ backgroundColor: item.color || '#047857' }}>{item.name.charAt(0).toUpperCase()}</div>}
                  <div className="p-3.5">
                    <div className="text-[15px] font-semibold mb-1 leading-snug">{item.name}</div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="tabular-nums text-[14.5px]">{prices.length ? `${Math.min(...prices) !== Math.max(...prices) ? 'from ' : ''}${naira(Math.min(...prices))}` : naira(item.price)}</span>
                      {out ? <Badge tone="danger">Out of stock</Badge> : !done && inCart(item.id) > 0 ? <Badge tone="info">{inCart(item.id)} added</Badge> : low ? <Badge tone="warning">{stockOf(item)} left</Badge> : null}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
        </div>
      </div>

      <div ref={showCart} className="max-md:bg-[var(--ink)] p-4 md:px-6 md:py-7 flex flex-col scroll-mt-14 md:sticky md:top-0 md:max-h-[100dvh] md:overflow-auto">
        <div className="slot md:flex-1 flex flex-col drop-shadow-[0_26px_30px_rgba(3,20,13,0.35)]"><div className="paper ticket mx-2 flex-1 flex flex-col bg-white px-4 md:px-5 pt-5 pb-8">
        {done ? (
          <DonePanel {...{ done, hasTables, openDrawer: done.receipt.payments?.some((p) => p.method === 'cash') }} onNew={resetOrder} onOpen={() => setOpenReceipt(done.receipt.id)} />
        ) : (
          <>
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-display text-[24px] font-semibold">Order</h2>
              {(cart.length > 0 || ticket) && <button onClick={() => { if (!cart.length || window.confirm('Clear this order?')) resetOrder() }} className="text-[14px] text-[var(--ink-text-muted)] hover:text-[var(--danger)]">Clear</button>}
            </div>
            {!ticket && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                <Input value={label} onChange={(e) => { setLabel(e.target.value); changed() }} placeholder={hasTables ? 'Table or name' : 'Name (optional)'} aria-label="Table or name" className="bg-[var(--surface)]" />
                {(hasTables || settings.dining_options) && <Select value={orderType} onChange={(e) => { setOrderType(e.target.value); changed() }} aria-label="Order type" className="bg-[var(--surface)]">{types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}
                <div className="col-span-2">
                  <Input type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setCustomer(null); setDiscount((d) => (d?.member ? null : d)); changed() }} onBlur={lookUpCustomer} placeholder="Customer phone (optional)" aria-label="Customer phone" className="bg-[var(--surface)]" />
                  {customer && <Muted className="block mt-1">{customer.name}, {customer.points} points{customer.wallet > 0 ? `, ${naira(customer.wallet)} in their wallet` : ''}{till.priceLists?.some((p) => p.id === customer.price_list_id) ? `, ${till.priceLists.find((p) => p.id === customer.price_list_id).name} prices` : ''}</Muted>}
                  {customer?.visits?.length > 0 && <Muted className="block mt-1">They have {customer.visits.map((p) => `${Number(p.left)} ${p.item} left`).join(', ')}. Save the order, then open it to use one.</Muted>}
                </div>
              </div>
            )}

            {food && (
              <div className="grid grid-cols-1 gap-2 mb-3">
                {(customer?.allergy || ticket?.allergy) && <AllergyNote text={customer?.allergy || ticket.allergy} />}
                {allergy !== null && <AllergyField value={allergy} autoFocus={!allergy} onChange={(v) => { setAllergy(v); changed() }} />}
                {wanted !== null && !ticket && <WantedField value={wanted} onChange={(v) => { setWanted(v); changed() }} />}
                <div className="flex gap-5 text-[14px] font-medium text-[var(--brand)]">
                  <button type="button" className="min-h-9" onClick={() => { setAllergy(allergy === null ? '' : null); changed() }}>{allergy === null ? 'Add allergy' : 'No allergy'}</button>
                  {!ticket && <button type="button" className="min-h-9" onClick={() => { setWanted(wanted === null ? '' : null); changed() }}>{wanted === null ? 'Order for later' : 'Make it now'}</button>}
                </div>
              </div>
            )}
            {cart.length === 0 ? (
              <p className="flex-1 text-[14px] text-[var(--ink-text-muted)] py-10 text-center">Tap or scan an item to start.</p>
            ) : (
              <ul className="flex-1">
                {cart.map((l) => (
                  <li key={l.key} className="flex items-center justify-between gap-2 py-2.5 border-b border-[var(--line)] text-[14.5px]">
                    <div className="flex-1 min-w-0">
                      <div>{l.name}</div>
                      {(l.modifiers.length > 0 || l.note) && <Muted className="block">{[...l.modifiers.map((m) => m.name), l.note && `“${l.note}”`].filter(Boolean).join(', ')}</Muted>}
                      <Muted>{naira(l.price)} each</Muted>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => setQty(l.key, l.qty - 1)} aria-label={`Remove one ${l.name}`} className="w-9 h-9 rounded-full bg-[var(--surface-3)] text-[16px]">−</button>
                      <input type="number" step="0.01" min="0" aria-label={`Quantity of ${l.name}`} value={l.qty} onFocus={(e) => e.target.select()} onChange={(e) => e.target.value !== '' && Number(e.target.value) > 0 && setQty(l.key, Number(e.target.value))} className="w-11 h-9 text-center bg-transparent tabular-nums text-[14px] rounded-[var(--radius-sm)] focus:outline-2 focus:outline-[var(--brand-bright)] [appearance:textfield]" />
                      <button onClick={() => setQty(l.key, l.qty + 1)} aria-label={`Add one ${l.name}`} className="w-9 h-9 rounded-full bg-[var(--surface-3)] text-[16px]">+</button>
                      <span className="tabular-nums text-[14px] w-[72px] text-right">{naira(l.price * l.qty)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {needsRx && rx && <button type="button" onClick={() => { setAfter(null); setDialog('rx') }} className="text-left text-[14px] mt-3 p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">Prescription for {rx.patient}, from {rx.prescriber}. <span className="font-semibold text-[var(--brand)]">Change</span></button>}
            <div className="pt-4 mt-2">
              <Row label={ticket ? 'New items' : 'Subtotal'} value={naira(totals.subtotal)} />
              {!ticket && cart.length > 0 && online && (
                <Row label={<button onClick={() => setDialog('discount')} className="text-[var(--brand)]">{discount ? `${discount.member ? discount.reason : 'Discount'}${discount.type === 'percent' ? ` ${discount.value}%` : ''}, change` : '+ Add discount'}</button>} value={discount ? `-${naira(totals.discount)}` : ''} />
              )}
              <Row label={`VAT (${(till.vatRate * 100).toFixed(1)}%)`} value={naira(totals.vat)} />
              <div className="flex justify-between font-display text-[34px] leading-tight tracking-[-0.035em] font-semibold mt-3 pt-3 border-t-2 border-dashed border-[#CBD5E1]"><span>{ticket ? 'To add' : 'Total'}</span><span>{naira(totals.total)}</span></div>
              <div className="mt-4">
                {dialog !== 'pay' && <ErrorText>{saleError}</ErrorText>}
                {ticket ? (
                  <Button variant="primary" size="lg" className="w-full" disabled={!cart.length || saving} onClick={() => begin('save')}>{saving ? 'Saving…' : `Add to ${ticket.label}`}</Button>
                ) : (
                  <div className={`grid gap-2 ${hasTables ? 'grid-cols-2' : ''}`}>
                    <Button variant={hasTables ? 'secondary' : 'primary'} size="lg" className={hasTables ? '' : 'order-first'} disabled={!cart.length || saving} onClick={() => begin('pay')}>Pay now</Button>
                    <Button variant={hasTables ? 'primary' : 'secondary'} size="lg" disabled={!cart.length || saving} onClick={() => begin('save')}>{saving && !dialog ? 'Saving…' : hasTables ? 'Send order' : 'Save for later'}</Button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {queuedSales.length > 0 && (
          <section className="mt-6 pt-4 border-t border-[var(--line)]">
            <h2 className="font-display text-[19px] font-semibold mb-2">Waiting to send ({queuedSales.length})</h2>
            {queuedSales.map((s) => (
              <div key={s.localId} className="bg-[var(--surface-3)] rounded-[var(--radius-sm)] p-3 mb-2">
                <div className="flex justify-between items-center"><span className="text-[14px] tabular-nums">{naira(s.total)}</span><Badge tone={s.status === 'failed' ? 'danger' : 'warning'}>{s.status === 'failed' ? 'Refused' : 'Waiting'}</Badge></div>
                {s.errorMessage && <p className="text-[13px] text-[var(--danger)] mt-1">{s.errorMessage} It will be tried again automatically.</p>}
                {s.status === 'failed' && (
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" disabled={retrying === s.localId} onClick={() => retry(s.localId)}>{retrying === s.localId ? 'Trying…' : 'Try now'}</Button>
                    <Button size="sm" variant="ghost" onClick={() => discard(s)}>Discard</Button>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
        </div></div>
      </div>

      {!done && !cartInView && cart.length > 0 && (
        <button onClick={() => showCart.current?.scrollIntoView({ behavior: 'smooth' })} className="md:hidden fixed lift-20 inset-x-4 h-13 rounded-[var(--radius)] bg-[var(--fill)] text-[var(--on-fill)] px-5 flex items-center justify-between text-[15px] font-medium shadow-lg z-10">
          <span>View order, {count} item{count === 1 ? '' : 's'}</span><span>{naira(totals.total)}</span>
        </button>
      )}

      {dialog === 'options' && choosing && <ItemOptions item={choosing} {...{ soldOut, priced, packOut }} onClose={() => setDialog(null)} onAdd={(line) => { setDialog(null); addLine(line) }} />}
      {dialog === 'rx' && <PrescriptionDialog value={rx} items={[...new Map(cart.map((l) => [l.item_id, till.items.find((i) => i.id === l.item_id)])).values()].filter((i) => i?.prescription)} customer={customer} phone={phone} onClose={() => setDialog(null)} onSave={(v) => { setRx(v); changed(); setDialog(null); setAfter(null); if (after === 'pay') setDialog('pay'); else if (after) setAfter('go') }} />}
      {dialog === 'scan' && <Scanner onCode={applyCode} onClose={() => setDialog(null)} />}
      {dialog === 'pay' && <PayDialog tips={food} giftCards={hasTool(staff, 'gift_cards')} total={totals.total} methods={till.paymentTypes} bank={settings.bank_transfer} customer={customer} pointValue={Number(settings.loyalty_point_value ?? 1)} online={online} busy={saving} error={saleError} onClose={() => setDialog(null)} onPay={save} />}
      {dialog === 'discount' && <DiscountDialog {...{ discount, isFinance, limit, customer }} subtotal={totals.subtotal} onClose={() => setDialog(null)} onSave={(d) => { changed(); setDiscount(d); setDialog(null) }} />}
      {dialog === 'tickets' && <Tickets tenantId={staff.tenant_id} branchId={activeBranchId} onClose={() => setDialog(null)} onView={(id) => { setDialog(null); setOpenReceipt(id) }}
        onAdd={(t) => { if (done) resetOrder(); changed(); setDiscount(null); openTicket(t, t.table_label || `receipt ${t.receipt_no}`); setDialog(null) }} />}
      {dialog === 'tables' && <Tables tables={till.tables} tenantId={staff.tenant_id} branchId={activeBranchId} onClose={() => setDialog(null)} onView={(id) => { setDialog(null); setOpenReceipt(id) }}
        onFree={(name) => { if (done || ticket) resetOrder(); changed(); setLabel(name); setOrderType('table'); setDialog(null) }}
        onAdd={(t) => { if (done) resetOrder(); changed(); setDiscount(null); openTicket(t, t.table_label); setDialog(null) }} />}
      {openReceipt && <ReceiptSheet orderId={openReceipt} onClose={() => setOpenReceipt(null)} onChanged={(r) => { setReloadKey((k) => k + 1); setDone((d) => (d?.receipt.id === r.id ? { ...d, receipt: r } : d)) }} />}
    </div>
  )
}

// 0803…, 234803… and +234803… are one person, however the number was first written down.
const samePhone = (p) => { const d = p.replace(/\D/g, '').replace(/^(234|0)/, ''); return d.length === 10 ? [...new Set([p, `0${d}`, `234${d}`, `+234${d}`])] : [p] }
const Row = ({ label, value }) => <div className="flex justify-between text-[14px] text-[var(--ink-text-muted)] mb-2"><span>{label}</span><span className="tabular-nums">{value}</span></div>

function DonePanel({ done, hasTables, onNew, onOpen, openDrawer }) {
  const r = done.receipt
  const paid = (r.payments || []).filter((p) => p.status !== 'rejected').reduce((s, p) => s + Number(p.amount), 0)
  const left = Math.round((r.total - paid) * 100) / 100
  const waiting = (r.payments || []).some((p) => p.status === 'pending')
  return (
    <div role="status">
      <h2 className="font-display text-[26px] font-semibold leading-tight mb-1">{done.offline ? 'Saved on this device' : done.added ? 'Added to the ticket' : left > 0 ? (hasTables ? 'Order sent' : 'Saved for later') : 'Sale complete'}</h2>
      <p className="text-[14px] text-[var(--ink-text-muted)] mb-5">
        {done.offline ? 'It will be sent by itself when the internet returns.' : `Receipt ${r.receipt_no}${r.table_label ? `, ${r.table_label}` : ''}${r.wanted_at ? `, for ${whenText(r.wanted_at)}` : ''}.${waiting ? ' A manager still has to confirm the payment.' : ''}`}
      </p>
      <div className="flex justify-between font-display text-[32px] tracking-[-0.03em] font-semibold mb-1"><span>{done.offline && done.added ? 'Added' : 'Total'}</span><span>{naira(r.total)}</span></div>
      {done.change > 0 && <div className="flex justify-between text-[20px] font-medium text-[var(--success)]"><span>Change to give</span><span>{naira(done.change)}</span></div>}
      {left > 0 && <div className="flex justify-between text-[14px] text-[var(--warning)]"><span>Left to pay</span><span>{naira(left)}</span></div>}
      {!done.offline && r.lines?.some((l) => l.track_serials && l.serials.length < l.qty) && <button type="button" onClick={onOpen} className="w-full text-left mt-4 p-3 rounded-[var(--radius)] bg-[var(--warning-bg)] text-[var(--warning)] text-[14.5px] font-medium">Add the serial numbers of what was sold</button>}
      <div className="grid gap-3 mt-6">
        <Button variant="primary" size="lg" onClick={onNew}>New sale</Button>
        <PrintButtons receipt={r} openDrawer={openDrawer} />
        {!done.offline && <Button onClick={onOpen}>{left > 0 ? 'Take payment or change' : 'Open receipt'}</Button>}
      </div>
    </div>
  )
}

function DiscountDialog({ discount, customer, isFinance, limit, subtotal, onSave, onClose }) {
  const { staff } = useAuth()
  const [type, setType] = useState(discount?.type || 'percent')
  const [value, setValue] = useState(discount?.code || discount?.member ? '' : discount?.value || '')
  const [code, setCode] = useState(discount?.code || '')
  const { busy, error, save } = useSave()
  const [reason, setReason] = useState(discount?.reason || '')
  const pct = type === 'percent' ? Number(value) : subtotal > 0 ? (Number(value) / subtotal) * 100 : 0
  const over = !isFinance && pct > limit + 0.005
  const bad = pct > 100 || pct < 0
  return (
    <Modal title="Discount" onClose={onClose}>
      <form onSubmit={async (e) => { e.preventDefault(); if (code.trim()) { let v; if (await save(async () => { v = await rpc('check_voucher', { p_tenant_id: staff.tenant_id, p_code: code, p_customer_id: customer?.id || null, p_subtotal: subtotal }) })) onSave({ ...v, value: Number(v.value) }); return } onSave(Number(value) > 0 ? { type, value: Number(value), reason } : null) }}>
        <Field label="Offer code" className="mb-4"><Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="If the customer has one" autoComplete="off" /></Field>
        <ErrorText>{error}</ErrorText>
        {!code.trim() && (isFinance || limit > 0) && <><div className="grid grid-cols-2 gap-3 mb-3">
          <Field label="Type"><Select value={type} onChange={(e) => setType(e.target.value)}><option value="percent">Percent</option><option value="flat">Naira</option></Select></Field>
          <Field label={type === 'percent' ? 'Percent off' : 'Naira off'}><Input type="number" min="0" step="any" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        </div>
        <Field label="Reason"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" /></Field>
        {over && <p className="text-[14px] text-[var(--danger)] mt-3">You can give up to {limit}% off. Ask a manager for more.</p>}
        {bad && <p className="text-[14px] text-[var(--danger)] mt-3">The discount is more than the sale.</p>}</>}
        <div className="flex justify-end gap-2 mt-5">
          {discount && <Button type="button" variant="ghost" onClick={() => onSave(null)}>Remove discount</Button>}
          <Button type="submit" variant="primary" disabled={busy || (!code.trim() && (over || bad))}>{busy ? 'Checking…' : 'Apply'}</Button>
        </div>
      </form>
    </Modal>
  )
}

// Tables grouped by area. A table is busy while an open ticket carries its name.
function Tables({ tables, tenantId, branchId, onFree, onAdd, onView, onClose }) {
  const [open, setOpen] = useState(null)
  const [error, setError] = useState(null)
  const [chosen, setChosen] = useState(null)
  useEffect(() => {
    rpc('list_receipts', { p_tenant_id: tenantId, p_branch_id: branchId, p_search: null, p_status: 'open', p_limit: 200, p_offset: 0 }).then(setOpen).catch((e) => setError(e.message))
  }, [tenantId, branchId])
  const at = (t) => (open || []).filter((o) => (o.table_label || '').trim().toLowerCase() === t.name.toLowerCase())
  const areas = [...new Set(tables.map((t) => t.area))]
  if (chosen) return (
    <Modal title={chosen.name} onClose={() => setChosen(null)}>
      <ul className="divide-y divide-[var(--line)] mb-4">{at(chosen).map((o) => <li key={o.id} className="py-3 flex items-center justify-between gap-3"><div><div className="text-[14px] font-medium">Receipt {o.receipt_no}</div><Muted>{naira(o.total)}, {o.staff}</Muted></div><div className="flex gap-2"><Button size="sm" onClick={() => onAdd(o)}>Add items</Button><Button size="sm" variant="primary" onClick={() => onView(o.id)}>Open</Button></div></li>)}</ul>
      <Button onClick={() => onFree(chosen.name)}>Start another bill here</Button>
    </Modal>
  )
  return (
    <Modal title="Tables" onClose={onClose} wide>
      <ErrorText>{error}</ErrorText>
      {!open ? !error && <Muted>Loading…</Muted> : areas.map((a) => (
        <section key={a} className="mb-5"><h3 className="text-[14px] font-medium mb-2">{a}</h3>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">{tables.filter((t) => t.area === a).map((t) => {
            const bills = at(t); const total = bills.reduce((s, o) => s + Number(o.total) - Number(o.paid), 0)
            return <button key={t.id} onClick={() => (bills.length ? setChosen(t) : onFree(t.name))} className={`min-h-20 p-3 rounded-[var(--radius)] text-left border ${bills.length ? 'bg-[var(--fill)] border-[var(--brand)] text-[var(--on-fill)]' : 'bg-[var(--surface-2)] border-[var(--line)] hover:border-[var(--brand)]'}`}>
              <span className="block text-[14px] font-medium">{t.name}</span><span className="block text-[13px] opacity-85">{bills.length ? naira(total) : `Free${t.seats ? `, ${t.seats} seats` : ''}`}</span></button>
          })}</div></section>
      ))}
    </Modal>
  )
}

function Tickets({ tenantId, branchId, onView, onAdd, onClose }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    rpc('list_receipts', { p_tenant_id: tenantId, p_branch_id: branchId, p_search: null, p_status: 'open', p_limit: 200, p_offset: 0 }).then(setRows).catch((e) => setError(e.message))
  }, [tenantId, branchId])
  return (
    <Modal title="Open tickets" onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      {!rows && !error && <Muted>Loading…</Muted>}
      {rows?.length === 0 && <p className="text-[14px] text-[var(--ink-text-muted)]">There are no open tickets in this store.</p>}
      <ul className="divide-y divide-[var(--line)]">
        {rows?.map((t) => (
          <li key={t.id} className="py-3 flex items-center justify-between gap-3">
            <div><div className="text-[14px] font-medium">{t.table_label || t.customer || `Receipt ${t.receipt_no}`}</div><Muted>{naira(t.total)}{Number(t.paid) + Number(t.pending) > 0 ? `, ${naira(t.total - t.paid - t.pending)} left` : ''}, {t.staff}</Muted></div>
            <div className="flex gap-2"><Button size="sm" onClick={() => onAdd(t)}>Add items</Button><Button size="sm" variant="primary" onClick={() => onView(t.id)}>Open</Button></div>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
