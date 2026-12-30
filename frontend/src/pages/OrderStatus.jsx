import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { shopPay } from '@/lib/billing'
import { naira } from '@/lib/format'
import { whenText } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { ErrorText, GoodText, Muted, useSave } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'

const SAY = {
  waiting: ['Waiting for the business to accept', 'This page updates by itself. Keep it open.'], accepted: ['Accepted', 'Your order is being prepared.'],
  ready: ['Ready', { pickup: 'You can come and get it.', delivery: 'It is on its way.', table: 'It is coming to your table.' }], done: ['Complete', 'Thank you.'], declined: ['Not accepted', ''],
}
export default function OrderStatus() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const [o, setO] = useState(undefined)
  const { busy, error, save } = useSave()
  const closed = ['done', 'declined'].includes(o?.status)
  useEffect(() => {
    let live = true
    const load = () => rpc('online_order_status', { p_id: id }).then((d) => live && setO(d)).catch(() => live && setO((x) => x || null))
    load()
    const t = closed ? null : setInterval(load, 10000)
    return () => { live = false; clearInterval(t) }
  }, [id, closed])
  if (o === undefined) return <PublicFrame><Muted className="block text-center pt-16">Loading…</Muted></PublicFrame>
  if (!o) return <PublicFrame><p className="text-center pt-16 text-[14px]">We could not find that order. Check your internet and the link.</p></PublicFrame>
  const left = Number(o.total) - Number(o.paid)
  const [title, text] = SAY[o.status]
  const pay = () => save(async () => { const r = await shopPay({ action: 'link', kind: 'online', id }); window.location = r.url })
  return (
    <PublicFrame>
      <Muted>{o.business}, order {o.code}{o.table_label ? `, ${o.table_label}` : ''}</Muted>
      <h1 className="font-display text-[28px] font-medium mt-1">{title}</h1>
      <p className="text-[14px] mt-1 mb-6" aria-live="polite">{o.status === 'declined' ? o.reason : o.status === 'accepted' && new Date(o.wanted_at) > new Date() ? `It will be ready ${whenText(o.wanted_at)}.` : typeof text === 'string' ? text : text[o.kind]}</p>
      {o.wanted_at && o.status === 'waiting' && <p className="text-[14.5px] mb-3">You asked for it {whenText(o.wanted_at)}.</p>}{o.allergy && <p className="text-[14.5px] mb-4">Allergies you told them about: <span className="font-semibold">{o.allergy}</span></p>}
      {o.delivery && <p className="mb-5"><Link to={`/track/${o.delivery}`} className="text-[14px] font-semibold text-[var(--brand)]">Follow your delivery</Link></p>}
      {params.get('paid') && <GoodText>Your payment was received.</GoodText>}
      <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-[14px] mb-4">{o.lines.map((l, i) => <li key={i} className="py-2.5 flex justify-between gap-3"><span>{l.qty} × {l.name}{l.modifiers?.length > 0 && <Muted className="block">{l.modifiers.map((m) => m.name).join(', ')}</Muted>}</span>{naira(l.qty * l.price)}</li>)}</ul>
      <div className="text-[14.5px] grid gap-1 mb-6">{Number(o.discount) > 0 && <div className="flex justify-between"><span>Offer</span>-{naira(o.discount)}</div>}{Number(o.vat) > 0 && <div className="flex justify-between"><span>VAT</span>{naira(o.vat)}</div>}<div className="flex justify-between font-medium text-[16px]"><span>Total</span>{naira(o.total)}</div>{Number(o.paid) > 0 && <div className="flex justify-between"><span>Paid</span>{naira(o.paid)}</div>}</div>
      <ErrorText>{error}</ErrorText>
      {o.status === 'declined' && Number(o.paid) > 0 && <p className="text-[14.5px] mb-4">You paid {naira(o.paid)}. {o.business} owes this back to you{o.phone ? `. Call them on ${o.phone}` : ''}.</p>}
      {left > 0 && !closed && <>
        {o.can_pay && o.status !== 'waiting' && <Button variant="primary" size="lg" className="w-full mb-3" disabled={busy} onClick={pay}>{busy ? 'Opening…' : `Pay ${naira(left)} online`}</Button>}
        {o.bank && <p className="text-[14.5px] p-3 rounded-[var(--radius)] bg-[var(--surface-3)]">To pay by transfer, send {naira(left)} to <span className="font-medium">{o.bank.number}</span>, {o.bank.bank}, {o.bank.name}. Write {o.code} as the reason.</p>}
        {o.status === 'waiting' ? <Muted>You can pay once the order is accepted.</Muted> : !o.can_pay && !o.bank && <Muted>You pay {o.business} directly.</Muted>}
      </>}
      <div className="flex flex-wrap gap-5 mt-7 text-[14.5px]">{o.phone && <a href={`tel:${o.phone}`} className="text-[var(--brand)]">Call {o.business}</a>}<Link to={`/menu/${o.slug}${o.table_label ? `?table=${encodeURIComponent(o.table_label)}` : ''}`} className="text-[var(--brand)]">Order something else</Link></div>
    </PublicFrame>
  )
}

// Where the payment page sends people back to.
export function Paid() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const reference = params.get('reference')
  const [state, setState] = useState('checking')
  useEffect(() => {
    let live = true; let tries = 0; let t
    const check = async () => {
      const r = await shopPay({ action: 'check', reference }).catch(() => ({}))
      if (!live) return
      if (r.paid && r.order) navigate(`/order/${r.order}?paid=1`, { replace: true })
      else if (r.paid && r.visit) navigate(`/visit/${r.visit}`, { replace: true })
      else if (r.paid) setState('paid')
      else if (++tries < 6) t = setTimeout(check, 3000)
      else setState('unknown')
    }
    check()
    return () => { live = false; clearTimeout(t) }
  }, [reference, navigate])
  return (
    <PublicFrame><div className="text-center pt-16"><h1 className="font-display text-[26px] font-medium mb-2">{state === 'paid' ? 'Payment received' : state === 'checking' ? 'Checking your payment…' : 'We have not seen the payment yet'}</h1>
      <p className="text-[14px]">{state === 'paid' ? 'Thank you. The business has been told.' : state === 'unknown' ? 'If money left your account, show the business your bank alert. It can take a few minutes to arrive.' : 'This takes a few seconds.'}</p></div></PublicFrame>
  )
}
