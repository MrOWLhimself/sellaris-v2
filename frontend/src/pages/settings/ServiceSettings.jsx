import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { getSettings, patchSettings, rpc } from '@/lib/api'
import { FLOOR_DEFAULTS, approveTablet, setDeviceMode } from '@/lib/floor'
import { fmtDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

export default function ServiceSettings() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    const [t, devices] = await Promise.all([getSettings(staff.tenant_id), rpc('floor_devices', { p_tenant_id: staff.tenant_id })])
    return { settings: t.settings, devices }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return <div className="max-w-[640px]"><Form settings={data.settings} /><Tablets devices={data.devices} reload={reload} /></div>
}

function Form({ settings }) {
  const { staff, refreshStaff } = useAuth()
  const { busy, error, setError, save } = useSave()
  const [f, setF] = useState({ ...FLOOR_DEFAULTS, ...settings.floor })
  const [saved, setSaved] = useState(false)
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  async function submit(e) {
    e.preventDefault()
    if (f.on && !f.own_phone && !f.shared) { setError('Let waitresses use their own phones, a shared tablet, or both.'); return }
    const n = (k, low, high) => Math.min(high, Math.max(low, Number(f[k]) || FLOOR_DEFAULTS[k]))
    if (await save(() => patchSettings(staff.tenant_id, { floor: { ...f, lock_seconds: n('lock_seconds', 15, 900), bar_minutes: n('bar_minutes', 1, 120), kitchen_minutes: n('kitchen_minutes', 1, 240) } }))) { setSaved(true); refreshStaff() }
  }
  return (
    <form onSubmit={submit}>
      <PageIntro>Waitresses take orders at the table, the bar and kitchen see them at once, and the cashier confirms the money. Give people the Waitress, Barman or Kitchen role in <Link to="/staff" className="text-[var(--violet)]">Staff</Link>.</PageIntro>
      <ToggleRow title="Table service" desc="Turns on table ordering, alerts with sound, and the Closing page." checked={f.on} onChange={(v) => set('on', v)} />
      {f.on && <>
        <Heading className="mt-6">How waitresses sign in</Heading>
        <ToggleRow title="On their own phone" desc="They sign in once and stay signed in." checked={f.own_phone} onChange={(v) => set('own_phone', v)} />
        <ToggleRow title="On a shared tablet" desc="They tap their name and enter a PIN." checked={f.shared} onChange={(v) => set('shared', v)} />
        {f.shared && <Field label="Lock a shared tablet after" className="max-w-[240px] mt-3"><Select value={String(f.lock_seconds)} onChange={(e) => set('lock_seconds', Number(e.target.value))}>{[[30, '30 seconds'], [60, '1 minute'], [120, '2 minutes'], [300, '5 minutes'], ...([30, 60, 120, 300].includes(Number(f.lock_seconds)) ? [] : [[f.lock_seconds, `${f.lock_seconds} seconds`]])].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select></Field>}
        <Heading className="mt-6">Money at the table</Heading>
        <ToggleRow title="Waitresses can take cash" desc="It stays on their name until the cashier says it was received." checked={f.cash} onChange={(v) => set('cash', v)} />
        <p className="text-[13px] text-[var(--ink-text-muted)] mt-2">Transfers show the account set in <Link to="/settings/payment-types" className="text-[var(--violet)]">Payment types</Link>.</p>
        <Heading className="mt-6">When an order is late</Heading>
        <div className="grid grid-cols-2 gap-4 max-w-[420px]"><Field label="Drinks turn red after (minutes)"><Input type="number" min="1" value={f.bar_minutes} onChange={(e) => set('bar_minutes', e.target.value)} /></Field><Field label="Food turns red after (minutes)"><Input type="number" min="1" value={f.kitchen_minutes} onChange={(e) => set('kitchen_minutes', e.target.value)} /></Field></div>
        <p className="text-[13px] text-[var(--ink-text-muted)] mt-2">If nobody answers an alert for 2 minutes, people with the Money right are told too.</p>
      </>}
      <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved. Other devices pick this up when they are next opened.'}</GoodText></div>
      <SaveBar busy={busy} label="Save changes" />
    </form>
  )
}

function Tablets({ devices, reload }) {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const { busy, error, save } = useSave()
  const [name, setName] = useState('')
  return (
    <section className="mt-9">
      <Heading>Shared tablets</Heading>
      <p className="text-[13px] text-[var(--ink-text-muted)] mb-3">Open this page on the tablet itself to add it. If waitresses may not use their own phones, only tablets on this list work for them.</p>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={devices} empty="No shared tablets yet." columns={[{ label: 'Tablet', get: (d) => d.name }, { label: 'Added', get: (d) => `${fmtDate(d.at)}${d.by ? `, ${d.by}` : ''}` }, { label: '', right: true, get: (d) => <button className="text-[13px] text-[var(--danger)] font-sans" disabled={busy} onClick={async () => { if (window.confirm(`Remove ${d.name}?`) && await save(() => rpc('floor_device_remove', { p_id: d.id }))) reload() }}>Remove</button> }]} />
      <form className="flex gap-2 mt-4 max-w-[440px]" onSubmit={async (e) => { e.preventDefault(); if (await save(() => approveTablet(staff, name.trim() || 'Shared tablet'))) { setDeviceMode('shared'); navigate('/login') } }}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. Bar tablet" aria-label="Name for this tablet" maxLength={60} /><Button type="submit" disabled={busy} className="shrink-0">Share this device</Button></form>
    </section>
  )
}
