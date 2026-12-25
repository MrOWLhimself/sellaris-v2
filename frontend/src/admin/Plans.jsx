import { useState } from 'react'
import { rpc } from '@/lib/api'
import { fmtDate, naira } from '@/lib/format'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, PageIntro, Panel, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

export default function Plans() {
  const { data, error, loading, reload } = useLoad(() => rpc('admin_billing'), [])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return (
    <>
      <PageIntro title="Plans and payments">What each plan costs, whether businesses are charged, and what they have paid you.</PageIntro>
      <Prices data={data} onDone={reload} />
      <section className="mt-8"><Heading>Payments received</Heading>
        <DataTable rows={data.payments.map((p) => ({ ...p, id: p.reference }))} empty="No payments yet." columns={[{ label: 'Date', get: (p) => fmtDate(p.paid_at) }, { label: 'Business', get: (p) => p.name }, { label: 'Plan', get: (p) => data.plans.find((x) => x.code === p.plan_code)?.name }, { label: 'Months', get: (p) => p.months }, { label: 'How', get: (p) => (p.id.startsWith('man_') ? 'Recorded by admin' : 'Paystack') }, { label: 'Amount', right: true, get: (p) => naira(p.amount) }]} /></section>
    </>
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
    <form onSubmit={submit}>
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
