import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, patchSettings, updateRow } from '@/lib/api'
import { menuLink, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Heading, Loading, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { QrCode } from '@/components/QrCode'

export default function OnlineSettings() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    const [t, items] = await Promise.all([get(supabase.from('tenants').select('slug, public_menu_enabled, settings').eq('id', staff.tenant_id).single()), getAll(() => supabase.from('items').select('id, name, price').eq('tenant_id', staff.tenant_id).eq('track_stock', false).is('archived_at', null).eq('is_active', true).order('name').order('id'))])
    return { ...t, items }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  return data ? <Form t={data} onDone={reload} /> : <ErrorText>{error}</ErrorText>
}

function Form({ t, onDone }) {
  const { staff, refreshStaff } = useAuth()
  const { availableBranches } = useBranch()
  const { busy, error, setError, save } = useSave()
  const [fee, setFee] = useState(() => { const i = t.items.find((x) => x.id === t.settings?.online_orders?.delivery_item_id); return i ? String(Number(i.price)) : '' })
  const [saved, setSaved] = useState(false)
  const [menu, setMenu] = useState(t.public_menu_enabled)
  const [f, setF] = useState({ on: false, branch_id: '', pickup: true, delivery: false, delivery_item_id: '', message: '', areas: [], prep_minutes: 45, ...t.settings?.online_orders, later: { on: false, days: 7, open: '09:00', close: '21:00', ...t.settings?.online_orders?.later } })
  const setLater = (k, v) => set('later', { ...f.later, [k]: v })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  const link = menuLink(t.slug)
  async function submit(e) {
    e.preventDefault()
    const areas = (f.areas || []).filter((a) => a.name.trim()).map((a) => ({ id: a.id, name: a.name.trim(), fee: Number(a.fee) || 0 }))
    if (new Set(areas.map((a) => a.name.toLowerCase())).size < areas.length) { setError('Two areas have the same name.'); return }
    if (await save(async () => {
      // The fee is sold as an item called Delivery, so it shows on receipts and in reports.
      let item = t.items.find((i) => i.id === f.delivery_item_id)?.id || t.items.find((i) => i.name === 'Delivery')?.id || ''
      if (menu && f.on && f.delivery) {
        const price = areas.length ? areas[0].fee : Number(fee) || 0
        if (item) await updateRow('items', item, { price })
        else item = (await get(supabase.from('items').insert({ tenant_id: staff.tenant_id, name: 'Delivery', price, track_stock: false }).select('id').single())).id
        setF((x) => ({ ...x, delivery_item_id: item, areas }))
      }
      await updateRow('tenants', staff.tenant_id, { public_menu_enabled: menu }); await patchSettings(staff.tenant_id, { online_orders: { ...f, prep_minutes: Math.min(600, Math.max(5, Number(f.prep_minutes) || 45)), later: { ...f.later, days: Math.min(60, Math.max(1, Number(f.later.days) || 7)) }, areas, delivery_item_id: item, on: menu && f.on } })
    })) { setSaved(true); refreshStaff(); onDone() }
  }
  return (
    <div className="max-w-[640px]">
      <PageIntro>Give customers a link to your menu. They can order from it, and staff accept each order before anything is sold.</PageIntro>
      <form onSubmit={submit}>
        <ToggleRow title="Show my menu online" desc="Anyone with the link can see your items and prices." checked={menu} onChange={(v) => { setMenu(v); setSaved(false) }} />
        {menu && <ToggleRow title="Take orders online" desc="Orders ring the bell for staff who sell." checked={f.on} onChange={(v) => set('on', v)} />}
        {menu && f.on && <>
          <ToggleRow title="Pickup" checked={f.pickup} onChange={(v) => set('pickup', v)} />
          <ToggleRow title="Delivery" checked={f.delivery} onChange={(v) => set('delivery', v)} />
          <ToggleRow title="Orders for later" desc="Customers can choose the day and time they want it." checked={f.later.on} onChange={(v) => setLater('on', v)} />
          <div className="grid gap-4 mt-4">
            {f.later.on && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3"><Field label="From"><Input type="time" value={f.later.open} onChange={(e) => setLater('open', e.target.value)} required /></Field><Field label="Until"><Input type="time" value={f.later.close} onChange={(e) => setLater('close', e.target.value)} required /></Field><Field label="Days ahead"><Input type="number" min="1" max="60" value={f.later.days} onChange={(e) => setLater('days', e.target.value)} /></Field><Field label="Minutes to prepare"><Input type="number" min="5" max="600" value={f.prep_minutes} onChange={(e) => set('prep_minutes', e.target.value)} /></Field></div>}
            {f.delivery && <Areas list={f.areas || []} onChange={(v) => set('areas', v)} fee={fee} onFee={(v) => { setFee(v); setSaved(false) }} />}
            {availableBranches.length > 1 && <Field label="Store that gets the orders"><Select value={f.branch_id || ''} onChange={(e) => set('branch_id', e.target.value)}><option value="">Main store</option>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
            <Field label="Message at the top of the menu"><Input value={f.message || ''} maxLength={200} onChange={(e) => set('message', e.target.value)} placeholder="e.g. Open 10am to 10pm. Delivery within Lekki only." /></Field>
          </div></>}
        <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText></div>
        <SaveBar busy={busy} label="Save changes" />
      </form>
      {t.public_menu_enabled && (
        <section className="mt-9"><Heading>Your link</Heading>
          <div className="flex flex-wrap items-center gap-5"><QrCode text={link} size={150} label="Code for your menu" />
            <div className="min-w-0 flex-1"><a href={link} target="_blank" rel="noreferrer" className="text-[14.5px] text-[var(--brand)] break-all">{link}</a><Muted className="block mt-1 mb-3">Share it, or print the code for your door and flyers.</Muted>
              <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => navigator.clipboard.writeText(link)}>Copy link</Button><a className="inline-flex items-center h-10 md:h-8 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px] font-medium" target="_blank" rel="noreferrer" href={whatsappLink(null, `Order from ${staff.businessName}: ${link}`)}>Share on WhatsApp</a></div></div></div>
        </section>)}
    </div>
  )
}

// One fee everywhere, or a fee for each part of town.
function Areas({ list, onChange, fee, onFee }) {
  const set = (i, patch) => onChange(list.map((a, j) => (j === i ? { ...a, ...patch } : a)))
  return (
    <div>{list.length === 0 ? <Field label="Delivery fee"><Input type="number" min="0" step="0.01" value={fee} onChange={(e) => onFee(e.target.value)} placeholder="0 means free" /></Field> : <><Heading>Where you deliver</Heading><Muted className="block mb-3">Customers choose their area, and only these areas.</Muted>
      <div className="grid gap-2">{list.map((a, i) => <div key={a.id} className="grid grid-cols-[1fr_120px_auto] gap-2"><Input value={a.name} maxLength={60} autoFocus={!a.name} aria-label={`Area ${i + 1}`} onChange={(e) => set(i, { name: e.target.value })} placeholder="e.g. Lekki Phase 1" required /><Input type="number" min="0" step="0.01" aria-label={`Fee for ${a.name || `area ${i + 1}`}`} value={a.fee} onChange={(e) => set(i, { fee: e.target.value })} placeholder="Fee" required /><Button type="button" variant="ghost" className="h-11 px-3" aria-label={`Remove ${a.name || `area ${i + 1}`}`} onClick={() => onChange(list.filter((_, j) => j !== i))}>✕</Button></div>)}</div></>}
      {list.length < 60 && <Button type="button" size="sm" className="mt-3" onClick={() => onChange([...list, { id: crypto.randomUUID().slice(0, 8), name: '', fee: list.length ? '' : fee }])}>{list.length ? 'Add area' : 'Charge by area instead'}</Button>}</div>)
}
