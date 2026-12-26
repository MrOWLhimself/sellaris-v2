import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getSettings, patchSettings, rpc, updateRow } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate, naira, today } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Loading, Modal, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

export const off = (v) => (v.type === 'percent' ? `${Number(v.value)}% off` : `${naira(v.value)} off`)
const state = (v) => (!v.active ? ['Stopped', 'neutral'] : v.ends_on && v.ends_on < today() ? ['Ended', 'neutral'] : v.max_uses && v.used >= v.max_uses ? ['Used up', 'neutral'] : v.starts_on > today() ? ['Not started', 'info'] : ['Running', 'success'])

export default function Offers() {
  const { staff } = useAuth()
  const boss = can(staff, 'settings')
  const [edit, setEdit] = useState(null)
  const [birthday, setBirthday] = useState(false)
  const [kind, setKind] = useState('offer')
  const { data, error, loading, reload } = useLoad(() => rpc('voucher_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const rows = (data || []).filter((v) => v.source === kind)
  return (
    <div>
      <PageIntro action={boss && <div className="flex gap-2"><Button onClick={() => setBirthday(true)}>Birthday offer</Button><Button variant="primary" onClick={() => setEdit({})}>New code</Button></div>}>Customers give a code at the till or type it in your online shop, and the discount is taken off by itself. Any cashier can use one.</PageIntro>
      <div className="flex gap-2 mb-4">{[['offer', 'Your codes'], ['birthday', 'Birthday codes']].map(([k, l]) => <Button key={k} size="sm" variant={kind === k ? 'primary' : 'secondary'} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</Button>)}</div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <DataTable rows={rows} onRow={boss ? setEdit : undefined} empty={kind === 'offer' ? 'No codes yet.' : 'No birthday codes yet. Turn on the birthday offer, and add birthdays to your customers.'} columns={[
        { label: 'Code', get: (v) => <><span className="font-semibold">{v.code}</span><Muted className="block">{v.name}</Muted></> }, { label: 'Gives', get: (v) => <>{off(v)}{Number(v.min_spend) > 0 && <Muted className="block">on {naira(v.min_spend)} or more</Muted>}</> },
        { label: 'Until', get: (v) => (v.ends_on ? fmtDate(v.ends_on) : 'No end') }, { label: 'Used', right: true, get: (v) => `${v.used}${v.max_uses ? ` of ${v.max_uses}` : ''}` }, { label: 'Given away', right: true, get: (v) => naira(v.given) }, { label: 'Sales it brought', right: true, get: (v) => naira(v.sales) },
        { label: 'Status', get: (v) => <Badge tone={state(v)[1]}>{state(v)[0]}</Badge> }]} />}
      {edit && <CodeForm v={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload() }} />}
      {birthday && <Birthday onClose={() => setBirthday(false)} />}
    </div>
  )
}
function CodeForm({ v, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ code: v.code || '', name: v.name || '', type: v.type || 'percent', value: v.value || '', min_spend: Number(v.min_spend) || '', max_uses: v.max_uses || '', once_each: v.once_each ?? false, starts_on: v.starts_on || today(), ends_on: v.ends_on || '', active: v.active ?? true })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const row = { name: f.name.trim(), min_spend: Number(f.min_spend) || 0, max_uses: Number(f.max_uses) || null, once_each: f.once_each, starts_on: f.starts_on, ends_on: f.ends_on || null }
    if (await save(async () => {
      if (v.id) { await updateRow('vouchers', v.id, { ...row, active: f.active }); return }
      try { await get(supabase.from('vouchers').insert({ ...row, tenant_id: staff.tenant_id, code: f.code.toUpperCase().replace(/[^A-Z0-9]/g, ''), type: f.type, value: Number(f.value) })) } catch (x) { throw /duplicate|unique/i.test(x.message) ? new Error('You already have that code. Choose another.') : x }
    })) onDone()
  }
  return (
    <Modal title={v.id ? v.code : 'New code'} onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      {!v.id && <><Field label="Code" hint="Short and easy to say. Letters and numbers only."><Input value={f.code} minLength={3} maxLength={20} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="e.g. FRIDAY10" required autoCapitalize="characters" autoComplete="off" /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Type"><Select value={f.type} onChange={on('type')}><option value="percent">Percent</option><option value="flat">Naira</option></Select></Field><Field label={f.type === 'percent' ? 'Percent off' : 'Naira off'}><Input type="number" min="0.01" max={f.type === 'percent' ? 100 : undefined} step="any" value={f.value} onChange={on('value')} required /></Field></div></>}
      <Field label="What is it for?"><Input value={f.name} minLength={2} maxLength={80} onChange={on('name')} placeholder="e.g. Friday night offer" required /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Starts"><Input type="date" value={f.starts_on} onChange={on('starts_on')} required /></Field><Field label="Last day"><Input type="date" min={f.starts_on} value={f.ends_on} onChange={on('ends_on')} /></Field>
        <Field label="Smallest sale"><Input type="number" min="0" step="any" value={f.min_spend} onChange={on('min_spend')} placeholder="Any" /></Field><Field label="How many times in all"><Input type="number" min="1" step="1" value={f.max_uses} onChange={on('max_uses')} placeholder="No limit" /></Field></div>
      <div><ToggleRow title="Once for each customer" desc="They must give a phone number." checked={f.once_each} onChange={(x) => setF({ ...f, once_each: x })} />{v.id && <ToggleRow title="Running" checked={f.active} onChange={(x) => setF({ ...f, active: x })} />}</div>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div></form></Modal>
  )
}
function Birthday({ onClose }) {
  const { staff } = useAuth()
  const { data, error } = useLoad(() => getSettings(staff.tenant_id), [staff.tenant_id])
  return <Modal title="Birthday offer" onClose={onClose}>{data ? <BirthdayForm start={data.settings?.birthday} onClose={onClose} /> : error ? <ErrorText>{error}</ErrorText> : <Loading />}</Modal>
}
function BirthdayForm({ start, onClose }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({ on: false, type: 'percent', value: 10, days: 14, message: 'Happy birthday, {name}! Come and celebrate with us.', ...start })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  const submit = async (e) => { e.preventDefault(); if (await save(() => patchSettings(staff.tenant_id, { birthday: { ...f, value: Number(f.value) || 0, days: Number(f.days) || 14 } }))) setSaved(true) }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <ToggleRow title="Give customers something on their birthday" desc="Each morning Sellaris makes a code for them, tells your staff, and sends it on WhatsApp once WhatsApp is connected." checked={f.on} onChange={(v) => set('on', v)} />
      {f.on && <><div className="grid grid-cols-3 gap-4"><Field label="Type"><Select value={f.type} onChange={(e) => set('type', e.target.value)}><option value="percent">Percent</option><option value="flat">Naira</option></Select></Field><Field label="Off"><Input type="number" min="0" max={f.type === 'percent' ? 100 : undefined} step="any" value={f.value} onChange={(e) => set('value', e.target.value)} /></Field><Field label="Good for, days"><Input type="number" min="1" max="60" value={f.days} onChange={(e) => set('days', e.target.value)} /></Field></div>
        <Field label="Message" hint="{name} becomes their first name. The code and its last day are added for you."><Input value={f.message} maxLength={200} onChange={(e) => set('message', e.target.value)} /></Field></>}
      <div><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText><SaveBar busy={busy} label="Save changes" onCancel={onClose} /></div></form>
  )
}
