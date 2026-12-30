import { useState } from 'react'
import { rpc } from '@/lib/api'
import { fmtDate, naira } from '@/lib/format'
import { FEATURES } from '@/lib/plans'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Muted, PageIntro, Panel, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

export default function Plans() {
  const { data, error, loading, reload } = useLoad(() => rpc('admin_billing'), [])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return (
    <>
      <PageIntro title="Plans and payments">What each plan costs and opens, whether businesses are charged, and what they have paid you.</PageIntro>
      <Prices data={data} onDone={reload} />
      <section className="mt-8"><Heading>Payments received</Heading>
        <DataTable rows={data.payments.map((p) => ({ ...p, id: p.reference }))} empty="No payments yet." columns={[{ label: 'Date', get: (p) => fmtDate(p.paid_at) }, { label: 'Business', get: (p) => p.name }, { label: 'Plan', get: (p) => data.plans.find((x) => x.code === p.plan_code)?.name }, { label: 'Months', get: (p) => p.months || 'Change of plan' }, { label: 'How', get: (p) => (p.id.startsWith('man_') ? 'Recorded by admin' : 'Paystack') }, { label: 'Amount', right: true, get: (p) => naira(p.amount) }]} /></section>
    </>
  )
}

const NUMBERS = ['price', 'branch_limit', 'staff_limit', 'store_price', 'payroll_price', 'site_price', 'site_setup']
function Prices({ data, onDone }) {
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [s, setS] = useState(data.settings)
  const [plans, setPlans] = useState(data.plans.map((p) => ({ ...p, ...Object.fromEntries(NUMBERS.map((k) => [k, p[k] ?? ''])) })))
  const set = (i, k, v) => { setPlans(plans.map((p, j) => (j === i ? { ...p, [k]: v } : p))); setSaved(false) }
  const tick = (i, key) => set(i, 'features', plans[i].features.includes(key) ? plans[i].features.filter((k) => k !== key) : [...plans[i].features, key])
  async function submit(e) {
    e.preventDefault()
    if (s.enforce && !data.settings.enforce && !window.confirm(`Start charging? Every business here now without free access gets its ${s.trial_days} days of everything from today. After that they use the Free plan until they pay. Businesses that join later start on Free, and their owner starts the trial.`)) return
    const p_plans = plans.map((p) => ({ ...p, ...Object.fromEntries(NUMBERS.map((k) => [k, p[k] === '' ? null : Number(p[k])])) }))
    const ok = await save(() => rpc('admin_save_billing', { p_enforce: s.enforce, p_trial_days: Number(s.trial_days), p_grace_days: Number(s.grace_days), p_plans }))
    setSaved(ok); if (ok) onDone()
  }
  const number = (i, k, label, more) => <Field label={label}><Input type="number" min="1" value={plans[i][k]} onChange={(e) => set(i, k, e.target.value)} {...more} /></Field>
  return (
    <form onSubmit={submit}>
      <Panel className="p-5">
        <ToggleRow title="Charge businesses" desc="Off: everyone uses all of Sellaris free. Turn on only after the Paystack key is saved in Supabase and you have tested a payment." checked={s.enforce} onChange={(v) => { setS({ ...s, enforce: v }); setSaved(false) }} />
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-6 my-6">
          {plans.map((p, i) => { const free = p.code === 'free'; return (
            <fieldset key={p.code} className="grid gap-3 content-start"><legend className="sr-only">{p.name}</legend>
              <Field label="Plan name"><Input value={p.name} onChange={(e) => set(i, 'name', e.target.value)} required /></Field>
              {free ? <Field label="Price a month"><Input value="Free" disabled readOnly /></Field> : number(i, 'price', 'Price a month (₦)', { min: 100, required: true })}
              <div className="grid grid-cols-2 gap-3">{number(i, 'branch_limit', 'Stores', { placeholder: 'No limit' })}{number(i, 'staff_limit', 'Staff', { min: 0, placeholder: 'No limit' })}</div>
              {!free && <div className="grid grid-cols-2 gap-3">{number(i, 'store_price', 'Extra store (₦)', { placeholder: 'Not sold' })}{number(i, 'payroll_price', 'Payroll (₦)', { placeholder: 'Not sold' })}{number(i, 'site_price', 'Premium site (₦)', { placeholder: 'Not sold' })}{number(i, 'site_setup', 'Site set-up, once (₦)', { placeholder: 'None' })}</div>}
              <label className="text-[14px] flex gap-2 items-center"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={p.active} onChange={(e) => set(i, 'active', e.target.checked)} />Offer this plan</label>
            </fieldset>
          ) })}
        </div>
        <Muted className="block mb-6">Staff does not count the owner. A year costs ten months. When the Free plan is not offered, the till stops when a trial or a paid plan ends.</Muted>
        <Heading>What each plan opens</Heading>
        <div className="overflow-x-auto -mx-5 px-5"><table className="w-full min-w-[560px] text-[14.5px]">
          <thead><tr className="border-b border-[var(--line)]"><th className="text-left font-semibold py-2.5">Part of Sellaris</th>{plans.map((p) => <th key={p.code} className="font-semibold px-2 w-[92px]">{p.name}</th>)}</tr></thead>
          <tbody>{FEATURES.map(([key, title]) => <tr key={key} className="border-b border-[var(--line)]"><th scope="row" className="text-left font-normal py-1">{title}</th>{plans.map((p, i) => <td key={p.code} className="text-center"><label className="inline-grid place-items-center w-11 h-10 cursor-pointer"><input type="checkbox" className="w-4.5 h-4.5 accent-[var(--brand)]" aria-label={`${title}, ${p.name}`} checked={p.features.includes(key)} onChange={() => tick(i, key)} /></label></td>)}</tr>)}</tbody>
        </table></div>
        <div className="grid grid-cols-2 gap-4 max-w-[460px] mt-6"><Field label="Free trial (days)"><Input type="number" min="1" max="90" value={s.trial_days} onChange={(e) => setS({ ...s, trial_days: e.target.value })} required /></Field><Field label="Days to renew before Free"><Input type="number" min="0" max="60" value={s.grace_days} onChange={(e) => setS({ ...s, grace_days: e.target.value })} required /></Field></div>
        <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText></div><SaveBar busy={busy} label="Save plans" />
      </Panel>
    </form>
  )
}
