import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getAll, patchSettings } from '@/lib/api'
import { menuLink } from '@/lib/format'
import { shrinkPicture, uploadItemPicture } from '@/lib/image'
import { brandColours } from '@/lib/colour'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Loading, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { ShareBox } from '@/components/ShareBox'

export default function ShopSettings() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    const [t, items] = await Promise.all([get(supabase.from('tenants').select('slug, public_menu_enabled, settings').eq('id', staff.tenant_id).single()), getAll(() => supabase.from('items').select('id, name').eq('tenant_id', staff.tenant_id).is('parent_item_id', null).is('archived_at', null).eq('is_active', true).order('name').order('id'))])
    return { ...t, items }
  }, [staff.tenant_id])
  if (loading && !data) return <Loading />
  return data ? <Form t={data} onDone={reload} /> : <ErrorText>{error}</ErrorText>
}
function Photo({ label, hint, url, onChange, wide }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const take = (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) save(async () => onChange(await uploadItemPicture(staff.tenant_id, await shrinkPicture(file)))) }
  return (
    <div><span className="block text-[13px] font-medium mb-1.5">{label}</span>
      <div className="flex items-center gap-4">{url ? <img src={url} alt="" className={`object-cover rounded-[var(--radius)] ${wide ? 'w-36 h-20' : 'w-20 h-20'}`} /> : <span aria-hidden="true" className={`rounded-[var(--radius)] bg-[var(--surface-2)] border border-dashed border-[var(--line-strong)] ${wide ? 'w-36 h-20' : 'w-20 h-20'}`} />}
        <div className="text-[13px]"><label className="text-[var(--violet)] font-medium cursor-pointer focus-within:underline">{busy ? 'Saving…' : url ? 'Change' : 'Choose a picture'}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={label} className="sr-only" disabled={busy} onChange={take} /></label>{url && <button type="button" className="ml-4 text-[var(--danger)]" onClick={() => onChange('')}>Remove</button>}<Muted className="block mt-0.5">{hint}</Muted></div></div><ErrorText>{error}</ErrorText></div>
  )
}
function Form({ t, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({ on: false, colour: '#6A3CB5', tagline: '', about: '', hours: '', shop_title: '', whatsapp: '', instagram: '', facebook: '', tiktok: '', logo_url: '', cover_url: '', ...t.settings?.shop, featured: (t.settings?.shop?.featured || []).filter((id) => t.items.some((i) => i.id === id)) })
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setSaved(false) }
  const on = (k) => (e) => set(k, e.target.value)
  const submit = async (e) => { e.preventDefault(); if (await save(() => patchSettings(staff.tenant_id, { shop: f }))) { setSaved(true); onDone() } }
  const live = t.public_menu_enabled && f.on
  return (
    <div className="max-w-[640px]">
      <PageIntro>Your own shop page, in your colour, with your pictures. It sells the same items as your till, so prices and stock always match.</PageIntro>
      {!t.public_menu_enabled && <p className="mb-4 p-4 rounded-[var(--radius)] bg-[var(--warning-bg)] text-[13.5px]">First turn on “Show my menu online” under <a className="font-semibold text-[var(--violet)]" href="#/settings/online">Online orders</a>.</p>}
      <form onSubmit={submit} className="grid gap-5">
        <ToggleRow title="Use my branded shop" desc="When it is off, customers see the plain menu." checked={f.on} onChange={(v) => set('on', v)} />
        <div className="grid sm:grid-cols-2 gap-5"><Photo label="Logo" hint="Square works best" url={f.logo_url} onChange={(u) => set('logo_url', u)} /><Photo label="Main picture" hint="Your place, food or goods" wide url={f.cover_url} onChange={(u) => set('cover_url', u)} /></div>
        <Field label="Your colour" hint="We darken pale colours so words stay easy to read."><span className="flex items-center gap-3"><input type="color" value={f.colour} onChange={on('colour')} aria-label="Your colour" className="w-14 h-11 rounded-[var(--radius)] border border-[var(--line-strong)] bg-transparent p-1" /><span style={brandColours(f.colour)}><span className="inline-flex items-center h-11 px-5 rounded-[var(--radius)] bg-[var(--violet)] text-white text-[14px] font-semibold">How buttons will look</span></span></span></Field>
        <Field label="Headline" hint="The first words people read. Your name is used if you leave it empty."><Input value={f.tagline} maxLength={70} onChange={on('tagline')} placeholder="e.g. Pepper soup, cold drinks and good company" /></Field>
        <Field label="About your business"><Textarea rows={4} maxLength={1200} value={f.about} onChange={on('about')} placeholder="How you started, what you are known for" /></Field>
        <div className="grid sm:grid-cols-2 gap-4"><Field label="Opening hours"><Textarea rows={3} maxLength={300} value={f.hours} onChange={on('hours')} placeholder={'Mon to Fri, 10am to 10pm\nSat and Sun, noon to midnight'} /></Field><Field label="Name for your list of items"><Input value={f.shop_title} maxLength={40} onChange={on('shop_title')} placeholder="e.g. Our menu" /></Field></div>
        <Field label="Items to show first" hint="Up to six."><Select value="" disabled={f.featured.length >= 6} onChange={(e) => e.target.value && set('featured', [...f.featured, e.target.value])}><option value="">{f.featured.length >= 6 ? 'Six chosen' : 'Add an item…'}</option>{t.items.filter((i) => !f.featured.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>
        {f.featured.length > 0 && <ul className="flex flex-wrap gap-2 -mt-2">{f.featured.map((id) => { const n = t.items.find((i) => i.id === id).name; return <li key={id}><Button size="sm" type="button" aria-label={`Take out ${n}`} onClick={() => set('featured', f.featured.filter((x) => x !== id))}>{n} ✕</Button></li> })}</ul>}
        <div className="grid grid-cols-2 gap-4"><Field label="WhatsApp number"><Input type="tel" value={f.whatsapp} maxLength={20} onChange={on('whatsapp')} placeholder="0803 000 0000" /></Field><Field label="Instagram name"><Input value={f.instagram} maxLength={60} onChange={on('instagram')} placeholder="yourname" /></Field><Field label="Facebook name"><Input value={f.facebook} maxLength={60} onChange={on('facebook')} /></Field><Field label="TikTok name"><Input value={f.tiktok} maxLength={60} onChange={on('tiktok')} /></Field></div>
        <div><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText><SaveBar busy={busy} label="Save changes" /></div>
      </form>
      {live && <ShareBox link={menuLink(t.slug).replace('#/menu/', '#/shop/')} title="Your shop link" text={`Shop with ${staff.businessName}:`} />}
    </div>
  )
}
