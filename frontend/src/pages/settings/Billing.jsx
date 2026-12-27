import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { inStoreApp } from '@/lib/app'
import { billing } from '@/lib/billing'
import { fmtDate, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Muted, Panel, useLoad, useSave } from '@/components/ui/Kit'

const SAY = {
  paused: (s) => `Sellaris has paused this business, so the till cannot make new sales. Reason: ${s.paused_reason} Everything you have recorded is safe. Contact Sellaris to reopen it.`,
  open: () => 'You have free access to Sellaris. There is nothing to pay.', trial: (s) => `Your free trial runs until ${fmtDate(s.ends_at)}.`, paid: (s) => `You are paid up until ${fmtDate(s.ends_at)}.`,
  grace: (s) => `Your access ended on ${fmtDate(s.ends_at)}. Renew now so the till does not stop.`, ended: () => 'Your access has ended, so the till cannot make new sales. Everything you have recorded is safe and you can still see it.',
}

export default function Billing() {
  const { staff } = useAuth()
  const boss = ['owner', 'administrator'].includes((staff.roleName || staff.role || '').toLowerCase())
  const [params, setParams] = useSearchParams()
  const reference = params.get('reference')
  const [message, setMessage] = useState(null)
  const [months, setMonths] = useState(1)
  const { busy, error: payError, save } = useSave()
  const { data, error, loading, reload } = useLoad(async () => {
    const [sub, plans, payments] = await Promise.all([
      rpc('my_subscription', { p_tenant_id: staff.tenant_id }), get(supabase.from('plans').select('code, name, price, branch_limit, staff_limit').eq('active', true).order('sort_order')),
      get(supabase.from('billing_payments').select('reference, plan_code, months, amount, paid_at').eq('tenant_id', staff.tenant_id).eq('status', 'paid').order('paid_at', { ascending: false })),
    ])
    return { sub, plans, payments }
  }, [staff.tenant_id])

  useEffect(() => {
    if (!reference) return
    save(async () => { const r = await billing({ action: 'check', reference }); setMessage(r.paid ? 'Payment received. Thank you.' : 'That payment did not go through. You have not been charged for it by Sellaris. Try again below.') })
      .then((ok) => { if (ok) setParams({}, { replace: true }); reload() })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference])

  const pay = (plan) => save(async () => { const r = await billing({ action: 'start', tenant_id: staff.tenant_id, plan, months }); window.location.href = r.url })
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const { sub, plans, payments } = data
  return (
    <div className="max-w-[860px]">
      <Panel className="p-5 mb-6 text-[15px]">{SAY[sub.state]?.(sub)}</Panel>
      <GoodText>{message}</GoodText><ErrorText>{payError || error}</ErrorText>
      {inStoreApp() && sub.state !== 'open' && <p className="text-[14.5px] mb-6">Plans cannot be changed inside the app.</p>}
      {sub.state !== 'open' && !inStoreApp() && (
        <>
          <Field label="Pay for" className="max-w-[200px] mb-4"><Select value={months} onChange={(e) => setMonths(Number(e.target.value))}>{[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} month{m > 1 ? 's' : ''}</option>)}</Select></Field>
          <div className="grid md:grid-cols-3 gap-4 mb-3">
            {plans.map((p) => (
              <Panel key={p.code} className={`p-5 ${sub.plan === p.code ? 'outline-2 outline-[var(--violet)]' : ''}`}>
                <h2 className="font-display text-[19px] font-semibold">{p.name}{sub.plan === p.code && <Muted> (your plan)</Muted>}</h2>
                <div className="text-[22px] font-medium my-1">{naira(p.price)}<Muted> a month</Muted></div>
                <p className="text-[14px] mb-4">{p.branch_limit ? `${p.branch_limit} store${p.branch_limit > 1 ? 's' : ''}` : 'Any number of stores'}, {p.staff_limit ? `${p.staff_limit} staff logins` : 'any number of staff logins'}</p>
                <Button variant="primary" className="w-full" disabled={busy || !boss} onClick={() => pay(p.code)}>Pay {naira(p.price * months)}</Button>
              </Panel>
            ))}
          </div>
          <Muted>{boss ? 'You pay on Paystack’s page by card, transfer or USSD. It does not renew by itself: we show a reminder here before it ends.' : 'Only the owner or an administrator can pay.'}</Muted>
        </>
      )}
      {payments.length > 0 && <div className="mt-8"><Heading>Payments</Heading><DataTable rows={payments.map((p) => ({ ...p, id: p.reference }))} empty="" columns={[{ label: 'Date', get: (p) => fmtDate(p.paid_at) }, { label: 'For', get: (p) => `${plans.find((x) => x.code === p.plan_code)?.name || p.plan_code}, ${p.months} month${p.months > 1 ? 's' : ''}` }, { label: 'Amount', right: true, get: (p) => naira(p.amount) }]} /></div>}
      {boss && <p className="text-[14px] mt-8 text-[var(--ink-text-muted)]">Leaving Sellaris? <a className="underline" href="https://sellarisapp.com/contact/?about=delete" target="_blank" rel="noreferrer">Ask us to close this account and delete its data</a>. We check that it is really you first.</p>}
    </div>
  )
}
