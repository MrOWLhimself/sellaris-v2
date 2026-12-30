import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { guessStation } from '@/lib/floor'
import { categoryOptions } from '@/components/CategoryBar'
import { useAuth } from '@/context/AuthContext'
import { get, rpc, updateRow } from '@/lib/api'
import { ComboParts, MorePhotos, Packs } from '@/components/ItemExtras'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Modal, Muted, SaveBar, ToggleRow, useSave } from '@/components/ui/Kit'
import { ItemPicture } from '@/components/ItemPicture'
import { uploadItemPicture } from '@/lib/image'
import { hasTool } from '@/lib/tools'
import { Scanner, canScan } from '@/components/Scanner'

const blank = { label: '', price: '', sku: '', barcode: '' }

// Add or edit one item, with its sizes or colours and its extras.
export function ItemForm({ item, variantsOf: children, categories, groups, items, totalStock, onClose, onDone, onCategory }) {
  const { staff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const [id, setId] = useState(item.id) // set as soon as the item exists, so a retry can't add it twice
  const [f, setF] = useState({
    name: item.name || '', description: item.description || '', category_id: item.category_id || '', price: item.price ?? '', sku: item.sku || '', barcode: item.barcode || '',
    low_stock_threshold: item.low_stock_threshold ?? 10, track_stock: item.track_stock ?? true, representation_type: item.representation_type || 'color', color: item.color || '#047857', image_url: item.image_url || null, file: null,
    track_expiry: !!item.track_expiry, track_serials: !!item.track_serials, warranty_months: item.warranty_months || 0,
    service: !!item.duration_min, duration_min: item.duration_min || 30, commission_pct: item.commission_pct ?? '',
    prescription: !!item.prescription, reg_no: item.reg_no || '', directions: item.directions || '', photos: item.photos || [], size_guide_id: item.size_guide_id || '',
  })
  const [packs, setPacks] = useState([])
  const [combo, setCombo] = useState(false)
  const [parts, setParts] = useState([])
  const [had, setHad] = useState({ packs: [], parts: [] })
  const [guides, setGuides] = useState([])
  const [active, setActive] = useState(item.id ? (children.length ? children.some((c) => c.is_active) : item.is_active) : true)
  const [variants, setVariants] = useState(children.map((c) => ({ id: c.id, label: c.variant_label, price: c.price, sku: c.sku || '', barcode: c.barcode || '' })))
  const [removed, setRemoved] = useState([])
  const [extras, setExtras] = useState([])
  const [hadExtras, setHadExtras] = useState([])
  const [newCategory, setNewCategory] = useState('')
  const [scanFor, setScanFor] = useState(null)

  useEffect(() => {
    get(supabase.from('size_guides').select('id, name').eq('tenant_id', staff.tenant_id).order('name')).then(setGuides).catch(() => {})
    if (!item.id) return
    Promise.all([get(supabase.from('item_units').select('id, name, size, price, barcode').eq('item_id', item.id).order('size')), get(supabase.from('combo_parts').select('part_id, qty').eq('combo_id', item.id))]).then(([u, p]) => {
      setPacks(u.map((x) => ({ ...x, barcode: x.barcode || '' }))); setParts(p.map((x) => ({ ...x, text: items.find((i) => i.id === x.part_id)?.name || '' }))); setCombo(p.length > 0); setHad({ packs: u, parts: p })
    }).catch((e) => setError(e.message))
    get(supabase.from('item_modifier_groups').select('group_id').eq('item_id', item.id)).then((r) => { const g = r.map((x) => x.group_id); setExtras(g); setHadExtras(g) }).catch((e) => setError(e.message))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])

  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setVar = (i, patch) => setVariants(variants.map((v, j) => (j === i ? { ...v, ...patch } : v)))
  const tool = (k) => hasTool(staff, k)
  const text = (v) => String(v ?? '').trim() || null

  async function checkCodes() {
    const mine = [...(variants.length ? variants : [f, ...(tool('packs') ? packs : [])])]
    for (const key of ['barcode', 'sku']) {
      const codes = mine.map((v) => text(v[key])).filter(Boolean)
      const name = key === 'sku' ? 'SKU' : 'barcode'
      if (new Set(codes).size !== codes.length) throw new Error(`Two options have the same ${name}.`)
      if (!codes.length) continue
      const used = await get(supabase.from('items').select('id, name, parent_item_id, ' + key).eq('tenant_id', staff.tenant_id).is('archived_at', null).in(key, codes))
      const clash = used.find((u) => u.id !== id && u.parent_item_id !== (id || 'none'))
      if (clash) throw new Error(`${clash.name} already uses ${name} ${clash[key]}.`)
      if (key === 'barcode') { const u = (await get(supabase.from('item_units').select('name, item_id, barcode, items(name)').eq('tenant_id', staff.tenant_id).in('barcode', codes))).find((x) => x.item_id !== id); if (u) throw new Error(`${u.items.name}, ${u.name}, already uses barcode ${u.barcode}.`) }
    }
  }

  async function submit(e) {
    e.preventDefault()
    const ok = await save(async () => {
      if (variants.some((v) => !text(v.label))) throw new Error('Give every option a name, such as Large.')
      if (new Set(variants.map((v) => v.label.trim().toLowerCase())).size !== variants.length) throw new Error('Two options have the same name.')
      if (variants.length && !children.length && totalStock > 0) throw new Error('This item still has stock. Adjust it to zero before splitting it into options, then add the stock to each option.')
      const isCombo = tool('combos') && combo && !variants.length; const good = parts.filter((p) => p.text.trim())
      if (isCombo && good.some((p) => !p.part_id)) throw new Error(`We could not find ${good.find((p) => !p.part_id).text.trim()} in your items. Pick it from the list.`)
      if (isCombo && !good.length) throw new Error('Add what the combo is made of.')
      if (isCombo && new Set(good.map((p) => p.part_id)).size !== good.length) throw new Error('The same item is in the combo twice. Change how many instead.')
      if (tool('packs') && packs.some((p) => Number(p.size) === 1)) throw new Error('A pack holds more or less than one piece. The single price is the selling price above.')
      if (packs.length && f.track_serials && tool('serials')) throw new Error('An item with serial numbers is sold one by one. Remove its packs.')
      await checkCodes()
      let category_id = f.category_id || null
      if (category_id === 'new') {
        const c = await get(supabase.from('categories').insert({ tenant_id: staff.tenant_id, name: newCategory.trim(), station: guessStation(newCategory) }).select('id, name').single())
        category_id = c.id; setF((x) => ({ ...x, category_id })); onCategory(c)
      }
      let image_url = f.image_url
      if (f.file) { image_url = await uploadItemPicture(staff.tenant_id, f.file); setF((x) => ({ ...x, image_url, file: null })) }
      const track_stock = !isCombo && f.track_stock
      const shared = { category_id, track_stock, size_guide_id: f.size_guide_id || null, photos: f.photos,
        ...(tool('pharmacy') ? { prescription: f.prescription, reg_no: text(f.reg_no), directions: text(f.directions) } : {}), low_stock_threshold: Number(f.low_stock_threshold) || 0, representation_type: f.representation_type, color: f.color, image_url, description: text(f.description),
        ...(tool('appointments') ? { duration_min: f.service ? Number(f.duration_min) : null, commission_pct: f.service && f.commission_pct !== '' ? Number(f.commission_pct) : null } : {}),
        ...(tool('expiry') ? { track_expiry: track_stock && f.track_expiry } : {}), ...(tool('serials') ? { track_serials: f.track_serials, warranty_months: f.track_serials ? Number(f.warranty_months) || 0 : 0 } : {}) }
      const row = { ...shared, name: f.name.trim(), price: Number(f.price) || 0, sku: variants.length ? null : text(f.sku), barcode: variants.length ? null : text(f.barcode), is_active: variants.length ? false : active }
      let itemId = id
      if (itemId && tool('combos')) { const gone = had.parts.filter((p) => !isCombo || !good.some((g) => g.part_id === p.part_id)).map((p) => p.part_id); if (gone.length) await get(supabase.from('combo_parts').delete().eq('combo_id', itemId).in('part_id', gone)) }
      if (itemId) await updateRow('items', itemId, row)
      else { itemId = (await get(supabase.from('items').insert({ ...row, tenant_id: staff.tenant_id }).select('id').single())).id; setId(itemId) }
      if (isCombo) await get(supabase.from('combo_parts').upsert(good.map((p) => ({ combo_id: itemId, part_id: p.part_id, qty: Number(p.qty), tenant_id: staff.tenant_id }))))
      if (tool('packs')) {
        const now = variants.length ? [] : packs; const gone = had.packs.filter((p) => !now.some((n) => n.id === p.id)).map((p) => p.id)
        if (gone.length) await get(supabase.from('item_units').delete().in('id', gone))
        const kept = [...now]
        for (const [i, p] of now.entries()) { const r = { name: p.name.trim(), size: Number(p.size), price: Number(p.price), barcode: text(p.barcode) }; if (p.id) await updateRow('item_units', p.id, r); else { kept[i] = { ...p, id: (await get(supabase.from('item_units').insert({ ...r, item_id: itemId, tenant_id: staff.tenant_id }).select('id').single())).id }; setPacks([...kept]) } }
        setHad((h) => ({ ...h, packs: kept }))
      }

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
            <Field label="Category"><Select value={f.category_id} onChange={on('category_id')}><option value="">No category</option>{categoryOptions(categories)}<option value="new">+ New category</option></Select></Field>
            {f.category_id === 'new' && <Field label="New category" className="sm:col-span-2"><Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} required /></Field>}
            {!variants.length && <><Field label="SKU"><Input value={f.sku} onChange={on('sku')} placeholder="Optional" /></Field><Field label="Barcode">{code(f.barcode, (v) => setF((x) => ({ ...x, barcode: v })))}</Field></>}
            <Field label="Description" className="sm:col-span-2"><Input value={f.description} onChange={on('description')} placeholder="Shown on your public menu. Optional" /></Field>
          </div>
        </div>

        <MorePhotos list={f.photos} onChange={(photos) => setF((x) => ({ ...x, photos }))} />
        {tool('combos') && !variants.length && <div><ToggleRow title="This is a combo" desc="Several items sold together for one price. Each part leaves your stock." checked={combo} onChange={(v) => { setCombo(v); if (v && !parts.length) setParts([{ text: '', part_id: null, qty: 1 }, { text: '', part_id: null, qty: 1 }]) }} />{combo && <ComboParts rows={parts} onChange={setParts} items={items.filter((i) => i.id !== id)} price={f.price} />}</div>}
        {tool('packs') && !variants.length && !combo && <Packs rows={packs} onChange={setPacks} price={f.price} code={code} />}
        {!combo && <div>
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
          {guides.length > 0 && <Field label="Size guide" className="max-w-[300px] mt-5"><Select value={f.size_guide_id} onChange={on('size_guide_id')}><option value="">None</option>{guides.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>}
        </div>}

        {groups.length > 0 && (
          <div>
            <Heading>Extras to offer with this item</Heading>
            <div className="flex flex-wrap gap-x-5 gap-y-2">{groups.map((g) => (
              <label key={g.id} className="text-[14.5px] flex items-center gap-2"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={extras.includes(g.id)} onChange={(e) => setExtras(e.target.checked ? [...extras, g.id] : extras.filter((x) => x !== g.id))} />{g.name}</label>
            ))}</div>
          </div>
        )}
        <div>
          <ToggleRow title="Available for sale" desc="Shows on the POS and your public menu." checked={active} onChange={setActive} />
          {!combo && <ToggleRow title="Track stock" desc="Turn off for things made to order." checked={f.track_stock} onChange={(v) => setF({ ...f, track_stock: v })} />}
          {f.track_stock && !combo && <Field label="Warn me when stock falls to" className="max-w-[220px] mt-3"><Input type="number" min="0" value={f.low_stock_threshold} onChange={on('low_stock_threshold')} /></Field>}
          {tool('appointments') && <><ToggleRow title="This is a service" desc="Customers can book it. Turn off stock tracking for services." checked={f.service} onChange={(v) => setF({ ...f, service: v, track_stock: v ? false : f.track_stock })} />
            {f.service && <div className="grid grid-cols-2 gap-4 mt-3"><Field label="Minutes it takes"><Input type="number" min="5" max="720" step="5" value={f.duration_min} onChange={on('duration_min')} required /></Field><Field label="Commission, percent" hint="Leave empty to use each person’s own."><Input type="number" min="0" max="100" step="any" value={f.commission_pct} onChange={on('commission_pct')} /></Field></div>}</>}
          {f.track_stock && !combo && tool('expiry') && <div className="mt-3"><ToggleRow title="This item expires" desc="Asks for an expiry date when stock arrives, sells the oldest first and never sells expired stock." checked={f.track_expiry} onChange={(v) => setF({ ...f, track_expiry: v })} /></div>}
          {tool('serials') && <><ToggleRow title="Record serial numbers" desc="The receipt asks for the serial number or IMEI of each piece sold." checked={f.track_serials} onChange={(v) => setF({ ...f, track_serials: v })} />{f.track_serials && <Field label="Warranty in months" hint="0 means no warranty." className="max-w-[220px] mt-3"><Input type="number" min="0" max="240" value={f.warranty_months} onChange={on('warranty_months')} /></Field>}</>}
        </div>
        {tool('pharmacy') && <div><Heading>Medicine details</Heading>
          <ToggleRow title="Needs a prescription" desc="The POS asks who wrote it before selling. It cannot be ordered on your website." checked={f.prescription} onChange={(prescription) => setF({ ...f, prescription })} />
          <div className="grid sm:grid-cols-[200px_1fr] gap-4 mt-3"><Field label="NAFDAC number"><Input value={f.reg_no} maxLength={40} onChange={on('reg_no')} placeholder="e.g. A4-1234" /></Field><Field label="Usual directions" hint="Printed on the medicine label. You can change them for each person."><Textarea rows={2} maxLength={300} value={f.directions} onChange={on('directions')} placeholder="e.g. Take 1 tablet twice a day after food" /></Field></div></div>}
        {item.id && <button type="button" onClick={archive} disabled={busy} className="justify-self-start text-[14px] font-medium text-[var(--danger)]">Remove item</button>}
        <div className="sticky bottom-0 -mx-5 -mb-5 md:-mx-6 md:-mb-6 px-5 md:px-6 py-4 bg-[var(--surface)] border-t border-[var(--line)] [&>div]:mt-0">
          <ErrorText>{error}</ErrorText>
          <SaveBar busy={busy} label="Save item" onCancel={onClose} />
        </div>
      </form>
      {scanFor && <Scanner title="Scan the barcode" onClose={() => setScanFor(null)} onCode={(c) => { scanFor(c); setScanFor(null) }} />}
    </Modal>
  )
}
