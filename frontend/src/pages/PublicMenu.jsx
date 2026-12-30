import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { naira } from '@/lib/format'
import { AllergyField, LaterPicker } from '@/components/OrderNotes'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { GuideTable } from '@/components/ItemExtras'
import { Logo } from '@/components/ui/Logo'
import { ErrorText, Field, Modal, Muted, useLoad, useSave } from '@/components/ui/Kit'

const readSaved = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } }
export const PublicFrame = ({ children }) => <div className="min-h-screen bg-[var(--ink)] text-[var(--ink-text)] px-4 py-8"><div className="max-w-[620px] mx-auto">{children}<div className="flex items-center justify-center gap-2 text-[13px] text-[var(--ink-text-muted)] mt-12 pb-20">Powered by <Logo className="h-4" /></div></div></div>

// An item sold by the pack can still be bought singly when no full pack is left, and the other way round.
export const soldOut = (i) => (i.variants.length ? i.variants.every((v) => v.out) : i.out && !(i.units || []).some((u) => !u.out))

// The basket, kept on the phone until the order is sent. Used by the menu and by every shop template.
export function useBasket(shop, slug, table) {
  const cartKey = `sellaris-basket-${slug}`
  const [cart, setCartState] = useState(() => readSaved(cartKey) || [])
  const [choosing, setChoosing] = useState(null)
  const [checkout, setCheckout] = useState(false)
  const setCart = (c) => { setCartState(c); keep(cartKey, c) }
  const groups = useMemo(() => {
    const by = new Map()
    for (const i of shop?.items || []) { const k = i.category || 'Menu'; by.set(k, [...(by.get(k) || []), i]) }
    return [...by]
  }, [shop])
  const known = new Set((shop?.items || []).flatMap((i) => [i.id, ...i.variants.map((v) => v.id)]))
  const packs = new Set((shop?.items || []).flatMap((i) => (i.units || []).map((u) => u.id)))
  const basket = cart.filter((c) => known.has(c.item_id) && (!c.unit_id || packs.has(c.unit_id)))
  const count = basket.reduce((s, c) => s + c.qty, 0); const sum = basket.reduce((s, c) => s + c.qty * c.price, 0)
  function add(line) {
    const same = (c) => c.item_id === line.item_id && (c.unit_id || null) === (line.unit_id || null) && !c.note && !line.note && JSON.stringify(c.options) === JSON.stringify(line.options)
    setCart(basket.some(same) ? basket.map((c) => (same(c) ? { ...c, qty: c.qty + line.qty } : c)) : [...basket, line]); setChoosing(null)
  }
  const choose = (i) => (i.variants.length || i.groups.length || i.rx || i.units?.length || i.photos?.length || i.size_guide || i.parts?.length ? setChoosing(i) : add({ item_id: i.id, name: i.name, price: Number(i.price), qty: 1, options: [], extras: [] }))
  const sheets = <>{choosing && <Choose item={choosing} onClose={() => setChoosing(null)} onAdd={add} />}{checkout && <Checkout {...{ shop, slug, table, basket, setCart, sum }} onClose={() => setCheckout(false)} />}</>
  // For a basket shown beside the shelves: one more, one fewer, or gone.
  const setQty = (line, qty) => setCart(qty > 0 ? basket.map((c) => (c === line ? { ...c, qty } : c)) : basket.filter((c) => c !== line))
  return { groups, basket, count, sum, choose, setQty, open: () => setCheckout(true), sheets }
}

export default function PublicMenu() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const table = params.get('table')
  const { data: shop, error, loading } = useLoad(() => rpc('public_shop', { p_slug: slug }), [slug])
  const { groups, count, sum, choose, open, sheets } = useBasket(shop, slug, table)
  if (loading) return <PublicFrame><Muted className="block text-center pt-16">Loading menu…</Muted></PublicFrame>
  if (!shop) return <PublicFrame><p className="text-center pt-16 text-[14px]">{error || 'This menu is not available. Check the link with the business.'}</p></PublicFrame>
  // Links and codes made before websites existed still open the business's own page.
  if (shop.brand && shop.brand.kind !== 'pro' && !table) return <Navigate to={`/site/${slug}`} replace />
  return (
    <PublicFrame>
      <header className="mb-8">
        <h1 className="font-display text-[28px] font-medium">{shop.name}</h1>
        {shop.store?.address && <Muted className="block">{shop.store.address}</Muted>}
        {table && <p className="text-[14px] mt-2">You are ordering for <span className="font-medium">{table}</span>.</p>}
        {shop.message && <p className="text-[14.5px] mt-3 p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">{shop.message}</p>}
      </header>
      {shop.items.length === 0 && <Muted>There is nothing on this menu yet.</Muted>}
      {groups.map(([name, items]) => (
        <section key={name} className="mb-8"><h2 className="font-display text-[19px] font-semibold mb-1">{name}</h2>
          <ul className="divide-y divide-[var(--line)]">{items.map((i) => {
            const out = soldOut(i)
            return (
              <li key={i.id} className="flex items-center gap-3 py-3">
                {i.look === 'image' && i.image_url ? <img src={i.image_url} alt="" loading="lazy" className="w-20 h-20 rounded-[var(--radius)] object-cover shrink-0" /> : <span aria-hidden="true" className="w-14 h-14 rounded-[var(--radius)] shrink-0 flex items-center justify-center text-[18px] text-white" style={{ backgroundColor: i.color || 'var(--brand)' }}>{i.name[0]?.toUpperCase()}</span>}
                <div className="flex-1 min-w-0"><div className="text-[14.5px] font-medium">{i.name}</div>{i.description && <Muted className="block">{i.description}</Muted>}<div className="text-[14.5px] mt-0.5">{i.variants.length ? `From ${naira(Math.min(...i.variants.map((v) => v.price)))}` : naira(i.price)}</div>{i.rx && <Muted>Needs a prescription</Muted>}</div>
                {out ? <Muted>Sold out</Muted> : shop.ordering && <Button size="sm" aria-label={`Add ${i.name}`} onClick={() => choose(i)}>Add</Button>}
              </li>)
          })}</ul></section>
      ))}
      {shop.ordering && count > 0 && <div className="fixed inset-x-0 bottom-0 p-3 bg-[var(--surface)] border-t border-[var(--line)]"><Button variant="primary" size="lg" className="w-full max-w-[620px] mx-auto flex justify-between" onClick={open}><span>See your order, {count} {count === 1 ? 'item' : 'items'}</span><span>{naira(sum)}</span></Button></div>}
      {sheets}
    </PublicFrame>
  )
}

export const partsText = (parts) => parts.map((p) => `${Number(p.qty) === 1 ? '' : `${Number(p.qty)} `}${p.name}`).join(', ').replace(/, ([^,]*)$/, ' and $1')
export const RxNote = () => <p className="text-[15px] mb-2 p-4 rounded-[var(--radius)] bg-[var(--surface-3)]">You need a doctor’s prescription for this. Bring it to the shop, or send us a message first to ask if we have it.</p>
export function Gallery({ pics, pic, setPic, name, big = 'aspect-square' }) {
  return <div className="mb-5"><img src={pics[pic]} alt={`${name}, picture ${pic + 1}`} className={`w-full object-cover rounded-[var(--radius)] ${big}`} /><div className="flex gap-2 mt-2 overflow-x-auto p-0.5">{pics.map((u, i) => <button key={u} type="button" aria-label={`Picture ${i + 1}`} aria-pressed={i === pic} onClick={() => setPic(i)} className={`shrink-0 rounded-[var(--radius-sm)] overflow-hidden ${i === pic ? 'ring-2 ring-[var(--brand)]' : 'opacity-70'}`}><img src={u} alt="" className="w-16 h-16 object-cover" /></button>)}</div></div>
}

function Choose({ item, onClose, onAdd }) {
  const open = item.variants.filter((v) => !v.out)
  const [variant, setVariant] = useState(open.length === 1 ? open[0] : null)
  const [picked, setPicked] = useState({})
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const [unit, setUnit] = useState(item.out ? (item.units || []).find((u) => !u.out) || null : null)
  const [pic, setPic] = useState(0)
  const pics = [item.look === 'image' && item.image_url, ...(item.photos || [])].filter(Boolean)
  const base = Number(unit ? unit.price : item.variants.length ? variant?.price || 0 : item.price)
  const extras = item.groups.flatMap((g) => g.options.filter((o) => picked[g.id]?.includes(o.id)))
  const price = base + extras.reduce((s, o) => s + Number(o.price), 0)
  const ok = (!item.variants.length || variant) && item.groups.every((g) => (picked[g.id]?.length || 0) >= g.min)
  function tick(g, id) {
    const now = picked[g.id] || []
    const next = now.includes(id) ? now.filter((x) => x !== id) : g.max === 1 ? [id] : now.length < g.max ? [...now, id] : now
    setPicked({ ...picked, [g.id]: next })
  }
  const row = 'flex items-center gap-3 py-2.5 text-[14px] cursor-pointer'
  return (
    <Modal title={item.name} onClose={onClose}>
      {pics.length > 1 && <Gallery {...{ pics, pic, setPic }} name={item.name} />}
      {item.parts?.length > 0 && <p className="text-[15px] mb-5">Comes with {partsText(item.parts)}.</p>}
      {item.rx && <RxNote />}
      {!item.rx && item.units?.length > 0 && <fieldset className="mb-5"><legend className="text-[14px] font-medium mb-1">How would you like it?</legend>{[{ id: null, name: 'One', price: item.price, out: item.out }, ...item.units].map((u) => <label key={u.id || 'one'} className={`${row} ${u.out ? 'opacity-50' : ''}`}><input type="radio" name="unit" disabled={u.out} checked={(unit?.id || null) === u.id} onChange={() => setUnit(u.id ? u : null)} className="w-4 h-4 accent-[var(--brand)]" /><span className="flex-1">{u.id ? `${u.name} of ${Number(u.size)}` : u.name}{u.out ? ', sold out' : ''}</span>{naira(u.price)}</label>)}</fieldset>}
      {item.variants.length > 0 && <fieldset className="mb-5"><legend className="text-[14px] font-medium mb-1">Choose one</legend>{item.variants.map((v) => <label key={v.id} className={`${row} ${v.out ? 'opacity-50' : ''}`}><input type="radio" name="variant" disabled={v.out} checked={variant?.id === v.id} onChange={() => setVariant(v)} className="w-4 h-4 accent-[var(--brand)]" /><span className="flex-1">{v.label}{v.out ? ', sold out' : ''}</span>{naira(v.price)}</label>)}</fieldset>}
      {item.groups.map((g) => <fieldset key={g.id} className="mb-5"><legend className="text-[14px] font-medium mb-1">{g.name} <Muted>{g.min > 0 ? (g.min === 1 ? 'Choose at least one' : `Choose at least ${g.min}`) : 'Optional'}</Muted></legend>{g.options.map((o) => <label key={o.id} className={row}><input type="checkbox" checked={!!picked[g.id]?.includes(o.id)} onChange={() => tick(g, o.id)} className="w-4 h-4 accent-[var(--brand)]" /><span className="flex-1">{o.name}</span>{Number(o.price) > 0 && `+${naira(o.price)}`}</label>)}</fieldset>)}
      {item.size_guide && <details className="mb-5"><summary className="text-[15px] font-semibold text-[var(--brand)] cursor-pointer py-1">Size guide</summary><GuideTable grid={item.size_guide.grid} />{item.size_guide.note && <Muted className="block mt-2">{item.size_guide.note}</Muted>}</details>}
      {!item.rx && <><Field label="Note"><Input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></Field>
      <div className="flex items-center gap-3 mt-5"><Stepper qty={qty} onChange={(q) => setQty(Math.max(q, 1))} name={item.name} />
        <Button variant="primary" className="flex-1" disabled={!ok} onClick={() => onAdd({ item_id: variant?.id || item.id, unit_id: unit?.id, name: unit ? `${item.name}, ${unit.name}` : variant ? `${item.name}, ${variant.label}` : item.name, price, qty, options: extras.map((o) => o.id), extras: extras.map((o) => o.name), note: note.trim() })}>Add {naira(price * qty)}</Button></div></>}
    </Modal>
  )
}
const Stepper = ({ qty, onChange, name }) => <div className="flex items-center gap-1"><Button size="sm" type="button" aria-label={`One less ${name}`} onClick={() => onChange(qty - 1)}>−</Button><span className="w-7 text-center text-[14px] tabular-nums">{qty}</span><Button size="sm" type="button" aria-label={`One more ${name}`} disabled={qty >= 50} onClick={() => onChange(qty + 1)}>+</Button></div>

function Checkout({ shop, slug, table, basket, setCart, sum, onClose }) {
  const navigate = useNavigate()
  const { busy, error, save } = useSave()
  const [key] = useState(() => crypto.randomUUID())
  const kinds = table ? ['table'] : [...(shop.pickup ? ['pickup'] : []), ...(shop.delivery ? ['delivery'] : [])]
  const [f, setF] = useState(() => ({ name: '', phone: '', address: '', allergy: '', ...readSaved('sellaris-me'), wanted: '', note: '', kind: kinds[0], area: '' }))
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const areas = f.kind === 'delivery' ? shop.areas || [] : []
  const fee = f.kind !== 'delivery' ? 0 : Number(areas.length ? areas.find((a) => a.id === f.area)?.fee || 0 : shop.delivery_fee || 0)
  const [code, setCode] = useState(''); const [offer, setOffer] = useState(null); const check = useSave()
  const off = offer ? Math.round(Math.min(sum + fee, offer.type === 'percent' ? (sum + fee) * offer.value / 100 : offer.value) * 100) / 100 : 0
  const total = Math.round((sum + fee - off) * (1 + Number(shop.vat_rate))); const vat = total - sum - fee + off
  const applyCode = () => check.save(async () => { const v = await rpc('shop_code', { p_slug: slug, p_code: code, p_phone: f.phone, p_subtotal: sum + fee }); setOffer({ ...v, value: Number(v.value) }) }).then((ok) => { if (!ok) setOffer(null) })
  const setQty = (i, q) => { const next = q < 1 ? basket.filter((_, j) => j !== i) : basket.map((c, j) => (j === i ? { ...c, qty: q } : c)); setCart(next); if (!next.length) onClose() }
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('place_online_order', { p_slug: slug, p_key: key, p_order: { kind: f.kind, name: f.name, phone: f.phone, address: f.address, area: f.area || null, table_label: table, note: f.note, allergy: shop.food ? f.allergy.trim() || null : null, wanted_at: !table && f.wanted ? f.wanted : null, code: offer?.code || null, items: basket.map(({ item_id, unit_id, qty, options, note }) => ({ item_id, unit_id: unit_id || null, qty, options, note })) } }))) {
      keep('sellaris-me', { name: f.name, phone: f.phone, address: f.address, allergy: f.allergy }); setCart([]); navigate(`/order/${key}`)
    }
  }
  return (
    <Modal title="Your order" onClose={onClose}>
      <ul className="divide-y divide-[var(--line)] mb-4">{basket.map((c, i) => <li key={i} className="py-3 flex items-center justify-between gap-3 text-[14px]"><span className="min-w-0">{c.name}{c.extras?.length > 0 && <Muted className="block">{c.extras.join(', ')}</Muted>}{c.note && <Muted className="block">“{c.note}”</Muted>}<span className="block text-[14px]">{naira(c.price * c.qty)}</span></span><Stepper qty={c.qty} name={c.name} onChange={(q) => setQty(i, q)} /></li>)}</ul>
      <div className="text-[14.5px] grid gap-1 mb-5">{fee > 0 && <div className="flex justify-between"><span>Delivery</span>{naira(fee)}</div>}{off > 0 && <div className="flex justify-between text-[var(--success)]"><span>Code {offer.code}</span>-{naira(off)}</div>}{vat > 0 && <div className="flex justify-between"><span>VAT</span>{naira(vat)}</div>}<div className="flex justify-between font-medium text-[16px]"><span>Total</span>{naira(total)}</div></div>
      <form onSubmit={submit} className="grid gap-4">
        {kinds.length > 1 && <fieldset className="flex gap-2"><legend className="sr-only">How do you want it?</legend>{kinds.map((k) => <label key={k} className={`flex-1 text-center py-2.5 rounded-[var(--radius)] border text-[14px] cursor-pointer capitalize focus-within:outline-2 focus-within:outline-[var(--brand)] ${f.kind === k ? 'border-[var(--brand)] bg-[var(--surface-3)] font-medium' : 'border-[var(--line-strong)]'}`}><input type="radio" name="kind" className="sr-only" checked={f.kind === k} onChange={() => setF({ ...f, kind: k })} />{k}</label>)}</fieldset>}
        <Field label="Your name"><Input value={f.name} onChange={on('name')} autoComplete="name" minLength={2} maxLength={60} required /></Field>
        <Field label={f.kind === 'table' ? 'Phone number, if you like' : 'Phone number'}><Input type="tel" value={f.phone} onChange={on('phone')} autoComplete="tel" required={f.kind !== 'table'} placeholder="0803 000 0000" /></Field>
        {areas.length > 0 && <Field label="Your area"><Select value={f.area} onChange={on('area')} required><option value="">Choose…</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}, {Number(a.fee) > 0 ? naira(a.fee) : 'free'}</option>)}</Select></Field>}
        {f.kind === 'delivery' && <Field label="Delivery address"><Input value={f.address} onChange={on('address')} autoComplete="street-address" minLength={5} maxLength={300} required /></Field>}
        {shop.later && f.kind !== 'table' && <LaterPicker later={shop.later} value={f.wanted} onChange={(v) => setF({ ...f, wanted: v })} />}
        {shop.food && <AllergyField label="Any allergies?" value={f.allergy} onChange={(v) => setF({ ...f, allergy: v })} placeholder="Leave empty if none" />}
        <Field label="Anything else?"><Input value={f.note} onChange={on('note')} maxLength={300} placeholder="Optional" /></Field>
        {shop.codes && <div><div className="flex items-end gap-2"><Field label="Offer code" className="flex-1"><Input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setOffer(null) }} placeholder="If you have one" autoComplete="off" /></Field><Button type="button" className="h-11" disabled={check.busy || !code.trim()} onClick={applyCode}>{offer ? 'Added' : 'Use code'}</Button></div><div className="mt-1.5"><ErrorText>{check.error}</ErrorText></div></div>}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" size="lg" disabled={busy || !f.kind}>{busy ? 'Sending…' : 'Send order'}</Button>
        <Muted className="text-center">{shop.name} will confirm your order. {shop.pay_online ? 'You can pay online or when you get it.' : 'You pay them directly.'}</Muted>
      </form>
    </Modal>
  )
}
