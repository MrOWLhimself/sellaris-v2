import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime, naira } from '@/lib/format'
import { MetricCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Panel, SaveBar, Stage, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { YEAR } from '@/lib/plans'
import { StateBadge, typeName } from './shared'

export default function Business() {
  const { id } = useParams()
  const { data, error, loading, reload } = useLoad(async () => {
    const [b, billing] = await Promise.all([rpc('admin_business', { p_tenant_id: id }), rpc('admin_billing')])
    return { b, plans: billing.plans }
  }, [id])
  const { busy, error: saveError, save } = useSave()
  const [open, setOpen] = useState(null)
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const { b, plans } = data
  const planName = (c) => plans.find((p) => p.code === c)?.name || '—'
  const run = async (fn) => { if (await save(fn)) { setOpen(null); reload() } }
  const reopen = () => window.confirm(`Reopen ${b.name}? They can sell again straight away.`) && run(() => rpc('admin_pause_business', { p_tenant_id: id, p_pause: false, p_reason: null }))
  const login = (x) => window.confirm(x.active ? `Switch off the login of ${x.name}? They will be locked out of ${b.name}.` : `Switch the login of ${x.name} back on?`) && run(() => rpc('admin_set_login', { p_staff_id: x.id, p_active: !x.active }))
  const facts = [['Owner', b.owner || '—'], ['Email', b.email || '—'], ['Type', typeName(b.type)], ['Joined', fmtDate(b.joined)], ['Plan', planName(b.plan)], ['Trial ends', fmtDate(b.trial_ends_at)], ['Paid until', fmtDate(b.paid_until)], ['Extra stores', b.extra_stores || 'None'], ['Payroll extra', b.payroll ? 'Yes' : 'No'], ['Free for good', b.complimentary ? 'Yes' : 'No']]
  return (
    <>
      <Stage title={b.name} note={[typeName(b.type), b.owner && `run by ${b.owner}`].filter(Boolean).join(', ')} />
      <Link to="/businesses" className="text-[14px] font-semibold text-[var(--brand)]">Back to businesses</Link>
      <div className="flex flex-wrap items-center gap-3 mt-3 mb-5">
        <StateBadge state={b.state} />
        <div className="flex flex-wrap gap-2 md:ml-auto">
          <Button onClick={() => setOpen('access')}>Change access</Button><Button onClick={() => setOpen('payment')}>Record a payment</Button>
          {b.paused_at ? <Button variant="primary" disabled={busy} onClick={reopen}>Reopen business</Button> : <Button variant="danger" onClick={() => setOpen('pause')}>Pause business</Button>}
        </div>
      </div>
      {!open && <ErrorText>{saveError}</ErrorText>}
      {b.paused_at && <Panel className="p-4 mb-5 text-[14px]">Paused on {fmtDate(b.paused_at)}. They can sign in and see their records, but cannot make new sales. Reason shown to them: {b.paused_reason}</Panel>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <MetricCard label="Sales in 30 days" value={b.sales_30d} /><MetricCard label="Taken in 30 days" value={naira(b.taken_30d)} /><MetricCard label="Stores" value={b.stores} /><MetricCard label="Active logins" value={b.logins} />
      </div>
      <Panel className="p-5 mb-8"><dl className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-[14px]">{facts.map(([k, v]) => <div key={k}><dt className="text-[13px] text-[var(--ink-text-muted)]">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl></Panel>
      <div className="mb-8"><ToggleRow title="Premium website designs" desc={`A gift from you, whatever their plan. ${b.site ? 'They already pay for premium designs.' : 'Businesses on Pro, or who bought it, have it without this.'}`} disabled={busy} checked={!!b.premium} onChange={(v) => run(() => rpc('admin_premium_site', { p_tenant_id: id, p_on: v }))} />
        {b.domain && <ToggleRow title={`Own web address, ${b.domain.domain}`} desc={`Asked for on ${fmtDate(b.domain.asked_at)}. Add the address in Hostinger first, then turn it on after they have paid.`} disabled={busy} checked={b.domain.status === 'on'} onChange={(v) => run(() => rpc('admin_domain', { p_tenant_id: id, p_status: v ? 'on' : 'off' }))} />}</div>
      <div className="grid gap-8">
        <section><Heading>People</Heading><DataTable rows={b.people} empty="Nobody has joined yet." columns={[{ label: 'Name', get: (x) => x.name }, { label: 'Email', get: (x) => x.email || '—' }, { label: 'Role', get: (x) => x.role }, { label: 'Last signed in', get: (x) => fmtTime(x.last_in) }, { label: 'Login', get: (x) => <span className="flex items-center gap-3">{x.active ? 'On' : 'Off'}<Button size="sm" disabled={busy} onClick={() => login(x)}>{x.active ? 'Switch off' : 'Switch on'}</Button></span> }]} /></section>
        <section><Heading>Stores</Heading><DataTable rows={b.branches} empty="No stores yet." columns={[{ label: 'Store', get: (x) => x.name }, { label: 'Status', get: (x) => (x.open ? 'Open' : 'Closed') }]} /></section>
        <section><Heading>Payments to Sellaris</Heading><DataTable rows={b.payments} empty="No payments yet." columns={[{ label: 'Date', get: (p) => fmtDate(p.at) }, { label: 'Plan', get: (p) => planName(p.plan) }, { label: 'Months', get: (p) => p.months || 'Change of plan' }, { label: 'How', get: (p) => (p.id.startsWith('man_') ? 'Recorded by admin' : 'Paystack') }, { label: 'Amount', right: true, get: (p) => naira(p.amount) }]} /></section>
        <section><Heading>What admins changed here</Heading><DataTable rows={b.log} empty="No changes yet." columns={[{ label: 'When', get: (x) => fmtTime(x.created_at) }, { label: 'Change', get: (x) => x.action }, { label: 'Admin', get: (x) => x.email || '—' }]} /></section>
      </div>
      {open === 'pause' && <Pause b={b} busy={busy} error={saveError} run={run} onClose={() => setOpen(null)} />}
      {open === 'access' && <Access b={b} plans={plans} busy={busy} error={saveError} run={run} onClose={() => setOpen(null)} />}
      {open === 'payment' && <Payment b={b} plans={plans} busy={busy} error={saveError} run={run} onClose={() => setOpen(null)} />}
    </>
  )
}

function Pause({ b, busy, error, run, onClose }) {
  const [reason, setReason] = useState('')
  return (
    <Modal title={`Pause ${b.name}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(() => rpc('admin_pause_business', { p_tenant_id: b.id, p_pause: true, p_reason: reason })) }}>
        <p className="text-[14px] mb-4">Their till stops making new sales straight away. They can still sign in and see their records. Nothing is deleted.</p>
        <Field label="Reason (the business will see this)"><Input value={reason} onChange={(e) => setReason(e.target.value)} required autoFocus /></Field>
        <div className="mt-4"><ErrorText>{error}</ErrorText></div><SaveBar busy={busy} label="Pause business" busyLabel="Pausing…" danger onCancel={onClose} />
      </form>
    </Modal>
  )
}

function Access({ b, plans, busy, error, run, onClose }) {
  const [f, setF] = useState({ free: b.complimentary, plan: b.plan || '', trial: b.trial_ends_at?.slice(0, 10) || '', paid: b.paid_until?.slice(0, 10) || '', extra: b.extra_stores || 0, site: !!b.site, payroll: !!b.payroll })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title={`Access for ${b.name}`} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(() => rpc('admin_set_access', { p_tenant_id: b.id, p_complimentary: f.free, p_plan: f.plan || null, p_trial_ends: f.trial || null, p_paid_until: f.paid || null, p_stores: Number(f.extra) || 0, p_site: f.site, p_payroll: f.payroll })) }}>
        <ToggleRow title="Free for good" desc="They never have to pay." checked={f.free} onChange={(v) => setF({ ...f, free: v })} />
        <Field label="Plan"><Select value={f.plan} onChange={set('plan')}><option value="">No plan chosen</option>{plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></Field>
        <Field label="Trial ends"><Input type="date" value={f.trial} onChange={set('trial')} /></Field>
        <Field label="Paid until" hint="If you received money, use Record a payment instead. It moves this date for you."><Input type="date" value={f.paid} onChange={set('paid')} /></Field>
        <Extras {...{ f, setF }} />
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}

const Extras = ({ f, setF }) => <div className="grid grid-cols-2 gap-4 items-end"><Field label="Extra stores"><Input type="number" min="0" max="50" value={f.extra} onChange={(e) => setF({ ...f, extra: e.target.value })} /></Field><label className="text-[14px] flex gap-2 items-center h-11"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={f.site} onChange={(e) => setF({ ...f, site: e.target.checked })} />Premium website</label><label className="text-[14px] flex gap-2 items-center h-11"><input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={f.payroll} onChange={(e) => setF({ ...f, payroll: e.target.checked })} />Payroll</label></div>

function Payment({ b, plans: all, busy, error, run, onClose }) {
  const plans = all.filter((p) => Number(p.price) > 0)
  const first = plans.some((p) => p.code === b.plan) ? b.plan : plans[0].code
  const setup = (n) => (n.site && !b.site_setup_paid ? Number(plans.find((x) => x.code === n.plan).site_setup || 0) : 0)
  const price = (n) => { const p = plans.find((x) => x.code === n.plan); return String((Number(p.price) + (Number(n.extra) || 0) * Number(p.store_price || 0) + (n.site ? Number(p.site_price || 0) : 0) + (n.payroll ? Number(p.payroll_price || 0) : 0)) * (n.months === 12 ? YEAR : n.months) + setup(n)) }
  const [f, setF] = useState(() => { const n = { plan: first, months: 1, extra: b.extra_stores || 0, site: !!b.site, payroll: !!b.payroll }; return { ...n, amount: price(n) } })
  const pick = (x) => { const n = { ...f, ...x }; setF({ ...n, amount: price(n) }) }
  return (
    <Modal title={`Record a payment from ${b.name}`} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(() => rpc('admin_record_payment', { p_tenant_id: b.id, p_plan: f.plan, p_months: f.months, p_amount: Number(f.amount), p_stores: Number(f.extra) || 0, p_site: f.site, p_payroll: f.payroll, p_setup: setup(f) })) }}>
        <p className="text-[14px]">For money paid to you directly, such as a bank transfer. Paystack payments are added by themselves.</p>
        <Field label="Plan"><Select value={f.plan} onChange={(e) => pick({ plan: e.target.value })}>{plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></Field>
        <Field label="Months paid for"><Select value={f.months} onChange={(e) => pick({ months: Number(e.target.value) })}>{[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}</Select></Field>
        <Extras {...{ f, setF: pick }} />
        <Field label="Amount received (₦)" hint={setup(f) ? `With ${naira(setup(f))} to set up their website, paid once.` : undefined}><Input type="number" min="1" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Record payment" onCancel={onClose} />
      </form>
    </Modal>
  )
}
