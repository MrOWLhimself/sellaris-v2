import { useState } from 'react'
import { rpc } from '@/lib/api'
import { fmtDate, naira } from '@/lib/format'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Panel, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const STATES = { open: ['Free access', 'neutral'], trial: ['Trial', 'info'], paid: ['Paid', 'success'], grace: ['Payment due', 'warning'], ended: ['Ended', 'danger'] }

export default function AdminBilling() {
  const { data, error, loading, reload } = useLoad(() => rpc('admin_billing'), [])
  const [editing, setEditing] = useState(null)
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return (
    <div className="grid gap-8">
      <Prices data={data} onDone={reload} />
      <section><Heading>Subscriptions</Heading>
        <DataTable rows={data.subscriptions.map((s) => ({ ...s, id: s.tenant_id }))} onRow={setEditing} empty="No businesses yet." columns={[
          { label: 'Business', get: (s) => s.name }, { label: 'Status', get: (s) => <Badge tone={STATES[s.state][1]}>{STATES[s.state][0]}</Badge> }, { label: 'Plan', get: (s) => data.plans.find((p) => p.code === s.plan)?.name || '—' },
          { label: 'Trial ends', get: (s) => (s.trial_ends_at ? fmtDate(s.trial_ends_at) : '—') }, { label: 'Paid until', get: (s) => (s.paid_until ? fmtDate(s.paid_until) : '—') }, { label: 'Free for good', get: (s) => (s.complimentary ? 'Yes' : 'No') },
        ]} /></section>
      <section><Heading>Payments received</Heading>
        <DataTable rows={data.payments.map((p) => ({ ...p, id: p.reference }))} empty="No payments yet." columns={[{ label: 'Date', get: (p) => fmtDate(p.paid_at) }, { label: 'Business', get: (p) => p.name }, { label: 'For', get: (p) => `${p.plan_code}, ${p.months} month${p.months > 1 ? 's' : ''}` }, { label: 'Amount', right: true, get: (p) => naira(p.amount) }]} /></section>
      {editing && <Subscription sub={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function Prices({ data, onDone }) {
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [s, setS] = useState(data.settings)
  const [plans, setPlans] = useState(data.plans.map((p) => ({ ...p, branch_limit: p.branch_limit ?? '', staff_limit: p.staff_limit ?? '' })))
  const set = (i, k, v) => { setPlans(plans.map((p, j) => (j === i ? { ...p, [k]: v } : p))); setSaved(false) }
  async function submit(e) {
    e.preventDefault()
    if (s.enforce && !data.settings.enforce && !window.confirm('Start charging? Businesses whose trial has ended will not be able to make new sales until they pay.')) return
    const p_plans = plans.map((p) => ({ ...p, price: Number(p.price), branch_limit: p.branch_limit === '' ? null : Number(p.branch_limit), staff_limit: p.staff_limit === '' ? null : Number(p.staff_limit) }))
    const ok = await save(() => rpc('admin_save_billing', { p_enforce: s.enforce, p_trial_days: Number(s.trial_days), p_grace_days: Number(s.grace_days), p_plans }))
    setSaved(ok); if (ok) onDone()
  }
  return (
    <form onSubmit={submit}><Heading>Plans and prices</Heading>
      <Panel className="p-5">
        <ToggleRow title="Charge businesses" desc="Off: everyone uses Sellaris free. Turn on only after the Paystack key is saved in Supabase and you have tested a payment." checked={s.enforce} onChange={(v) => { setS({ ...s, enforce: v }); setSaved(false) }} />
        <div className="grid sm:grid-cols-3 gap-5 my-4">
          {plans.map((p, i) => (
            <fieldset key={p.code} className="grid gap-3"><legend className="sr-only">{p.name}</legend>
              <Field label="Plan name"><Input value={p.name} onChange={(e) => set(i, 'name', e.target.value)} required /></Field>
              <Field label="Price a month (₦)"><Input type="number" min="100" value={p.price} onChange={(e) => set(i, 'price', e.target.value)} required /></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Stores"><Input type="number" min="1" value={p.branch_limit} placeholder="No limit" onChange={(e) => set(i, 'branch_limit', e.target.value)} /></Field><Field label="Staff logins"><Input type="number" min="1" value={p.staff_limit} placeholder="No limit" onChange={(e) => set(i, 'staff_limit', e.target.value)} /></Field></div>
              <label className="text-[13px] flex gap-2 items-center"><input type="checkbox" className="w-4 h-4 accent-[var(--violet)]" checked={p.active} onChange={(e) => set(i, 'active', e.target.checked)} />Offer this plan</label>
            </fieldset>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 max-w-[420px]"><Field label="Free trial (days)"><Input type="number" min="1" max="90" value={s.trial_days} onChange={(e) => setS({ ...s, trial_days: e.target.value })} required /></Field><Field label="Extra days before the till stops"><Input type="number" min="0" max="60" value={s.grace_days} onChange={(e) => setS({ ...s, grace_days: e.target.value })} required /></Field></div>
        <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText></div><SaveBar busy={busy} label="Save prices" />
      </Panel>
    </form>
  )
}
function Subscription({ sub, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [free, setFree] = useState(sub.complimentary)
  const [ends, setEnds] = useState(sub.trial_ends_at?.slice(0, 10) || '')
  return (
    <Modal title={sub.name} onClose={onClose}>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('admin_set_subscription', { p_tenant_id: sub.tenant_id, p_complimentary: free, p_trial_ends: ends || null }))) onDone() }}>
        <ToggleRow title="Free for good" desc="They never have to pay." checked={free} onChange={setFree} />
        <Field label="Trial ends"><Input type="date" value={ends} onChange={(e) => setEnds(e.target.value)} /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}
