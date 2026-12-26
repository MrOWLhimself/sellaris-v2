import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { guessStation } from '@/lib/floor'
import { useAuth } from '@/context/AuthContext'
import { get, rpc, updateRow } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Modal, Muted, SaveBar, ToggleRow, useSave } from '@/components/ui/Kit'
import { ItemPicture } from '@/components/ItemPicture'
import { uploadItemPicture } from '@/lib/image'
import { hasTool } from '@/lib/tools'
import { Scanner, canScan } from '@/components/Scanner'

const blank = { label: '', price: '', sku: '', barcode: '' }

// Add or edit one item, with its sizes or colours and its extras.
export function ItemForm({ item, variantsOf: children, categories, groups, totalStock, onClose, onDone, onCategory }) {
  const { staff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const [id, setId] = useState(item.id) // set as soon as the item exists, so a retry can't add it twice
  const [f, setF] = useState({
    name: item.name || '', description: item.description || '', category_id: item.category_id || '', price: item.price ?? '', sku: item.sku || '', barcode: item.barcode || '',
    low_stock_threshold: item.low_stock_threshold ?? 10, track_stock: item.track_stock ?? true, representation_type: item.representation_type || 'color', color: item.color || '#6A3CB5', image_url: item.image_url || null, file: null,
    track_expiry: !!item.track_expiry, track_serials: !!item.track_serials, warranty_months: item.warranty_months || 0,
    service: !!item.duration_min, duration_min: item.duration_min || 30, commission_pct: item.commission_pct ?? '',
  })
  const [active, setActive] = useState(item.id ? (children.length ? children.some((c) => c.is_active) : item.is_active) : true)
  const [variants, setVariants] = useState(children.map((c) => ({ id: c.id, label: c.variant_label, price: c.price, sku: c.sku || '', barcode: c.barcode || '' })))
  const [removed, setRemoved] = useState([])
  const [extras, setExtras] = useState([])
  const [hadExtras, setHadExtras] = useState([])
  const [newCategory, setNewCategory] = useState('')
  const [scanFor, setScanFor] = useState(null)

  useEffect(() => {
    if (!item.id) return
    get(supabase.from('item_modifier_groups').select('group_id').eq('item_id', item.id)).then((r) => { const g = r.map((x) => x.group_id); setExtras(g); setHadExtras(g) }).catch((e) => setError(e.message))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])

  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setVar = (i, patch) => setVariants(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)))
  const tool = (k) => hasTool(staff, k)
  const text = (v) => String(v ?? '').trim() || null

  async function checkCodes() {
    const mine = [...(variants.length ? variants : [f])]
    for (const key of ['barcode', 'sku']) {
      const codes = mine.map((v) => text(v[key])).filter(Boolean)
      const name = key === 'sku' ? 'SKU' : 'barcode'
      if (new Set(codes).size !== codes.length) throw new Error(`Two options have the same ${name}.`)
      if (!codes.length) continue
      const used = await get(supabase.from('items').select('id, name, parent_item_id, ' + key).eq('tenant_id', staff.tenant_id).is('archived_at', null).in(key, codes))
      const clash = used.find((u) => u.id !== id && u.parent_item_id !== (id || 'none'))
      if (clash) throw new Error(`${clash.name} already uses ${name} ${clash[key]}.`)
    }
  }

  async function submit(e) {
    e.preventDefault()
    const ok = await save(async () => {
      if (variants.some((v) => !text(v.label))) throw new Error('Give every option a name, such as Large.')
      if (new Set(variants.map((v) => v.label.trim().toLowerCase())).size !== variants.length) throw new Error('Two options have the same name.')
      if (variants.length && !children.length && totalStock > 0) throw new Error('This item still has stock. Adjust it to zero before splitting it into options, then add the stock to each option.')
      await checkCodes()
      let category_id = f.category_id || null
      if (category_id === 'new') {
        const c = await get(supabase.from('categories').insert({ tenant_id: staff.tenant_id, name: newCategory.trim(), station: guessStation(newCategory) }).select('id, name').single())
        category_id = c.id; setF((x) => ({ ...x, category_id })); onCategory(c)
      }
      let image_url = f.image_url
      if (f.file) { image_url = await uploadItemPicture(staff.tenant_id, f.file); setF((x) => ({ ...x, image_url, file: null })) }
      const shared = { category_id, track_stock: f.track_stock, low_stock_threshold: Number(f.low_stock_threshold) || 0, representation_type: f.representation_type, color: f.color, image_url, description: text(f.description),
        ...(tool('appointments') ? { duration_min: f.service ? Number(f.duration_min) : null, commission_pct: f.service && f.commission_pct !== '' ? Number(f.commission_pct) : null } : {}),
        ...(tool('expiry') ? { track_expiry: f.track_stock && f.track_expiry } : {}), ...(tool('serials') ? { track_serials: f.track_serials, warranty_months: f.track_serials ? Number(f.warranty_months) || 0 : 0 } : {}) }
      const row = { ...shared, name: f.name.trim(), price: Number(f.price) || 0, sku: variants.length ? null : text(f.sku), barcode: variants.length ? null : text(f.barcode), is_active: variants.length ? false : active }
      let itemId = id
      if (itemId) await updateRow('items', itemId, row)
      else { itemId = (await get(supabase.from('items').insert({ ...row, tenant_id: staff.tenant_id }).select('id').single())).id; setId(itemId) }

      for (const v of removed) await rpc('archive_record', { p_kind: 'items', p_id: v, p_restore: false })
      setRemoved([])
      const saved = [...variants]
      for (const [i, v] of variants.entries()) {
        const vr = { ...shared, name: `${row.name} (${v.label.trim()})`, variant_label: v.label.trim(), price: v.price === '' ? row.price : Number(v.price), sku: text(v.sku), barcode: text(v.barcode), is_active: active }
        if (v.id) await updateRow('items', v.id, vr)
        else { saved[i] = { ...v, id: (await get(supabase.from('items').insert({ ...vr, tenant_id: staff.tenant_id, parent_item_id: itemId }).select('id').single())).id }; setVariants([...saved]) }
      }
      const add = extras.filter((g) => !hadExtras.includes(g)); const drop = hadExtras.filter((g) => !extras.includes(g))
      if (drop.length) await get(supabase.from('item_modifier_groups').delete().eq('item_id', itemId).in('group_id', drop))
      if (add.length) await get(supabase.from('item_modifier_groups').insert(add.map((group_id) => ({ item_id: itemId, group_id }))))
      setHadExtras(extras)
    })
    if (ok) onDone()
  }
  const archive = async () => {
    if (!window.confirm(`Remove ${item.name}? Past sales keep it.`)) return
    if (await save(() => rpc('archive_record', { p_kind: 'items', p_id: item.id, p_restore: false }))) onDone()
  }
  const code = (value, onChange, label = 'Barcode') => (
    <span className="flex gap-1.5"><Input value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder="Optional" />
      {canScan() && <Button type="button" onClick={() => setScanFor(() => onChange)} className="px-3">Scan</Button>}</span>
  )

  return (
    <Modal title={item.id ? 'Edit item' : 'Add item'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-6" onKeyDown={(e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault() }}>
        <div className="grid sm:grid-cols-[210px_1fr] gap-6 items-start">
          <ItemPicture name={f.name} value={f} onChange={(patch) => setF((x) => ({ ...x, ...patch }))} />
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Name" className="sm:col-span-2"><Input value={f.name} onChange={on('name')} required placeholder="What your staff and customers call it" /></Field>
            <Field label={variants.length ? 'Usual price' : 'Selling price'}><Input type="number" min="0" step="0.01" value={f.price} onChange={on('price')} required placeholder="₦" /></Field>
            <Field label="Category"><Select value={f.category_id} onChange={on('category_id')}><option value="">No category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="new">+ New category</option></Select></Field>
            {f.category_id === 'new' && <Field label="New category" className="sm:col-span-2"><Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required /></Field>}
            {!variants.length && <><Field label="SKU"><Input value={f.sku} onChange={on('sku')} placeholder="Optional" /></Field><Field label="Barcode">{code(f.barcode, (v) => setF((x) => ({ ...x, barcode: v })))}</Field></>}
            <Field label="Description" className="sm:col-span-2"><Input value={f.description} onChange={on('description')} placeholder="Shown on your public menu. Optional" /></Field>
          </div>
        </div>

        <div>
          <Heading>Sizes, colours or other options</Heading>
          {variants.length === 0 ? <Muted className="block mb-2">Add options when one item comes in several kinds, each with its own stock.</Muted> : (
            <div className="grid gap-2 mb-2">
              {variants.map((v, i) => (
                <div key={v.id || `n${i}`} className="grid grid-cols-2 sm:grid-cols-[1.2fr_0.8fr_0.9fr_1.4fr_auto] gap-2 p-3 sm:p-0 bg-[var(--surface-2)] sm:bg-transparent rounded-[var(--radius)]">
                  <Input value={v.label} onChange={(e) => setVar(i, { label: e.target.value })} aria-label="Option name" placeholder="e.g. Red, Large" />
                  <Input type="number" min="0" step="0.01" value={v.price} onChange={(e) => setVar(i, { price: e.target.value })} aria-label="Option price" placeholder={f.price ? `₦${f.price}` : 'Price'} />
                  <Input value={v.sku} onChange={(e) => setVar(i, { sku: e.target.value })} aria-label="Option SKU" placeholder="SKU" />
                  {code(v.barcode, (x) => setVariants((all) => all.map((y, j) => (j === i ? { ...y, barcode: x } : y))), 'Option barcode')}
                  <Button type="button" variant="ghost" aria-label={`Remove ${v.label || 'option'}`} onClick={() => { if (v.id) setRemoved([...removed, v.id]); setVariants(variants.filter((_, j) => j !== i)) }}>✕</Button>
                </div>
              ))}
            </div>
          )}
          <Button type="button" size="sm" onClick={() => setVariants([...variants, blank])}>Add option</Button>
        </div>

        {groups.length > 0 && (
          <div>
            <Heading>Extras to offer with this item</Heading>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{groups.map((g) => (
              <label key={g.id} className="text-[13.5px] flex items-center gap-2"><input type="checkbox" className="w-4 h-4 accent-[var(--violet)]" checked={extras.includes(g.id)} onChange={(e) => setExtras(e.target.checked ? [...extras, g.id] : extras.filter((x) => x !== g.id))} />{g.name}</label>
            ))}</div>
          </div>
        )}
        <div>
          <ToggleRow title="Available for sale" desc="Shows on the till and your public menu." checked={active} onChange={setActive} />
          <ToggleRow title="Track stock" desc="Turn off for things made to order." checked={f.track_stock} onChange={(v) => setF({ ...f, track_stock: v })} />
          {f.track_stock && <Field label="Warn me when stock falls to" className="max-w-[220px] mt-3"><Input type="number" min="0" value={f.low_stock_threshold} onChange={on('low_stock_threshold')} /></Field>}
          {tool('appointments') && <><ToggleRow title="This is a service" desc="Customers can book it. Turn off stock tracking for services." checked={f.service} onChange={(v) => setF({ ...f, service: v, track_stock: v ? false : f.track_stock })} />
            {f.service && <div className="grid grid-cols-2 gap-4 mt-3"><Field label="Minutes it takes"><Input type="number" min="5" max="720" step="5" value={f.duration_min} onChange={on('duration_min')} required /></Field><Field label="Commission, percent" hint="Leave empty to use each person’s own."><Input type="number" min="0" max="100" step="any" value={f.commission_pct} onChange={on('commission_pct')} /></Field></div>}</>}
          {f.track_stock && tool('expiry') && <div className="mt-3"><ToggleRow title="This item expires" desc="Asks for an expiry date when stock arrives, sells the oldest first and never sells expired stock." checked={f.track_expiry} onChange={(v) => setF({ ...f, track_expiry: v })} /></div>}
          {tool('serials') && <><ToggleRow title="Record serial numbers" desc="The receipt asks for the serial number or IMEI of each piece sold." checked={f.track_serials} onChange={(v) => setF({ ...f, track_serials: v })} />{f.track_serials && <Field label="Warranty in months" hint="0 means no warranty." className="max-w-[220px] mt-3"><Input type="number" min="0" max="240" value={f.warranty_months} onChange={on('warranty_months')} /></Field>}</>}
        </div>
        {item.id && <button type="button" onClick={archive} disabled={busy} className="justify-self-start text-[13px] font-medium text-[var(--danger)]">Remove item</button>}
        <div className="sticky bottom-0 -mx-5 -mb-5 md:-mx-6 md:-mb-6 px-5 md:px-6 py-4 bg-[var(--surface)] border-t border-[var(--line)] [&>div]:mt-0">
          <ErrorText>{error}</ErrorText>
          <SaveBar busy={busy} label="Save item" onCancel={onClose} />
        </div>
      </form>
      {scanFor && <Scanner title="Scan the barcode" onClose={() => setScanFor(null)} onCode={(c) => { scanFor(c); setScanFor(null) }} />}
    </Modal>
  )
}
