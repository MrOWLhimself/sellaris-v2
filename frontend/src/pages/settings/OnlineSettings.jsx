import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, getAll, patchSettings, updateRow } from '@/lib/api'
import { menuLink, naira, whatsappLink } from '@/lib/format'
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
  const [saved, setSaved] = useState(false)
  const [menu, setMenu] = useState(t.public_menu_enabled)
  const [f, setF] = useState({ on: false, branch_id: '', pickup: true, delivery: false, delivery_item_id: '', message: '', ...t.settings?.online_orders })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  const link = menuLink(t.slug)
  async function submit(e) {
    e.preventDefault()
    if (f.delivery && !f.delivery_item_id) { setError('Choose the item that carries your delivery fee.'); return }
    if (await save(async () => { await updateRow('tenants', staff.tenant_id, { public_menu_enabled: menu }); await patchSettings(staff.tenant_id, { online_orders: { ...f, on: menu && f.on } }) })) { setSaved(true); refreshStaff(); onDone() }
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
          <div className="grid gap-4 mt-4">
            {f.delivery && <Field label="Delivery fee" hint="Make an item called Delivery in Items, with stock tracking off, and set the fee as its price."><Select value={f.delivery_item_id || ''} onChange={(e) => set('delivery_item_id', e.target.value)}><option value="">Choose…</option>{t.items.map((i) => <option key={i.id} value={i.id}>{i.name}, {naira(i.price)}</option>)}</Select></Field>}
            {availableBranches.length > 1 && <Field label="Store that gets the orders"><Select value={f.branch_id || ''} onChange={(e) => set('branch_id', e.target.value)}><option value="">Main store</option>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
            <Field label="Message at the top of the menu"><Input value={f.message || ''} maxLength={200} onChange={(e) => set('message', e.target.value)} placeholder="e.g. Open 10am to 10pm. Delivery within Lekki only." /></Field>
          </div></>}
        <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText></div>
        <SaveBar busy={busy} label="Save changes" />
      </form>
      {t.public_menu_enabled && (
        <section className="mt-9"><Heading>Your link</Heading>
          <div className="flex flex-wrap items-center gap-5"><QrCode text={link} size={150} label="Code for your menu" />
            <div className="min-w-0 flex-1"><a href={link} target="_blank" rel="noreferrer" className="text-[13.5px] text-[var(--violet)] break-all">{link}</a><Muted className="block mt-1 mb-3">Share it, or print the code for your door and flyers.</Muted>
              <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => navigator.clipboard.writeText(link)}>Copy link</Button><a className="inline-flex items-center h-8 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[13px] font-medium" target="_blank" rel="noreferrer" href={whatsappLink(null, `Order from ${staff.businessName}: ${link}`)}>Share on WhatsApp</a></div></div></div>
        </section>)}
    </div>
  )
}
