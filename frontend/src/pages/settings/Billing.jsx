import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Minus, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { inStoreApp } from '@/lib/app'
import { billing } from '@/lib/billing'
import { fmtDate, naira } from '@/lib/format'
import { isOwner } from '@/lib/permissions'
import { adds, people, stores, YEAR } from '@/lib/plans'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { TrialStart } from '@/components/TrialStart'
import { DataTable, ErrorText, GoodText, Heading, Loading, Muted, Panel, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const SAY = {
  paused: (s) => ['Your business is paused', `The till cannot make new sales. Reason: ${s.paused_reason} Everything you have recorded is safe. Contact Sellaris to reopen it.`],
  open: () => ['You have free access', 'Every part of Sellaris is open to you and there is nothing to pay.'],
  trial: (s) => [`Your free trial runs until ${fmtDate(s.ends_at)}`, `You can use everything until then. ${s.paid_until ? `After that you go back to the plan you paid for, until ${fmtDate(s.paid_until)}.` : 'After that you go on with the Free plan, or choose a bigger one below.'} Nothing you recorded is lost.`],
  paid: (s) => [`${s.now} plan, paid until ${fmtDate(s.ends_at)}`, 'It does not renew by itself. We remind you here before it ends.'],
  grace: (s) => [`Your ${s.now} plan ended on ${fmtDate(s.ends_at)}`, 'Renew in the next few days, or you move to the Free plan. Nothing you recorded is lost.'],
  free: () => ['You are on the Free plan', 'It stays free for as long as you like. Choose a bigger plan when you need more.'],
  ended: () => ['Your plan has ended', 'The till cannot make new sales. Everything you have recorded is safe and you can still see it.'],
}
const step = 'w-10 h-10 grid place-items-center rounded-[var(--radius)] border border-[var(--line-strong)] disabled:opacity-40'

export default function Billing() {
  const { staff, refreshStaff } = useAuth()
  const boss = isOwner(staff)
  const [params, setParams] = useSearchParams()
  const reference = params.get('reference')
  const [message, setMessage] = useState(null)
  const { error: payError, save } = useSave()
  const { data, error, loading, reload } = useLoad(async () => {
    const [sub, plans, payments] = await Promise.all([
      rpc('my_subscription', { p_tenant_id: staff.tenant_id }), get(supabase.from('plans').select('*').eq('active', true).order('sort_order')),
      get(supabase.from('billing_payments').select('*').eq('tenant_id', staff.tenant_id).eq('status', 'paid').order('paid_at', { ascending: false })),
    ])
    return { sub, plans, payments }
  }, [staff.tenant_id])

  useEffect(() => {
    if (!reference) return
    save(async () => { const r = await billing({ action: 'check', reference }); setMessage(r.paid ? 'Payment received. Thank you. Your plan is on.' : 'That payment did not go through. You have not been charged for it by Sellaris. Try again below.') })
      .then((ok) => { if (ok) setParams({}, { replace: true }); reload(); refreshStaff() })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference])

  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const { sub, plans, payments } = data
  const [title, text] = SAY[sub.state](sub)
  const what = (p) => [plans.find((x) => x.code === p.plan_code)?.name || p.plan_code, p.extra_stores > 0 && `${p.extra_stores} extra store${p.extra_stores > 1 ? 's' : ''}`, p.payroll && 'payroll', p.site && 'premium website', Number(p.setup) > 0 && 'website set-up', p.months ? `${p.months} month${p.months > 1 ? 's' : ''}` : 'change of plan'].filter(Boolean).join(', ')
  return (
    <div>
      <Panel className="p-5 md:p-6 mb-7 max-w-[860px]">
        <h2 className="font-display text-[22px] font-semibold leading-tight">{title}</h2><p className="text-[15px] text-[var(--ink-text-muted)] mt-1.5">{text}</p>
        {sub.now && <p className="text-[14.5px] mt-3">You use {sub.stores} of {stores(sub.branch_limit)}, and {sub.staff} {sub.staff_limit == null ? 'staff logins' : `of ${sub.staff_limit} staff login${sub.staff_limit === 1 ? '' : 's'}`} besides yours.</p>}
        {sub.can_trial && <div className="mt-5 pt-5 border-t border-[var(--line)]"><h3 className="text-[16px] font-semibold">Try all of Sellaris first</h3><p className="text-[14.5px] text-[var(--ink-text-muted)] mt-1">Every paid part opens for {sub.trial_days} days, counted from the moment you press the button. You can do this once. You give no card, and nothing is charged when it ends.</p><TrialStart className="mt-4" onDone={reload} /></div>}
      </Panel>
      <GoodText>{message}</GoodText><ErrorText>{payError || error}</ErrorText>
      {!['open', 'paused'].includes(sub.state) && (inStoreApp() ? <p className="text-[14.5px] mb-6">Plans cannot be changed inside the app.</p> : <Choose sub={sub} plans={plans} boss={boss} />)}
      {payments.length > 0 && <div className="mt-10 max-w-[860px]"><Heading>Payments</Heading><DataTable rows={payments.map((p) => ({ ...p, id: p.reference }))} empty="" columns={[{ label: 'Date', get: (p) => fmtDate(p.paid_at) }, { label: 'For', get: what }, { label: 'Amount', right: true, get: (p) => naira(p.amount) }]} /></div>}
      {boss && <p className="text-[14px] mt-8 text-[var(--ink-text-muted)]">Leaving Sellaris? <a className="underline" href="https://sellarisapp.com/contact/?about=delete" target="_blank" rel="noreferrer">Ask us to close this account and delete its data</a>. We check that it is really you first.</p>}
    </div>
  )
}

function Choose({ sub, plans, boss }) {
  const { staff } = useAuth()
  const paid = plans.filter((p) => Number(p.price) > 0)
  const [months, setMonths] = useState(12)
  const [f, setF] = useState({ plan: ['paid', 'grace'].includes(sub.state) ? sub.plan : null, extra: sub.extra_stores, site: sub.site, payroll: sub.payroll })
  const plan = paid.find((p) => p.code === f.plan)
  const pick = (p) => setF({ plan: p.code, extra: p.code === sub.plan && p.store_price ? Math.max(sub.extra_stores, 0) : p.store_price && p.branch_limit ? Math.max(0, Math.min(50, sub.stores - p.branch_limit)) : 0, site: !!p.site_price && f.site, payroll: !!p.payroll_price && f.payroll })
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-5" role="group" aria-label="How you pay">
        {[[1, 'Pay monthly'], [12, 'Pay yearly, get 2 months free']].map(([m, l]) => <Button key={m} aria-pressed={months === m} variant={months === m ? 'primary' : 'secondary'} onClick={() => setMonths(m)}>{l}</Button>)}
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {plans.map((p, i) => { const free = !Number(p.price); const mine = free ? sub.state === 'free' : ['paid', 'grace'].includes(sub.state) && sub.plan === p.code; const on = f.plan === p.code
          return (
            <Panel key={p.code} className={`p-5 flex flex-col ${on ? 'outline-2 outline-[var(--brand)]' : ''}`}>
              <h3 className="font-display text-[21px] font-semibold flex items-center gap-2.5">{p.name}{mine && <Badge tone="success">Your plan</Badge>}</h3>
              <p className="mt-1"><span className="font-display text-[29px] font-semibold tracking-[-0.03em]">{naira(p.price * (months === 12 ? YEAR : 1))}</span><Muted> {months === 12 && !free ? 'a year' : 'a month'}</Muted></p>
              <Muted className="block min-h-5">{!free && months === 12 ? `About ${naira(Math.round((p.price * YEAR) / 12))} a month` : ''}</Muted>
              <p className="text-[14.5px] font-medium mt-3">{stores(p.branch_limit)}. {people(p.staff_limit)}.</p>
              <div className="flex-1">{i > 0 && <p className="text-[14px] text-[var(--ink-text-muted)] mt-3">Everything in {plans[i - 1].name}, and:</p>}
                <ul className="grid gap-2 mt-3 text-[14.5px]">{adds(p, plans[i - 1]).map((x) => <li key={x} className="flex gap-2"><Check size={17} className="text-[var(--brand)] shrink-0 mt-0.5" aria-hidden="true" /><span>{x}</span></li>)}</ul></div>
              {!free && <Button className="w-full mt-5" variant={on ? 'primary' : 'secondary'} aria-pressed={on} onClick={() => pick(p)}>{on ? 'Chosen' : `Choose ${p.name}`}</Button>}
            </Panel>
          ) })}
      </div>
      {plan && (
        <div className="grid lg:grid-cols-2 gap-6 mt-7 items-start max-w-[1100px]">
          <div><Heading>Extras for {plan.name}</Heading>
            {plan.store_price ? <Panel className="flex items-center justify-between gap-4 px-5 py-4 mb-2.5"><div><div className="text-[15px] font-semibold">More stores</div><Muted>{stores(plan.branch_limit)} included. Each one more is {naira(plan.store_price)} a month.</Muted></div>
              <div className="flex items-center gap-2"><button type="button" className={step} aria-label="One store less" disabled={f.extra <= 0} onClick={() => setF({ ...f, extra: f.extra - 1 })}><Minus size={17} /></button><span className="w-7 text-center tabular-nums font-semibold" aria-live="polite">{f.extra}</span><button type="button" className={step} aria-label="One store more" disabled={f.extra >= 50} onClick={() => setF({ ...f, extra: f.extra + 1 })}><Plus size={17} /></button></div></Panel>
              : <Panel className="px-5 py-4 mb-2.5"><Muted>Need more than one store? Choose Business or Pro.</Muted></Panel>}
            {plan.site_price ? <ToggleRow title="Premium website designs" desc={`Six designs made for your trade. ${plan.site_setup ? `${naira(plan.site_setup)} once to set it up, then ` : ''}${naira(plan.site_price)} a month.`} checked={f.site} onChange={(v) => setF({ ...f, site: v })} /> : <Panel className="px-5 py-4"><Muted>Premium website designs are included.</Muted></Panel>}
            <Muted className="block mt-2 mb-2.5">Want a design made only for you? <a className="underline" href="https://sellarisapp.com/contact/" target="_blank" rel="noreferrer">Contact us</a>.</Muted>
            {plan.payroll_price ? <ToggleRow title="Payroll" desc={`Salaries, tax, pension, payslips and staff loans. ${naira(plan.payroll_price)} a month.`} checked={f.payroll} onChange={(v) => setF({ ...f, payroll: v })} /> : <Panel className="px-5 py-4"><Muted>{plan.features.includes('payroll') ? 'Payroll is included.' : 'Need payroll? It is an extra on Business, and included in Pro.'}</Muted></Panel>}
          </div>
          <Pay key={plan.code} {...{ sub, plan, f, months, boss, tenant: staff.tenant_id }} />
        </div>
      )}
    </>
  )
}

// The price always comes from the server, the same way it is worked out when the payment starts.
function Pay({ sub, plan, f, months, boss, tenant }) {
  const { busy, error, save } = useSave()
  const changed = sub.state === 'paid' && (sub.plan !== f.plan || sub.extra_stores !== f.extra || sub.site !== f.site || sub.payroll !== f.payroll)
  const quote = (m) => rpc('billing_quote', { p_tenant_id: tenant, p_plan: f.plan, p_months: m, p_stores: f.extra, p_site: f.site, p_payroll: f.payroll })
  const { data: q, error: bad, loading } = useLoad(() => quote(months), [f.plan, f.extra, f.site, f.payroll, months])
  const { data: now } = useLoad(() => (changed ? quote(0).catch(() => null) : Promise.resolve(null)), [f.plan, f.extra, f.site, f.payroll, changed])
  const pay = (m) => save(async () => { const r = await billing({ action: 'start', tenant_id: tenant, plan: f.plan, months: m, stores: f.extra, site: f.site, payroll: f.payroll }); window.location.href = r.url })
  return (
    <div><Heading>Pay</Heading>
      <Panel className="p-5">
        <ErrorText>{bad || error}</ErrorText>
        {q && !bad && <>
          <div className="flex items-baseline justify-between gap-4"><span className="text-[15px]">{plan.name}{f.extra > 0 && `, ${f.extra} extra store${f.extra > 1 ? 's' : ''}`}{f.payroll && ', payroll'}{f.site && ', premium website'}, {months === 12 ? '1 year' : '1 month'}</span><span className="font-display text-[26px] font-semibold tracking-[-0.03em] whitespace-nowrap">{naira(q.amount)}</span></div>
          <p className="text-[14.5px] text-[var(--ink-text-muted)] mt-1">{Number(q.setup) > 0 && `${naira(q.setup)} of this sets up your website and is paid once. `}Runs until {fmtDate(q.until)}.{changed && ' What is left of your old plan is counted in.'}{sub.state === 'trial' && ' The days left in your trial are added.'}</p>
          <Button variant="primary" className="w-full mt-4" disabled={busy || !boss || loading} onClick={() => pay(months)}>{busy ? 'Opening Paystack…' : `Pay ${naira(q.amount)}`}</Button>
        </>}
        {now && <div className="mt-5 pt-5 border-t border-[var(--line)]"><p className="text-[14.5px]">Or change now and keep the same end date, {fmtDate(now.until)}. You pay only the difference.</p><Button className="w-full mt-3" disabled={busy || !boss} onClick={() => pay(0)}>Pay {naira(now.amount)}</Button></div>}
        <Muted className="block mt-4">{boss ? 'You pay on Paystack’s page by card, transfer or USSD.' : 'Only the owner or an administrator can pay.'}</Muted>
      </Panel>
    </div>
  )
}
