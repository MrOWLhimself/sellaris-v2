import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Monitor, Smartphone } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getAll, patchSettings, rpc, updateRow } from '@/lib/api'
import { shrinkPicture, uploadItemPicture } from '@/lib/image'
import { brandColours } from '@/lib/colour'
import { DAYS, siteLink, suggested, suggestedPremium, TEMPLATES, templateOf, weekOf } from '@/lib/site'
import { fmtTime, whatsappLink } from '@/lib/format'
import { hasTool } from '@/lib/tools'
import { can } from '@/lib/permissions'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, Panel, Stage, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { QrCode } from '@/components/QrCode'
import { PrintSheet } from '@/components/Payslip'
import { linkButton } from '@/components/ShareLink'
import { markShared } from '@/components/FirstSteps'

const EMPTY = { on: false, colour: '#047857', tagline: '', about: '', hours: '', shop_title: '', whatsapp: '', instagram: '', facebook: '', tiktok: '', logo_url: '', cover_url: '', services: [], people: [], reviews: [], gallery: [], messages: true }

export default function Website() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    const [d, t, items] = await Promise.all([rpc('site_draft', { p_tenant_id: staff.tenant_id }), get(supabase.from('tenants').select('settings, public_menu_enabled').eq('id', staff.tenant_id).single()), getAll(() => supabase.from('items').select('id, name').eq('tenant_id', staff.tenant_id).is('parent_item_id', null).is('archived_at', null).eq('is_active', true).order('name').order('id'))])
    return { d, t, items }
  }, [staff.tenant_id])
  if (loading && !data) return <Loading />
  return data ? <Editor {...data} onDone={reload} /> : <ErrorText>{error}</ErrorText>
}

function Photo({ label, hint, url, onChange, shape = 'w-20 h-20' }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const take = (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) save(async () => onChange(await uploadItemPicture(staff.tenant_id, await shrinkPicture(file)))) }
  return (
    <div><span className="block text-[14px] font-semibold mb-1.5">{label}</span>
      <div className="flex items-center gap-4">{url ? <img src={url} alt="" className={`object-cover rounded-[var(--radius)] ${shape}`} /> : <span aria-hidden="true" className={`rounded-[var(--radius)] bg-[var(--surface-2)] border border-dashed border-[var(--line-strong)] shrink-0 ${shape}`} />}
        <div className="text-[14px]"><label className="text-[var(--brand)] font-semibold cursor-pointer focus-within:underline">{busy ? 'Saving…' : url ? 'Change' : 'Choose a picture'}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={label} className="sr-only" disabled={busy} onChange={take} /></label>{url && <button type="button" className="ml-4 text-[var(--danger)]" onClick={() => onChange('')}>Remove</button>}{hint && <Muted className="block mt-0.5">{hint}</Muted>}</div></div><ErrorText>{error}</ErrorText></div>
  )
}

// A small drawing of each layout, so owners choose by shape and not by name.
function Sketch({ id }) {
  const a = 'var(--brand)'; const g = 'var(--line-strong)'; const l = 'var(--surface-3)'; const t = 'var(--ink-text)'
  const box = (x, y, w, h, f, r = 2) => <rect key={`${x}-${y}-${w}`} x={x} y={y} width={w} height={h} rx={r} fill={f} />
  const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
  const art = {
    market: [box(0, 0, 120, 14, a, 0), box(34, 4, 52, 6, '#fff', 3), box(6, 19, 108, 14, l), ...rows(10, (i) => box(6 + (i % 5) * 22, 38 + Math.floor(i / 5) * 20, 19, 17, g))],
    boutique: [box(0, 0, 120, 44, a, 0), box(7, 25, 54, 7, '#fff', 0), box(7, 35, 34, 4, '#fff', 0), ...rows(3, (i) => box(6 + i * 37, 49, 34, 31, g, 0))],
    kitchen: [box(7, 12, 42, 6, t), box(7, 21, 30, 4, g), box(7, 29, 20, 7, a, 4), box(66, 7, 47, 33, a, 7), ...rows(6, (i) => box(7 + (i % 2) * 56, 48 + Math.floor(i / 2) * 10, 50, 3, g))],
    classic: [box(0, 0, 120, 34, a, 0), box(7, 17, 48, 6, '#fff'), box(7, 26, 18, 5, '#fff'), ...rows(4, (i) => box(6 + i * 28, 40, 25, 25, g)), ...rows(4, (i) => box(6 + i * 28, 69, 18, 3, g))],
    studio: [box(0, 0, 120, 46, l, 0), box(7, 14, 44, 6, t), box(7, 24, 26, 4, g), box(7, 32, 20, 7, a, 4), <path key="arch" d="M74 46V24a17 17 0 0 1 34 0v22z" fill={a} />, ...rows(3, (i) => box(30, 53 + i * 9, 83, 3, g))],
    practice: [box(7, 12, 74, 7, t), box(7, 23, 56, 7, t), box(7, 36, 20, 6, a), ...rows(4, (i) => box(7 + (i % 2) * 55, 52 + Math.floor(i / 2) * 14, 50, 2, t)), ...rows(4, (i) => box(7 + (i % 2) * 55, 57 + Math.floor(i / 2) * 14, 38, 3, g))],
    'p-atelier': [box(0, 0, 120, 50, a, 0), <text key="w" x="4" y="47" textLength="112" lengthAdjust="spacingAndGlyphs" fontSize="26" fontWeight="800" fill="#fff" className="font-display">Atelier</text>, box(5, 55, 62, 27, g, 0), box(72, 66, 43, 16, g, 0)],
    'p-supper': [box(0, 0, 120, 82, '#17110d', 0), box(0, 0, 56, 82, a, 0), <circle key="p" cx="28" cy="41" r="19" fill="#f1dfc8" />, <circle key="q" cx="28" cy="41" r="12" fill="#d98b45" />, box(64, 11, 32, 8, '#f1dfc8'), ...rows(4, (i) => box(64, 29 + i * 12, 38, 3, '#a8998a')), ...rows(4, (i) => <circle key={`c${i}`} cx="110" cy={30.5 + i * 12} r="3.4" fill="none" stroke="#f1dfc8" />)],
    'p-counter': [box(0, 0, 120, 82, l, 0), box(6, 5, 74, 26, a, 6), ...rows(3, (i) => box(6 + i * 25.5, 35, 23, 13, '#fff', 4)), ...rows(3, (i) => box(6 + i * 25.5, 53, 23, 22, g, 4)), box(85, 5, 29, 70, '#fff', 6), ...rows(3, (i) => box(89, 13 + i * 9, 21, 3, g)), box(89, 62, 21, 8, a, 4)],
    'p-ritual': [box(6, 6, 70, 8, t), box(6, 18, 46, 8, t), box(6, 34, 50, 43, a, 6), ...rows(3, (i) => box(59 + i * 19, 34, 16, 43, i % 2 ? l : g, 6))],
    'p-chambers': [box(6, 7, 56, 8, t, 0), box(6, 19, 44, 8, t, 0), box(74, 0, 46, 38, g, 0), box(0, 38, 120, 44, a, 0), ...rows(3, (i) => box(6, 45 + i * 12, [66, 48, 58][i], 5, '#fff', 0)), ...rows(3, (i) => box(6, 54 + i * 12, 108, 0.6, '#fff', 0))],
    'p-residence': [box(0, 0, 120, 58, a, 0), box(8, 20, 62, 9, '#fff', 0), box(8, 38, 80, 13, '#fff', 1), box(66, 38, 22, 13, t, 1), box(0, 62, 74, 20, g, 0), box(80, 66, 30, 5, t, 0)],
    showcase: [box(6, 6, 52, 40, a), box(61, 6, 25, 18.5, g), box(89, 6, 25, 18.5, g), box(61, 27.5, 25, 18.5, g), box(89, 27.5, 25, 18.5, g), box(6, 53, 56, 7, t), box(6, 64, 30, 4, g), box(80, 54, 34, 4, g)],
  }
  return <svg viewBox="0 0 120 82" className="w-full block bg-[var(--surface)]" aria-hidden="true">{art[id]}</svg>
}

function Rows({ label, hint, rows, fields, onChange, max, add }) {
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div><span className="block text-[14px] font-semibold">{label}</span>{hint && <Muted className="block mb-2">{hint}</Muted>}
      <div className="grid gap-3 mt-2">{rows.map((r, i) => <div key={i} className="p-3.5 rounded-[var(--radius)] bg-[var(--surface-2)]"><div className="grid gap-2.5">{fields.map(([k, l, o = {}]) => (o.photo ? <Photo key={k} label={l} url={r[k]} onChange={(u) => set(i, k, u)} shape="w-14 h-14" /> : o.long ? <Textarea key={k} rows={2} aria-label={`${l} ${i + 1}`} placeholder={l} maxLength={o.max} value={r[k] || ''} onChange={(e) => set(i, k, e.target.value)} /> : <Input key={k} type={o.type || 'text'} min={o.type && 0} step={o.type && 'any'} aria-label={`${l} ${i + 1}`} placeholder={l} maxLength={o.max} value={r[k] || ''} onChange={(e) => set(i, k, e.target.value)} />))}</div><button type="button" className="text-[14px] text-[var(--danger)] mt-2.5" onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove</button></div>)}</div>
      {rows.length < max && <Button size="sm" type="button" className="mt-3" onClick={() => onChange([...rows, {}])}>{add}</Button>}</div>
  )
}

function Preview({ site, phone }) {
  const frame = useRef(null); const latest = useRef(site); const box = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => { latest.current = site; frame.current?.contentWindow?.postMessage({ site }, window.location.origin) }, [site])
  useEffect(() => {
    const ready = (e) => { if (e.origin === window.location.origin && e.data?.sitePreview === 'ready') frame.current?.contentWindow?.postMessage({ site: latest.current }, window.location.origin) }
    window.addEventListener('message', ready)
    const o = new ResizeObserver(([x]) => setW(x.contentRect.width)); o.observe(box.current)
    return () => { window.removeEventListener('message', ready); o.disconnect() }
  }, [])
  const wide = phone ? 390 : 1280; const scale = w ? Math.min(1, w / wide) : 0; const tall = phone ? 720 : 860
  return <div ref={box} className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line-strong)] bg-[var(--surface)]" style={{ height: tall * scale, maxWidth: phone ? 390 : undefined, marginInline: 'auto' }}><iframe ref={frame} title="Your website" src={`${window.location.pathname}#/site-preview`} style={{ width: wide, height: tall, transform: `scale(${scale})`, transformOrigin: '0 0', border: 0 }} /></div>
}

function Editor({ d, t, items, onDone }) {
  const { staff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const [part, setPart] = useState('look')
  const [phone, setPhone] = useState(false)
  const [beside, setBeside] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  useEffect(() => { const q = window.matchMedia('(min-width: 1024px)'); const on = () => setBeside(q.matches); q.addEventListener('change', on); return () => q.removeEventListener('change', on) }, [])
  const [seeing, setSeeing] = useState(false)
  const [saved, setSaved] = useState(null)
  const start = () => { const was = t.settings?.shop || {}; const s = suggested(d.type); const old = Object.keys(was).length > 0
    return { ...EMPTY, kind: old ? 'shop' : s.kind, template: old ? 'classic' : s.id, ...was, featured: (was.featured || []).filter((id) => items.some((i) => i.id === id)) } }
  const [f, setF] = useState(start)
  const [kept, setKept] = useState(() => JSON.stringify(start()))
  const dirty = JSON.stringify(f) !== kept
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setSaved(null) }
  const on = (k) => (e) => set(k, e.target.value)
  const shop = f.kind === 'shop'; const tpl = templateOf(f, d.type); const locked = tpl.premium && !d.premium; const best = suggestedPremium(d.type)
  const [asked, setAsked] = useState(false)
  const site = { ...d, brand: f, shop: shop ? d.shop || { items: [] } : null }
  useEffect(() => { if (!dirty) return; const ask = (e) => e.preventDefault(); window.addEventListener('beforeunload', ask); return () => window.removeEventListener('beforeunload', ask) }, [dirty])
  // The other kind has its own templates; keep the one that suits this trade.
  const kind = (k) => { const s = suggested(d.type); setF((x) => ({ ...x, kind: k, template: s.kind === k ? s.id : k === 'shop' ? 'classic' : 'practice' })); setSaved(null) }
  // The kind of site last saved decides whether the draft holds the shop's items.
  const { data: goods } = useLoad(() => (shop && !d.shop ? rpc('public_shop', { p_slug: d.slug }) : Promise.resolve(null)), [shop, d.slug])
  if (shop && !d.shop && goods) site.shop = goods
  const clean = (live) => ({ ...f, on: live, services: f.services.filter((x) => x.name?.trim()), people: f.people.filter((x) => x.name?.trim()), reviews: f.reviews.filter((x) => x.text?.trim()) })
  async function keep(live) {
    const next = clean(live)
    if (await save(async () => { if (live && shop && !t.public_menu_enabled) await updateRow('tenants', staff.tenant_id, { public_menu_enabled: true }); await patchSettings(staff.tenant_id, { shop: next }) })) { setF(next); setKept(JSON.stringify(next)); setSaved(live && !f.on ? 'Your website is online.' : !live && f.on ? 'Your website is off. Nobody can open it now.' : 'Saved.'); if (live && !f.on) setPart('share'); onDone() }
  }
  const parts = [['look', 'Look'], ['words', shop ? 'Words and items' : 'Words and services'], ['photos', 'Photos'], ['contact', 'Contact'], ['share', 'Address and QR code']]
  const card = (active) => `text-left rounded-[var(--radius)] border-2 overflow-hidden ${active ? 'border-[var(--brand)]' : 'border-[var(--line)] hover:border-[var(--line-strong)]'}`
  const booking = hasTool(staff, 'appointments') && !!d.booking
  return (
    <div>
      <Stage title="Website" note={d.live ? siteLink(d.web).replace(/^https?:\/\//, '') : 'Your own page on the internet. Customers scan your code or open your link.'} action={<>{d.live && <a className={`${linkButton} h-11!`} href={siteLink(d.web)} target="_blank" rel="noreferrer">Open</a>}<Link to="/website/messages" className={`${linkButton} h-11!`}>Messages{d.unread > 0 && <span className="ml-2 px-2 rounded-full bg-[var(--brand)] text-[var(--on-fill)] text-[13px]">{d.unread}</span>}</Link>{f.on ? <Button variant="primary" disabled={busy || !dirty} onClick={() => keep(true)}>{busy ? 'Saving…' : 'Save changes'}</Button> : <Button variant="primary" disabled={busy} onClick={() => keep(true)}>{busy ? 'Saving…' : 'Put it online'}</Button>}</>}
        tabs={<div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">{parts.map(([k, l]) => <Button key={k} className="shrink-0" aria-pressed={part === k} variant={part === k ? 'primary' : 'secondary'} onClick={() => setPart(k)}>{l}</Button>)}</div>} />
      <ErrorText>{error}</ErrorText><GoodText>{saved}</GoodText>
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-8 items-start">
        <div className="grid gap-6">
          {part === 'look' && <>
            <div><Heading>What is it for?</Heading><div className="grid grid-cols-2 gap-3">{[['shop', 'Sell online', 'Your items and prices, with a basket.'], ['pro', 'Show my business', booking ? 'Services, booking and messages.' : 'Services, photos and messages.']].map(([k, l, x]) => <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => f.kind !== k && kind(k)} className={`${card(f.kind === k)} p-4`}><span className="block text-[16px] font-semibold">{l}</span><Muted>{x}</Muted></button>)}</div></div>
            <div><Heading>Choose a template</Heading><div className="grid grid-cols-2 gap-3" style={brandColours(f.colour)}>{TEMPLATES.filter((x) => x.kind === f.kind && !x.premium).map((x) => <button key={x.id} type="button" aria-pressed={tpl.id === x.id} onClick={() => set('template', x.id)} className={card(tpl.id === x.id)}><Sketch id={x.id} /><span className="block p-3 border-t border-[var(--line)]"><span className="block text-[15.5px] font-semibold">{x.name}</span><Muted>{x.text}</Muted></span></button>)}</div></div>
            <div><Heading>Premium designs</Heading><Muted className="block mb-3">{d.premium ? 'Yours to use. Change between them whenever you like.' : 'Try any of them here with your own words and pictures. Nothing changes for visitors until premium is on.'}</Muted><div className="grid grid-cols-2 gap-3" style={brandColours(f.colour)}>{TEMPLATES.filter((x) => x.kind === f.kind && x.premium).sort((x, y) => (y === best) - (x === best)).map((x) => <button key={x.id} type="button" aria-pressed={tpl.id === x.id} onClick={() => set('template', x.id)} className={card(tpl.id === x.id)}><Sketch id={x.id} /><span className="block p-3 border-t border-[var(--line)]"><span className="flex flex-wrap items-center gap-2 text-[15.5px] font-semibold">{x.name}{x === best && <Badge tone="info">For your trade</Badge>}</span><Muted>{x.text}</Muted></span></button>)}</div>
              {locked && <Panel className="p-4 mt-3 flex flex-wrap items-center justify-between gap-3 text-[14.5px]"><span className="flex-1 min-w-[220px]">{asked ? 'We have your request. Sellaris will contact you, and premium turns on in your account.' : `You are trying ${tpl.name}. Until premium is on, visitors see an included design.`}</span>{!asked && staff.planState && staff.planState !== 'open' ? <Link to="/settings/billing"><Button type="button" variant="primary">Get premium</Button></Link> : !asked && <Button type="button" variant="primary" disabled={busy} onClick={async () => { if (await save(() => rpc('premium_ask', { p_tenant_id: staff.tenant_id }))) setAsked(true) }}>Ask for premium</Button>}</Panel>}</div>
            <Field label="Your colour" hint="We darken pale colours so words stay easy to read."><span className="flex items-center gap-3"><input type="color" value={f.colour} onChange={on('colour')} aria-label="Your colour" className="w-14 h-11 rounded-[var(--radius)] border border-[var(--line-strong)] bg-transparent p-1" /><span style={brandColours(f.colour)}><span className="inline-flex items-center h-11 px-5 rounded-[var(--radius)] bg-[var(--brand)] text-white text-[14px] font-semibold">How buttons will look</span></span></span></Field>
            <div className="grid sm:grid-cols-2 gap-5"><Photo label="Logo" hint="Square works best" url={f.logo_url} onChange={(u) => set('logo_url', u)} /><Photo label="Main picture" hint="Your place, food or work" shape="w-32 h-20" url={f.cover_url} onChange={(u) => set('cover_url', u)} /></div></>}
          {part === 'words' && <>
            <Field label="Headline" hint="The first words people read. Your name is used if you leave it empty."><Input value={f.tagline} maxLength={70} onChange={on('tagline')} placeholder={shop ? 'e.g. Pepper soup, cold drinks and good company' : 'e.g. Braids that last, done with care'} /></Field>
            <Field label="About your business"><Textarea rows={5} maxLength={1200} value={f.about} onChange={on('about')} placeholder="How you started, what you are known for" /></Field>
            <Week b={f} onChange={(v) => set('week', v)} />
            <Field label={weekOf(f) ? 'Anything else about your hours' : 'Or write your hours yourself'}><Textarea rows={3} maxLength={300} value={f.hours} onChange={on('hours')} placeholder={'Mon to Fri, 10am to 10pm\nSat and Sun, noon to midnight'} /></Field>
            {shop ? <>
              {items.length === 0 ? <Panel className="p-4 text-[14.5px]">You have no items yet. <Link className="text-[var(--brand)] font-semibold" to="/inventory">Add items with pictures</Link> and they show here by themselves.</Panel> : <Panel className="p-4 text-[14.5px]">Your items, prices and stock come from the till, so they always match. {!d.shop?.ordering && <>Customers can look but not order yet. <Link className="text-[var(--brand)] font-semibold" to="/settings/online">Turn on online orders</Link></>}</Panel>}
              {['boutique', 'classic'].includes(tpl.id) && <Field label="Name for your list of items"><Input value={f.shop_title} maxLength={40} onChange={on('shop_title')} placeholder={tpl.id === 'boutique' ? 'See the collection' : 'e.g. Our menu'} /></Field>}
              <Field label="Items to show first" hint="Up to six."><Select value="" disabled={f.featured.length >= 6} onChange={(e) => e.target.value && set('featured', [...f.featured, e.target.value])}><option value="">{f.featured.length >= 6 ? 'Six chosen' : 'Add an item…'}</option>{items.filter((i) => !f.featured.includes(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>
              {f.featured.length > 0 && <ul className="flex flex-wrap gap-2 -mt-3">{f.featured.map((id) => { const n = items.find((i) => i.id === id).name; return <li key={id}><Button size="sm" type="button" aria-label={`Take out ${n}`} onClick={() => set('featured', f.featured.filter((x) => x !== id))}>{n} ✕</Button></li> })}</ul>}</>
              : <>
                {booking ? <Panel className="p-4 text-[14.5px]">Your services, prices and free times come from <Link className="text-[var(--brand)] font-semibold" to="/appointments">Appointments</Link>. Customers can book from the page.</Panel> : <>{<Panel className="p-4 text-[14.5px]">Want customers to choose a day and time themselves? {hasTool(staff, 'appointments') ? <>Turn on online booking in <Link className="text-[var(--brand)] font-semibold" to="/appointments">Appointments</Link>.</> : <>Turn on Appointments in <Link className="text-[var(--brand)] font-semibold" to="/settings/tools">Business tools</Link>.</>}</Panel>}
                  <Rows label="Services" hint="What you do. Leave the price empty if it depends." rows={f.services} max={24} add="Add a service" onChange={(v) => set('services', v)} fields={[['name', 'Name of the service', { max: 80 }], ['text', 'A few words about it', { max: 240, long: true }], ['price', 'Price from', { type: 'number' }], ['photo', 'Picture', { photo: true }]]} /></>}
                {booking && <Muted className="-mt-3">Pictures for your services: add them in Photos, in the same order as your services.</Muted>}
                <Rows label="Your people" rows={f.people} max={12} add="Add a person" onChange={(v) => set('people', v)} fields={[['name', 'Name', { max: 60 }], ['role', 'What they do', { max: 60 }], ['photo', 'Picture', { photo: true }]]} /></>}
            <Rows label="What customers say" hint="Use real words from real customers, with their permission." rows={f.reviews} max={6} add="Add a comment" onChange={(v) => set('reviews', v)} fields={[['text', 'What they said', { max: 280, long: true }], ['name', 'Their name', { max: 60 }]]} /></>}
          {part === 'photos' && <Gallery list={f.gallery} onChange={(v) => { setF((x) => ({ ...x, gallery: typeof v === 'function' ? v(x.gallery) : v })); setSaved(null) }} />}
          {part === 'contact' && <>
            <Panel className="p-4 text-[14.5px]">Your address and phone number come from <Link className="text-[var(--brand)] font-semibold" to="/settings/stores">Stores</Link>.{!d.store?.address && ' Your main store has no address yet.'}{!d.store?.phone && ' It has no phone number yet.'}</Panel>
            <ToggleRow title="Let people send you a message" desc="It rings your bell in Sellaris. You call or WhatsApp them back." checked={f.messages !== false} onChange={(v) => set('messages', v)} />
            <div className="grid grid-cols-2 gap-4"><Field label="WhatsApp number"><Input type="tel" value={f.whatsapp} maxLength={20} onChange={on('whatsapp')} placeholder="0803 000 0000" /></Field><Field label="Instagram name"><Input value={f.instagram} maxLength={60} onChange={on('instagram')} placeholder="yourname" /></Field><Field label="Facebook name"><Input value={f.facebook} maxLength={60} onChange={on('facebook')} /></Field><Field label="TikTok name"><Input value={f.tiktok} maxLength={60} onChange={on('tiktok')} /></Field></div></>}
          {part === 'share' && <Share d={d} f={f} onDone={onDone} onError={setError} />}
          {part !== 'share' && <div className="flex flex-wrap items-center gap-3 pt-2">{f.on ? <><Button variant="primary" disabled={busy || !dirty} onClick={() => keep(true)}>{busy ? 'Saving…' : 'Save changes'}</Button><Button variant="ghost" disabled={busy} onClick={() => window.confirm('Take your website off the internet? Your words and pictures stay here.') && keep(false)}>Take it offline</Button></> : <><Button variant="primary" disabled={busy} onClick={() => keep(true)}>Put it online</Button><Button disabled={busy || !dirty} onClick={() => keep(false)}>Save and finish later</Button></>}<Button type="button" className="lg:hidden" onClick={() => setSeeing(true)}>See it</Button></div>}
          {!f.on && shop && !t.public_menu_enabled && <Muted>Putting it online lets anyone with the link see your items and prices.</Muted>}
        </div>
        {beside && <aside className="sticky top-6"><div className="flex justify-between items-center mb-3"><Muted>{dirty ? 'Not saved yet' : 'How it looks'}</Muted><div className="flex gap-1">{[[false, Monitor, 'Computer'], [true, Smartphone, 'Phone']].map(([v, Icon, l]) => <button key={l} type="button" aria-label={l} aria-pressed={phone === v} onClick={() => setPhone(v)} className={`w-10 h-10 grid place-items-center rounded-[var(--radius)] ${phone === v ? 'bg-[var(--surface-3)] text-[var(--brand)]' : 'text-[var(--ink-text-muted)]'}`}><Icon size={19} /></button>)}</div></div><Preview site={site} phone={phone} /></aside>}
      </div>
      {seeing && <Modal title="How it looks" onClose={() => setSeeing(false)}><Preview site={site} phone /></Modal>}
    </div>
  )
}

// Each day has its own times, so the page can say when you are open right now.
function Week({ b, onChange }) {
  const week = weekOf(b)
  const set = (d, v) => { const next = [...(week || Array(7).fill(null))]; next[d] = v; onChange(next.some(Boolean) ? next : null) }
  if (!week) return <div><span className="block text-[14px] font-semibold">Opening hours</span><Muted className="block mb-2">Your website can say “Open now, until 9pm”.</Muted><Button size="sm" type="button" onClick={() => onChange([null, ...Array(6).fill({ o: '09:00', c: '18:00' })])}>Set the time for each day</Button></div>
  const time = (d, k, l) => <Input type="time" value={week[d][k]} aria-label={`${DAYS[d]} ${l}`} required onChange={(e) => e.target.value && set(d, { ...week[d], [k]: e.target.value })} className="w-[122px]!" />
  return <fieldset><legend className="text-[14px] font-semibold mb-2">Opening hours</legend><ul className="grid gap-2">{[1, 2, 3, 4, 5, 6, 0].map((d) => <li key={d} className="flex flex-wrap items-center gap-x-3 gap-y-1 min-h-11"><label className="flex items-center gap-2.5 w-[124px] text-[14.5px]"><input type="checkbox" checked={!!week[d]} onChange={(e) => set(d, e.target.checked ? week.find(Boolean) || { o: '09:00', c: '18:00' } : null)} className="w-4 h-4 accent-[var(--brand)]" />{DAYS[d]}</label>{week[d] ? <span className="flex items-center gap-2 text-[14.5px]">{time(d, 'o', 'opens')} to {time(d, 'c', 'closes')}</span> : <Muted>Closed</Muted>}</li>)}</ul></fieldset>
}

function Gallery({ list, onChange }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const left = 12 - list.length
  const take = (e) => { const files = [...e.target.files].slice(0, left); e.target.value = ''; if (files.length) save(async () => { for (const x of files) { const u = await uploadItemPicture(staff.tenant_id, await shrinkPicture(x)); onChange((now) => [...now, u].slice(0, 12)) } }) }
  const move = (i) => onChange(list.map((x, j) => (j === i - 1 ? list[i] : j === i ? list[i - 1] : x)))
  return (
    <div><Heading>Photos</Heading><p className="text-[14.5px] mb-4">Your place, your work, your people. Up to 12. Bright photos taken in daytime work best.</p>
      {list.length > 0 && <ul className="grid grid-cols-3 gap-3 mb-4">{list.map((u, i) => <li key={u + i}><img src={u} alt={`Photo ${i + 1}`} className="w-full aspect-square object-cover rounded-[var(--radius)]" /><div className="flex justify-between text-[14px] mt-1.5">{i > 0 ? <button type="button" className="text-[var(--brand)]" aria-label={`Move photo ${i + 1} forward`} onClick={() => move(i)}>Move up</button> : <Muted>First</Muted>}<button type="button" className="text-[var(--danger)]" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(list.filter((_, j) => j !== i))}>Remove</button></div></li>)}</ul>}
      <ErrorText>{error}</ErrorText>{left > 0 && <label className="inline-flex items-center h-11 px-5 rounded-[var(--radius)] border border-[var(--line-strong)] bg-[var(--surface)] font-semibold text-[14.5px] cursor-pointer focus-within:outline-2 focus-within:outline-[var(--brand)]">{busy ? 'Saving…' : 'Add photos'}<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={take} /></label>}</div>
  )
}

function Share({ d, f, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [name, setName] = useState(d.web)
  const [good, setGood] = useState(null)
  const code = useRef(null)
  const { data: own, reload } = useLoad(() => rpc('domain_info', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const shared = () => { markShared(staff.tenant_id).catch(() => {}) }
  const link = siteLink(d.web, own); const short = link.replace(/^https?:\/\//, '')
  const words = f.kind === 'shop' ? 'Scan to shop' : d.booking ? 'Scan to book' : d.rooms || d.hotel ? 'Scan to book a room' : 'Scan to visit us'
  async function submit(e) { e.preventDefault(); let v; if (await save(async () => { v = await rpc('site_name_set', { p_tenant_id: staff.tenant_id, p_name: name }) })) { setName(v); setGood('Your new address is ready. The old one still works.'); onDone() } }
  const download = async () => {
    shared()
    const svg = new XMLSerializer().serializeToString(code.current.querySelector('svg')); const img = new Image()
    img.src = `data:image/svg+xml;base64,${btoa(svg)}`; await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 1200 }); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 1200); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 1200, 1200)
    Object.assign(document.createElement('a'), { href: c.toDataURL('image/png'), download: `${d.web}-code.png` }).click()
  }
  const poster = <div style={brandColours(f.colour)} className="bg-white text-black text-center border-[10px] border-[var(--brand)] rounded-[28px] px-8 py-10 max-w-[440px] mx-auto break-inside-avoid">{f.logo_url && <img src={f.logo_url} alt="" className="w-20 h-20 rounded-full object-cover mx-auto mb-4" />}<div className="font-display text-[32px] font-semibold leading-tight">{d.name}</div><div className="text-[20px] mt-1 mb-6">{words}</div><div className="flex justify-center"><QrCode text={link} size={260} label={words} /></div><div className="text-[17px] font-semibold mt-6 break-all">{short}</div></div>
  return (
    <div className="grid gap-7">
      <form onSubmit={submit}><Field label="Your web address" hint="Letters, numbers and hyphens. Choose it before you print your code. If you change it later, the old one still works."><span className="flex gap-2"><Input value={name} minLength={3} maxLength={40} onChange={(e) => { setName(e.target.value); setGood(null) }} required /><Button className="h-11 shrink-0" disabled={busy || name === d.web}>{busy ? 'Saving…' : 'Use this'}</Button></span></Field><div className="mt-2"><ErrorText>{error}</ErrorText><GoodText>{good}</GoodText></div></form>
      {!f.on && <Panel className="p-4 text-[14.5px]">Your website is not online yet. The code will work once you put it online.</Panel>}
      <div className="flex flex-wrap items-center gap-6"><div ref={code}><QrCode text={link} size={170} label="Code for your website" /></div><div className="min-w-0 flex-1"><a href={link} target="_blank" rel="noreferrer" className="text-[15.5px] font-semibold text-[var(--brand)] break-all">{short}</a><div className="flex flex-wrap gap-2 mt-3"><Button size="sm" onClick={() => { shared(); navigator.clipboard.writeText(link).then(() => setGood('Link copied.')) }}>Copy link</Button><a className={linkButton} target="_blank" rel="noreferrer" onClick={shared} href={whatsappLink('', `${d.name}: ${link}`)}>Share on WhatsApp</a><Button size="sm" onClick={download}>Download code</Button></div></div></div>
      <div><Heading>A poster for your door or table</Heading>{poster}<div className="text-center mt-4"><Button variant="primary" onClick={() => { shared(); window.print() }}>Print poster</Button></div><PrintSheet>{poster}</PrintSheet></div>
      <OwnAddress own={own} reload={reload} />
    </div>
  )
}

// A paid extra: the business's own name on the internet, such as adirehouse.com.
function OwnAddress({ own, reload }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [v, setV] = useState('')
  const [change, setChange] = useState(false)
  const ask = async (e) => { e.preventDefault(); if (await save(() => rpc('domain_ask', { p_tenant_id: staff.tenant_id, p_domain: v }))) { setChange(false); reload() } }
  return (
    <div><Heading>Use your own web address</Heading>
      {own && !change ? <Panel className="p-4 text-[15px]"><p className="font-semibold">{own.domain}</p><p className="mt-1">{own.status === 'on' ? 'It is on. Your link and code above now use it, and the old address still works.' : own.status === 'off' ? 'It is off for now. Ask Sellaris to turn it back on.' : 'We have your request. Sellaris will contact you about the price and what to change where you bought the name.'}</p><button type="button" className="text-[14.5px] font-semibold text-[var(--brand)] mt-3" onClick={() => { setV(own.domain); setChange(true) }}>Use a different address</button></Panel>
        : <form onSubmit={ask}><Muted className="block mb-3">Customers type your name and see only your business. This is a paid extra. If you do not own a name yet, tell us the one you want.</Muted><span className="flex gap-2"><Input value={v} onChange={(e) => setV(e.target.value)} aria-label="Your own web address" placeholder="e.g. adirehouse.com" maxLength={120} autoCapitalize="none" autoCorrect="off" required /><Button className="h-11 shrink-0" disabled={busy}>{busy ? 'Sending…' : 'Ask for it'}</Button></span>{own?.status === 'on' && <Muted className="block mt-2">{own.domain} stops working when you ask for another.</Muted>}</form>}
      <div className="mt-2"><ErrorText>{error}</ErrorText></div></div>)
}

export function WebsiteMessages() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(() => get(supabase.from('web_messages').select('*').eq('tenant_id', staff.tenant_id).order('created_at', { ascending: false }).limit(300)), [staff.tenant_id])
  const { error: bad, save } = useSave()
  const seen = async (m) => { if (await save(() => updateRow('web_messages', m.id, { seen_at: m.seen_at ? null : new Date().toISOString() }))) reload() }
  const setup = can(staff, 'settings')
  return (
    <div className="max-w-[820px]"><Stage title="Messages" note="From people who visited your website." action={setup && <Link className={`${linkButton} h-11!`} to="/website">Website</Link>} /><ErrorText>{bad || error}</ErrorText>
      {loading && !data ? <Loading /> : data && !data.length ? <Panel className="p-6 text-[14.5px]">No messages yet. They show here and ring your bell.</Panel> : <div className="grid gap-3">{(data || []).map((m) => <Panel key={m.id} className="p-5"><div className="flex flex-wrap justify-between gap-2"><div><h2 className="text-[17px] font-semibold">{m.name}</h2><Muted>{fmtTime(m.created_at)}{m.about && `, about ${m.about}`}</Muted></div>{!m.seen_at && <Badge tone="info">New</Badge>}</div><p className="text-[15.5px] leading-relaxed whitespace-pre-wrap break-words my-3">{m.body}</p><div className="flex flex-wrap items-center gap-2"><a className={linkButton} href={`tel:${m.phone}`}>Call {m.phone}</a><a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(m.phone, `Hello ${m.name}, thank you for writing to ${staff.businessName}. `)}>WhatsApp</a><Button size="sm" variant="ghost" onClick={() => seen(m)}>{m.seen_at ? 'Mark as new' : 'Mark as answered'}</Button>{setup && <Button size="sm" variant="ghost" onClick={async () => { if (window.confirm(`Delete the message from ${m.name}?`) && await save(() => get(supabase.from('web_messages').delete().eq('id', m.id)))) reload() }}>Delete</Button>}</div></Panel>)}</div>}</div>
  )
}
