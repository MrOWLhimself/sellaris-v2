import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { deviceKey } from '@/lib/floor'
import { isNetworkError } from '@/lib/errors'
import { naira } from '@/lib/format'
import { buildMenu } from '@/lib/menu'
import { queueSale } from '@/lib/offlineQueue'
import { ItemOptions } from '@/components/pos/ItemOptions'
import { AllergyField, AllergyNote } from '@/components/OrderNotes'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Loading, Modal } from '@/components/ui/Kit'
import { useServe } from '@/pages/floor/Serve'

const read = (store, key) => { try { return JSON.parse(store.getItem(key)) } catch { return null } }
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)) } catch { /* storage full */ } }

// Quick ordering: tap items, look once, send.
export default function OrderPad() {
  const { id, label: named } = useParams()
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { data: home, bump } = useServe()
  const navigate = useNavigate()
  const bill = home.open.find((o) => o.id === id)
  const label = named || bill?.label || 'this table'
  const menuKey = `sellaris-floor-menu-${activeBranchId}`; const draftKey = `sellaris-floor-draft-${staff.id}-${id || named}`
  const [raw, setRaw] = useState(() => read(localStorage, menuKey))
  const [error, setError] = useState(null)
  const [cart, setCart] = useState(() => read(localStorage, draftKey)?.cart || [])
  const [allergy, setAllergy] = useState(() => read(localStorage, draftKey)?.allergy || '')
  const key = useRef(read(localStorage, draftKey)?.key || crypto.randomUUID())
  const [category, setCategory] = useState(null)
  const [search, setSearch] = useState('')
  const [choosing, setChoosing] = useState(null)
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    rpc('floor_menu', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_device: deviceKey() }).then((m) => { setRaw(m); write(localStorage, menuKey, m) }).catch((e) => { if (!raw) setError(e.message) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff.tenant_id, activeBranchId])
  // Survives a locked tablet or a closed page.
  useEffect(() => { if (cart.length) write(localStorage, draftKey, { cart, allergy, key: key.current }); else localStorage.removeItem(draftKey) }, [cart, allergy, draftKey])

  const menu = useMemo(() => (raw ? buildMenu(raw) : []), [raw])
  if (error && !raw) return <ErrorText>{error}</ErrorText>
  if (!raw) return <Loading />
  const inCart = (itemId) => cart.filter((l) => l.item_id === itemId).reduce((s, l) => s + l.qty, 0)
  const soldOut = (i) => (i.hasVariants ? i.variants.every(soldOut) : i.track_stock !== false && Number(i.stock) - inCart(i.id) <= 0)
  const cats = raw.categories.filter((c) => menu.some((i) => i.category_id === c.id))
  const q = search.trim().toLowerCase()
  const shown = menu.filter((i) => (q ? [i, ...i.variants].some((x) => x.name.toLowerCase().includes(q)) : !category || i.category_id === category))
  const total = cart.reduce((s, l) => s + l.price * l.qty, 0); const count = cart.reduce((s, l) => s + l.qty, 0)

  function add({ item, qty = 1, modifiers = [], note = '', price = Number(item.price) }) {
    const k = [item.id, ...modifiers.map((m) => m.id).sort(), note].join('|')
    setCart((c) => (c.some((l) => l.key === k) ? c.map((l) => (l.key === k ? { ...l, qty: l.qty + qty } : l)) : [...c, { key: k, item_id: item.id, name: item.name, price, qty, note, modifiers: modifiers.map((m) => ({ id: m.id, name: m.name, price: Number(m.price) })) }]))
  }
  const change = (k, patch) => setCart((c) => c.map((l) => (l.key === k ? { ...l, ...patch } : l)).filter((l) => l.qty > 0))
  const tap = (i) => (i.hasVariants || i.groups.length ? setChoosing(i) : add({ item: i }))
  function finish(to) { localStorage.removeItem(draftKey); setCart([]); bump(); navigate(to, { replace: true }) }
  async function send() {
    setBusy(true); setError(null)
    const payload = { order_id: id || null, table_label: id ? null : named, order_type: 'table', allergy: allergy.trim() || null, items: cart.map((l) => ({ item_id: l.item_id, qty: l.qty, options: l.modifiers.map((m) => m.id), note: l.note?.trim() || null })) }
    try {
      if (!navigator.onLine) throw new Error('Failed to fetch')
      const r = await rpc('floor_order', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_sale: payload, p_key: key.current, p_device: deviceKey() })
      finish(`/serve/bill/${r.id}`)
    } catch (e) {
      if (!isNetworkError(e)) { setError(e.message); setBusy(false); return }
      await queueSale({ rpc: 'floor_order', staffId: staff.id, tenantId: staff.tenant_id, branchId: activeBranchId, idempotencyKey: key.current, payload, total, label, cartLines: cart })
      finish('/serve')
    }
  }
  const chip = (on) => `shrink-0 px-4 h-11 rounded-full text-[15px] ${on ? 'bg-[var(--fill)] text-[var(--on-fill)]' : 'bg-[var(--surface)] border border-[var(--line-strong)]'}`

  return (
    <div className="pb-20">
      <div className="flex items-center justify-between gap-3 mb-3"><h1 className="font-display text-[20px] font-semibold">{label}</h1><Button variant="ghost" className="h-11" onClick={() => navigate(id ? `/serve/bill/${id}` : '/serve')}>Back</Button></div>
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the menu" aria-label="Search the menu" className="h-12 text-[16px] mb-3" />
      {!q && <div className="no-bar flex gap-2 overflow-x-auto pb-3 -mx-4 px-4"><button className={chip(!category)} aria-pressed={!category} onClick={() => setCategory(null)}>All</button>{cats.map((c) => <button key={c.id} className={chip(category === c.id)} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>{c.name}</button>)}</div>}
      {!shown.length && <p className="text-[15px] text-[var(--ink-text-muted)] py-6">Nothing matches.</p>}
      <ul className="panel px-4 divide-y divide-[var(--line)]">{shown.map((i) => {
        const out = soldOut(i); const n = i.hasVariants ? i.variants.reduce((s, v) => s + inCart(v.id), 0) : inCart(i.id); const prices = i.variants.map((v) => v.price)
        return (
          <li key={i.id}><button type="button" disabled={out && !n} onClick={() => !out && tap(i)} className="w-full min-h-15 py-2.5 flex items-center justify-between gap-3 text-left disabled:opacity-45">
            <span><span className="block text-[17px] font-semibold">{i.name}</span><span className="block text-[14px] text-[var(--ink-text-muted)]">{prices.length ? `from ${naira(Math.min(...prices))}` : naira(i.price)}{out ? ', finished' : ''}</span></span>
            <span aria-label={n ? `${n} added` : undefined} className={`shrink-0 min-w-11 h-11 px-3 rounded-full flex items-center justify-center text-[18px] font-medium ${n ? 'bg-[var(--fill)] text-[var(--on-fill)]' : 'bg-[var(--surface-2)] text-[var(--brand)]'}`}>{n || '+'}</span></button></li>
        )
      })}</ul>
      {cart.length > 0 && !review && <button type="button" onClick={() => { setError(null); setReview(true) }} className="fixed z-20 lift-19 inset-x-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[480px] h-14 rounded-[var(--radius)] bg-[var(--fill)] text-[var(--on-fill)] px-5 flex items-center justify-between text-[17px] font-medium shadow-lg"><span>Check {count} item{count === 1 ? '' : 's'}</span><span>{naira(total)}</span></button>}
      {choosing && <ItemOptions item={choosing} soldOut={soldOut} onClose={() => setChoosing(null)} onAdd={(l) => { setChoosing(null); add(l) }} />}
      {review && (
        <Modal title={`Order for ${label}`} onClose={() => setReview(false)}>
          {!cart.length && <p className="text-[15px] text-[var(--ink-text-muted)]">Nothing to send.</p>}
          <ul className="divide-y divide-[var(--line)]">{cart.map((l) => (
            <li key={l.key} className="py-3"><div className="flex items-center justify-between gap-3"><span className="text-[16px]">{l.name}{l.modifiers.length > 0 && <span className="block text-[14px] text-[var(--ink-text-muted)]">{l.modifiers.map((m) => m.name).join(', ')}</span>}</span>
              <span className="flex items-center gap-1 shrink-0"><button type="button" aria-label={`Remove one ${l.name}`} className="w-11 h-11 rounded-full bg-[var(--surface-2)] text-[20px]" onClick={() => change(l.key, { qty: l.qty - 1 })}>−</button><span className="w-9 text-center text-[17px]">{l.qty}</span><button type="button" aria-label={`Add one ${l.name}`} className="w-11 h-11 rounded-full bg-[var(--surface-2)] text-[20px]" onClick={() => change(l.key, { qty: l.qty + 1 })}>+</button></span></div>
              <Input value={l.note || ''} maxLength={200} onChange={(e) => change(l.key, { note: e.target.value })} placeholder="Note, e.g. no pepper" aria-label={`Note for ${l.name}`} className="mt-2 text-[16px]" /></li>
          ))}</ul>
          {bill?.allergy && <AllergyNote text={bill.allergy} className="mt-2" />}
          <AllergyField className="mt-3" label={bill?.allergy ? 'Another allergy at this table' : 'Allergy at this table'} value={allergy} onChange={setAllergy} />
          <div className="mt-3"><ErrorText>{error}</ErrorText></div>
          <Button variant="primary" className="w-full h-14 text-[17px] mt-1" disabled={busy || !cart.length} onClick={send}>{busy ? 'Sending…' : 'Send order'}</Button>
        </Modal>
      )}
    </div>
  )
}
