import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { guessStation } from '@/lib/floor'
import { inTree, mainsOf } from '@/lib/categories'
import { useAuth } from '@/context/AuthContext'
import { get, updateRow } from '@/lib/api'
import { naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { GuideGrid } from '@/components/ItemExtras'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const STATIONS = { bar: 'Bar', kitchen: 'Kitchen', none: 'Nowhere, handed over at once' }

export default function CategoriesAndExtras() {
  const { staff } = useAuth()
  const [category, setCategory] = useState(null)
  const [group, setGroup] = useState(null)
  const [guide, setGuide] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [categories, groups, guides] = await Promise.all([
      get(supabase.from('categories').select('id, name, sort_order, station, parent_id').eq('tenant_id', staff.tenant_id).order('sort_order').order('name')),
      get(supabase.from('modifier_groups').select('id, name, min_select, max_select, modifier_options(id, name, price, sort_order)').eq('tenant_id', staff.tenant_id).order('name')),
      get(supabase.from('size_guides').select('id, name, grid, note').eq('tenant_id', staff.tenant_id).order('name')),
    ])
    return { categories, groups, guides }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { categories = [], groups = [], guides = [] } = data || {}
  const close = () => { setCategory(null); setGroup(null); setGuide(null); reload() }
  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <ErrorText>{error}</ErrorText>
      <section className="lg:col-start-1">
        <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Categories</Heading><Button size="sm" onClick={() => setCategory({})}>Add category</Button></div>
        <DataTable rows={inTree(categories)} onRow={setCategory} empty="No categories yet." columns={[{ label: 'Name', get: (c) => (c.main ? <span className="block pl-6 text-[var(--ink-text-muted)]">{c.name}</span> : c.name) }, { label: 'Orders go to', get: (c) => STATIONS[c.station] }]} />
      </section>
      <section>
        <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Extras</Heading><Button size="sm" onClick={() => setGroup({})}>Add extras</Button></div>
        <DataTable rows={groups} onRow={setGroup} empty="No extras yet. Use these for choices like protein, toppings or doneness, then tick them on an item." columns={[
          { label: 'Name', get: (g) => g.name }, { label: 'Choices', get: (g) => g.modifier_options.map((o) => `${o.name}${o.price > 0 ? ` +${naira(o.price)}` : ''}`).join(', ') },
        ]} />
      </section>
      <section>
        <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Size guides</Heading><Button size="sm" onClick={() => setGuide({})}>Add size guide</Button></div>
        <DataTable rows={guides} onRow={setGuide} empty="No size guides yet. Write your measurements once, then choose the guide on each dress, shirt or shoe." columns={[{ label: 'Name', get: (g) => g.name }, { label: 'Measures', get: (g) => g.grid[0]?.slice(1).join(', ') }]} />
      </section>
      {guide && <GuideForm guide={guide} onClose={() => setGuide(null)} onDone={close} />}
      {category && <CategoryForm category={category} all={categories} next={categories.length + 1} onClose={() => setCategory(null)} onDone={close} />}
      {group && <GroupForm group={group} onClose={() => setGroup(null)} onDone={close} />}
    </div>
  )
}

function CategoryForm({ category, all, next, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: category.name || '', station: category.station || '', sort_order: category.sort_order ?? next, parent_id: category.parent_id || '' })
  const holds = !!category.id && all.some((c) => c.parent_id === category.id)
  const mains = mainsOf(all).filter((c) => c.id !== category.id)
  const station = f.station || mains.find((c) => c.id === f.parent_id)?.station || guessStation(f.name)
  async function submit(e) {
    e.preventDefault()
    const row = { name: f.name.trim(), station, sort_order: Number(f.sort_order) || 0, parent_id: f.parent_id || null }
    if (await save(() => (category.id ? updateRow('categories', category.id, row) : get(supabase.from('categories').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  async function remove() {
    if (await save(async () => {
      if (holds) throw new Error('Move out the categories inside it first.')
      if ((await get(supabase.from('items').select('id').eq('category_id', category.id).is('archived_at', null).limit(1))).length) throw new Error('Move its items to another category first.')
      await get(supabase.from('items').update({ category_id: null }).eq('category_id', category.id))
      await get(supabase.from('categories').delete().eq('id', category.id))
    })) onDone()
  }
  return (
    <Modal title={category.id ? 'Edit category' : 'Add category'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        {!holds && mains.length > 0 && <Field label="Inside" hint="The POS shows main categories first, then what is inside."><Select value={f.parent_id} onChange={(e) => setF({ ...f, parent_id: e.target.value })}><option value="">Nothing, it is a main category</option>{mains.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        <Field label="Send its orders to"><Select value={station} onChange={(e) => setF({ ...f, station: e.target.value })}>{Object.entries(STATIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Position on the POS" hint="1 comes first"><Input type="number" min="0" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} /></Field>
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} onCancel={onClose} />
        {category.id && <button type="button" disabled={busy} onClick={remove} className="text-[14px] text-left text-[var(--danger)]">Delete category</button>}
      </form>
    </Modal>
  )
}

function GroupForm({ group, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [id, setId] = useState(group.id)
  const [name, setName] = useState(group.name || '')
  const [min, setMin] = useState(group.min_select ?? 0)
  const [max, setMax] = useState(group.max_select ?? 1)
  const [options, setOptions] = useState([...(group.modifier_options || [])].sort((a, b) => a.sort_order - b.sort_order))
  const [removed, setRemoved] = useState([])
  const set = (i, patch) => setOptions(options.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  async function submit(e) {
    e.preventDefault()
    if (await save(async () => {
      if (!options.length) throw new Error('Add at least one choice.')
      if (Number(min) > options.length) throw new Error('There are not enough choices for that minimum.')
      const row = { name: name.trim(), min_select: Number(min), max_select: Number(max) }
      let gid = id
      if (gid) await updateRow('modifier_groups', gid, row)
      else { gid = (await get(supabase.from('modifier_groups').insert({ ...row, tenant_id: staff.tenant_id }).select('id').single())).id; setId(gid) }
      if (removed.length) { await get(supabase.from('modifier_options').delete().in('id', removed)); setRemoved([]) }
      const saved = [...options]
      for (const [i, o] of options.entries()) {
        const r = { name: o.name.trim(), price: Number(o.price) || 0, sort_order: i }
        if (o.id) await updateRow('modifier_options', o.id, r)
        else { saved[i] = { ...o, id: (await get(supabase.from('modifier_options').insert({ ...r, group_id: gid }).select('id').single())).id }; setOptions([...saved]) }
      }
    })) onDone()
  }
  const remove = async () => { if (window.confirm(`Delete ${group.name}? Items will stop offering it.`) && await save(() => get(supabase.from('modifier_groups').delete().eq('id', group.id)))) onDone() }
  return (
    <Modal title={group.id ? 'Edit extras' : 'Add extras'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Protein" required /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Must choose at least" hint="0 makes it optional"><Input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} required /></Field>
          <Field label="Can choose at most"><Input type="number" min={Math.max(1, Number(min))} value={max} onChange={(e) => setMax(e.target.value)} required /></Field>
        </div>
        <div className="grid gap-2">
          <div className="grid grid-cols-[1fr_110px_40px] gap-2"><Muted>Choice</Muted><Muted>Adds to price</Muted></div>
          {options.map((o, i) => (
            <div key={o.id || `n${i}`} className="grid grid-cols-[1fr_110px_40px] gap-2">
              <Input value={o.name} aria-label="Choice" onChange={(e) => set(i, { name: e.target.value })} required />
              <Input type="number" min="0" step="0.01" aria-label="Adds to price" value={o.price} onChange={(e) => set(i, { price: e.target.value })} />
              <Button type="button" variant="ghost" className="px-0" aria-label={`Remove ${o.name || 'choice'}`} onClick={() => { if (o.id) setRemoved([...removed, o.id]); setOptions(options.filter((_, j) => j !== i)) }}>✕</Button>
            </div>
          ))}
          <Button type="button" size="sm" className="justify-self-start" onClick={() => setOptions([...options, { name: '', price: 0 }])}>Add choice</Button>
        </div>
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} onCancel={onClose} />
        {group.id && <button type="button" disabled={busy} onClick={remove} className="text-[14px] text-left text-[var(--danger)]">Delete these extras</button>}
      </form>
    </Modal>
  )
}

function GuideForm({ guide, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: guide.name || '', note: guide.note || '', grid: guide.grid?.length ? guide.grid : [['Size', 'Bust, inches', 'Waist, inches', 'Hips, inches'], ...['8', '10', '12', '14', '16'].map((s) => [s, '', '', ''])] })
  async function submit(e) {
    e.preventDefault()
    const row = { name: f.name.trim(), note: f.note.trim() || null, grid: f.grid.filter((r, i) => i === 0 || r.some((x) => x.trim())) }
    if (await save(() => (guide.id ? updateRow('size_guides', guide.id, row) : get(supabase.from('size_guides').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  const remove = async () => { if (window.confirm(`Remove ${guide.name}? Items that use it will show no size guide.`) && await save(() => get(supabase.from('size_guides').delete().eq('id', guide.id)))) onDone() }
  return (
    <Modal title={guide.id ? 'Edit size guide' : 'Add size guide'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-5"><Field label="Name"><Input value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} required placeholder="e.g. Women’s dresses" /></Field>
        <GuideGrid grid={f.grid} onChange={(grid) => setF({ ...f, grid })} />
        <Field label="Note"><Input value={f.note} maxLength={300} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Between two sizes? Choose the bigger one." /></Field>
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save size guide" onCancel={onClose} /></div>
        {guide.id && <button type="button" onClick={remove} disabled={busy} className="justify-self-start text-[14px] font-medium text-[var(--danger)]">Remove size guide</button>}</form>
    </Modal>)
}
