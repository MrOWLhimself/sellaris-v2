import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getAll, stockable, updateRow } from '@/lib/api'
import { can } from '@/lib/permissions'
import { naira } from '@/lib/format'
import { listPrice } from '@/lib/prices'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function PriceLists() {
  const { staff } = useAuth()
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const t = staff.tenant_id
    const [lists, prices, items, units, people] = await Promise.all([get(supabase.from('price_lists').select('id, name, percent_off').eq('tenant_id', t).order('name')), getAll(() => supabase.from('price_list_prices').select('id, list_id, item_id, unit_id, price').eq('tenant_id', t).order('id')),
      getAll(() => supabase.from('items').select('id, name, price, parent_item_id, archived_at').eq('tenant_id', t).is('archived_at', null).order('name').order('id')), getAll(() => supabase.from('item_units').select('id, item_id, name, size, price').eq('tenant_id', t).order('size').order('id')),
      getAll(() => supabase.from('customers').select('id, price_list_id').eq('tenant_id', t).is('archived_at', null).not('price_list_id', 'is', null).order('id'))])
    const goods = stockable(items).flatMap((i) => [{ key: i.id, item_id: i.id, unit_id: null, name: i.name, price: Number(i.price) }, ...units.filter((u) => u.item_id === i.id).map((u) => ({ key: u.id, item_id: i.id, unit_id: u.id, name: `${i.name}, ${u.name}`, price: Number(u.price) }))])
    return { lists, prices, goods, count: (id) => people.filter((p) => p.price_list_id === id).length }
  }, [staff.tenant_id])
  const edit = can(staff, 'inventory')
  return (
    <div>
      <PageIntro action={edit && <Button variant="primary" onClick={() => setOpen({})}>Add price list</Button>}>Give shops and regular buyers their own prices. Choose a list on a customer, and the till uses it when you enter their phone number.</PageIntro>
      <ErrorText>{error}</ErrorText>
      {loading && !data ? <Loading /> : data && <DataTable rows={data.lists} onRow={edit ? setOpen : undefined} empty="No price lists yet. A good first one is “Wholesale”, with 10% off everything." columns={[{ label: 'Name', get: (l) => l.name }, { label: 'Off everything', right: true, get: (l) => (Number(l.percent_off) > 0 ? `${Number(l.percent_off)}%` : 'Nothing') }, { label: 'Own prices', right: true, get: (l) => data.prices.filter((p) => p.list_id === l.id).length }, { label: 'Customers', right: true, get: (l) => data.count(l.id) }]} />}
      {open && data && <ListForm list={open} data={data} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}
    </div>)
}

function ListForm({ list, data, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [id, setId] = useState(list.id)
  const [name, setName] = useState(list.name || '')
  const [pct, setPct] = useState(list.id ? String(Number(list.percent_off)) : '10')
  const [q, setQ] = useState('')
  const had = data.prices.filter((p) => p.list_id === list.id)
  const [own, setOwn] = useState(() => Object.fromEntries(had.map((p) => [p.unit_id || p.item_id, String(Number(p.price))])))
  const find = q.trim().toLowerCase(); const shown = data.goods.filter((g) => !find || g.name.toLowerCase().includes(find))
  const till = { priceLists: [{ id: 'x', percent_off: Math.min(99, Math.max(0, Number(pct) || 0)) }], listPrices: [] }
  async function submit(e) {
    e.preventDefault()
    if (await save(async () => {
      const row = { name: name.trim(), percent_off: Number(pct) || 0 }; let listId = id
      if (listId) await updateRow('price_lists', listId, row)
      else { listId = (await get(supabase.from('price_lists').insert({ ...row, tenant_id: staff.tenant_id }).select('id').single())).id; setId(listId) }
      const drop = had.filter((p) => !(own[p.unit_id || p.item_id] ?? '').trim()).map((p) => p.id)
      if (drop.length) await get(supabase.from('price_list_prices').delete().in('id', drop))
      const put = data.goods.filter((g) => { const v = (own[g.key] ?? '').trim(); const was = had.find((p) => (p.unit_id || p.item_id) === g.key); return v !== '' && (!was || Number(was.price) !== Number(v)) }).map((g) => ({ tenant_id: staff.tenant_id, list_id: listId, item_id: g.item_id, unit_id: g.unit_id, price: Number(own[g.key]) }))
      if (put.length) await get(supabase.from('price_list_prices').upsert(put, { onConflict: 'list_id,item_id,unit_id' }))
    })) onDone()
  }
  const remove = async () => { if (window.confirm(`Remove ${list.name}? Its customers go back to your usual prices.`) && await save(() => get(supabase.from('price_lists').delete().eq('id', list.id)))) onDone() }
  return (
    <Modal title={list.id ? list.name : 'Add price list'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <div className="grid grid-cols-[1fr_130px] gap-4 mb-6"><Field label="Name"><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Wholesale" /></Field><Field label="Percent off"><Input type="number" min="0" max="99" step="0.01" value={pct} onChange={(e) => setPct(e.target.value)} /></Field></div>
        <Field label="Own prices" hint="Leave one empty to use the percent."><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an item" /></Field>
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)] my-3 max-h-[44vh] overflow-y-auto">{shown.slice(0, 200).map((g) => <li key={g.key} className="py-2 pr-2 flex items-center justify-between gap-4"><span className="text-[15px]">{g.name}<Muted className="block">Usual price {naira(g.price)}</Muted></span><Input type="number" min="0" step="0.01" aria-label={`Price of ${g.name} on this list`} value={own[g.key] ?? ''} onChange={(e) => setOwn({ ...own, [g.key]: e.target.value })} placeholder={String(listPrice(till, 'x', g.item_id, g.unit_id, g.price))} className="w-[130px]! text-right shrink-0" /></li>)}{!shown.length && <li className="py-4 text-[14.5px]">No item matches.</li>}</ul>
        {shown.length > 200 && <Muted>Search to see the other {shown.length - 200}.</Muted>}
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center justify-between gap-4">{list.id ? <button type="button" onClick={remove} disabled={busy} className="text-[14px] font-medium text-[var(--danger)]">Remove list</button> : <span />}<SaveBar busy={busy} label="Save price list" onCancel={onClose} /></div>
      </form>
    </Modal>)
}
