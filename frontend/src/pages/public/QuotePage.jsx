import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { shopPay } from '@/lib/billing'
import { CURRENCIES, fmtDate, money, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, Muted, useLoad, useSave } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'
import { PrintSheet } from '@/components/Payslip'

// The customer's copy of a quotation. Once it is an invoice, the same link shows the invoice.
export default function QuotePage() {
  const { token } = useParams()
  const { data: q, error, loading, reload } = useLoad(() => rpc('quote_view', { p_token: token }), [token])
  const { busy, error: saveError, setError, save } = useSave()
  const [name, setName] = useState('')
  const [reason, setReason] = useState('')
  const [saying, setSaying] = useState(null) // yes | no
  if (loading) return <PublicFrame><Muted className="block text-center pt-16">Loading…</Muted></PublicFrame>
  if (!q) return <PublicFrame><p className="text-center pt-16 text-[14px]">{error || 'We could not find this. Check the link with the business.'}</p></PublicFrame>
  const inv = q.invoice; const left = inv ? Number(inv.total) - Number(inv.paid) : 0; const first = inv ? Math.min(left, Number(q.deposit) - Number(inv.paid)) : 0
  const answer = async (yes) => { if (await save(() => rpc('quote_answer', { p_token: token, p_accept: yes, p_name: name, p_reason: reason || null }))) { setSaying(null); reload() } }
  const pay = (amount) => save(async () => { const r = await shopPay({ action: 'link', kind: 'invoice', id: token, amount }); window.location = r.url })
  const sheet = <Sheet q={q} />
  return (
    <PublicFrame>
      <div className="panel p-5 sm:p-7">{sheet}</div>
      <PrintSheet>{sheet}</PrintSheet>
      <div className="mt-5"><ErrorText>{saveError}</ErrorText>
        {!inv && q.status === 'sent' && !q.expired && !saying && <div className="grid grid-cols-2 gap-3"><Button variant="primary" size="lg" onClick={() => { setError(null); setSaying('yes') }}>Accept</Button><Button size="lg" onClick={() => { setError(null); setSaying('no') }}>Decline</Button></div>}
        {saying && <form className="panel p-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); answer(saying === 'yes') }}>
          <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} autoComplete="name" required /></Field>
          {saying === 'no' && <Field label="Why?"><Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Optional, it helps them make a better offer" /></Field>}
          <div className="flex gap-2 justify-end"><Button type="button" variant="ghost" onClick={() => setSaying(null)}>Back</Button><Button type="submit" variant="primary" disabled={busy}>{saying === 'yes' ? `Accept ${money(q.totals.total, q.currency)}` : 'Send answer'}</Button></div></form>}
        {q.status === 'accepted' && <p role="status" className="text-[14px] text-[var(--success)]">Accepted. {q.business.name} has been told{Number(q.deposit) > 0 && ` and will send an invoice so you can pay the ${money(q.deposit, q.currency)} deposit`}.</p>}
        {q.status === 'declined' && <p role="status" className="text-[14px]">You declined this quotation.</p>}
        {q.expired && <p className="text-[14px] text-[var(--danger)]">This quotation has expired. Ask {q.business.name} for a new one.</p>}
        {inv && left > 0 && inv.status === 'on_account' && <>{q.can_pay && first >= 100 && first < left && <Button variant="primary" size="lg" className="w-full mb-3" disabled={busy} onClick={() => pay(first)}>{busy ? 'Opening…' : `Pay the ${naira(first)} deposit online`}</Button>}
          {q.can_pay && <Button variant={first >= 100 && first < left ? 'secondary' : 'primary'} size="lg" className="w-full mb-3" disabled={busy} onClick={() => pay()}>{busy ? 'Opening…' : `Pay ${naira(left)} online`}</Button>}
          {q.bank && <p className="text-[14.5px] p-4 rounded-[var(--radius)] bg-[var(--surface-3)]">To pay by transfer, send {first >= 100 && first < left ? `${naira(first)} as the deposit, or ${naira(left)} in full,` : naira(left)} to <span className="font-medium">{q.bank.number}</span>, {q.bank.bank}, {q.bank.name}. Write {inv.number} as the reason.</p>}</>}
        <button type="button" className="text-[14.5px] text-[var(--brand)] mt-5" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
    </PublicFrame>
  )
}

function Sheet({ q }) {
  // Money is always paid in naira. A document made in another currency shows that currency first.
  const inv = q.invoice; const cur = q.currency && q.as_sent ? q.currency : null; const t = (!cur && inv) || q.totals; const lines = (!cur && inv?.lines) || q.lines
  const row = (l, v, strong, c = cur) => <div className={`flex justify-between py-1 ${strong ? 'font-semibold text-[18px] pt-2' : ''}`}><span>{l}</span><span className="tabular-nums">{money(v, c)}</span></div>
  return (
    <div className="text-[14px]">
      <div className="flex justify-between gap-5 mb-6"><div><div className="font-display text-[22px] font-semibold leading-tight">{q.business.name}</div><div className="text-[14px] text-[var(--ink-text-muted)]">{q.business.address}{q.business.phone && <div>{q.business.phone}</div>}</div></div>
        <div className="text-right shrink-0"><div className="font-semibold text-[16px]">{inv ? 'Invoice' : 'Quotation'} {inv ? inv.number : q.number}</div><div className="text-[14px] text-[var(--ink-text-muted)]">{fmtDate(inv ? inv.date : q.created_at)}</div></div></div>
      <div className="flex justify-between gap-5 mb-5"><div><div className="text-[14px] text-[var(--ink-text-muted)]">For</div><div className="font-medium">{q.customer}</div>{q.title}</div>
        {(inv ? inv.due : q.valid_until) && <div className="text-right"><div className="text-[14px] text-[var(--ink-text-muted)]">{inv ? 'Pay by' : 'Good until'}</div><div className="font-medium">{fmtDate(inv ? inv.due : q.valid_until)}</div></div>}</div>
      <table className="w-full mb-3"><thead><tr className="text-left text-[14px] text-[var(--ink-text-muted)] border-b border-[var(--line-strong)]"><th className="font-medium py-2">Description</th><th className="font-medium py-2 text-right">Quantity</th><th className="font-medium py-2 text-right">Amount</th></tr></thead>
        <tbody>{lines.map((l, i) => <tr key={i} className="border-b border-[var(--line)] align-top"><td className="py-2.5 pr-3">{l.name}{Number(l.qty) !== 1 && <span className="block text-[13.5px] text-[var(--ink-text-muted)]">{money(l.price, cur)} each</span>}</td><td className="py-2.5 text-right">{Number(l.qty)}</td><td className="py-2.5 text-right tabular-nums">{money(l.qty * l.price, cur)}</td></tr>)}</tbody></table>
      {row('Subtotal', t.subtotal)}{Number(t.discount) > 0 && row('Discount', -t.discount)}{Number(t.vat) > 0 && row(`VAT (${(Number(q.vat_rate) * 100).toFixed(1)}%)`, t.vat)}{row(cur ? `Total in ${CURRENCIES[cur]}` : 'Total', t.total, true)}
      {cur && <>{inv && row('To pay in naira', inv.total, true, null)}<p className="text-[14px] text-[var(--ink-text-muted)] py-1">{inv ? '' : 'You pay in naira. '}One {cur} is {naira(q.fx_rate)}.</p></>}
      {Number(q.deposit) > 0 && Number(q.deposit) < Number(inv ? inv.total : t.total) && row('Deposit before we start', q.deposit, false, inv ? null : cur)}
      {inv && Number(inv.paid) > 0 && <>{row('Paid', inv.paid, false, null)}{row('Left to pay', inv.total - inv.paid, true, null)}</>}
      {q.note && <p className="mt-5 pt-4 border-t border-[var(--line)] whitespace-pre-wrap">{q.note}</p>}
    </div>
  )
}
