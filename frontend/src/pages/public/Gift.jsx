import { useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtDate, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { ErrorText, Muted, useLoad, useSave } from '@/components/ui/Kit'
import { QrCode } from '@/components/QrCode'
import { linkButton } from '@/components/ShareLink'
import { PublicFrame } from '@/pages/PublicMenu'
import { Gone } from '@/pages/public/Book'

export function GiftPage() {
  const { token } = useParams()
  const { data: g, error, loading } = useLoad(() => rpc('gift_card_view', { p_token: token }), [token])
  if (loading) return <Gone>Loading…</Gone>
  if (!g) return <Gone>{error || 'We could not find this gift card. Check the link.'}</Gone>
  const used = Number(g.left) <= 0
  return (
    <PublicFrame>
      <h1 className="font-display text-[30px] font-semibold leading-tight mb-2">{g.for_name ? `${g.for_name}, this is for you` : 'This is for you'}</h1>
      {g.message && <p className="text-[16px] mb-5">{g.message}</p>}
      <div className={`rounded-[var(--radius-lg)] p-6 text-white bg-[var(--violet)] mt-5 ${used || g.over ? 'opacity-60' : ''}`}>
        <div className="flex items-center gap-3">{g.logo && <img src={g.logo} alt="" className="w-10 h-10 rounded-full object-cover bg-white" />}<span className="text-[15px] font-semibold">{g.business}</span></div>
        <div className="font-display text-[44px] font-semibold leading-none mt-8">{naira(g.left)}</div>
        <div className="text-[13.5px] opacity-85 mt-1.5">{used ? 'All used' : Number(g.left) < Number(g.amount) ? `left of ${naira(g.amount)}` : 'Gift card'}</div>
        <div className="tabular-nums text-[20px] font-semibold tracking-wide mt-8">{g.code.replace(/(.{4})(?=.)/g, '$1 ')}</div></div>
      {g.over ? <p className="mt-5 text-[14px]">This card can no longer be used.</p> : !used && <div className="mt-6 flex flex-wrap gap-5 items-center"><QrCode text={g.code} size={130} label="Gift card code" /><div className="flex-1 min-w-[180px] text-[14px]"><p>Show this page when you pay at {g.business}. You can use it bit by bit.</p>{g.expires_on && <p className="mt-2">Use it by <span className="font-semibold">{fmtDate(g.expires_on)}</span>.</p>}{g.address && <Muted className="block mt-2">{g.address}</Muted>}{g.phone && <a className={`${linkButton} mt-3`} href={`tel:${g.phone}`}>Call {g.business}</a>}</div></div>}
    </PublicFrame>
  )
}
export function StopPage() {
  const { token } = useParams()
  const { data, error, loading, reload } = useLoad(() => rpc('stop_promos', { p_token: token }), [token])
  const { busy, error: bad, save } = useSave()
  if (loading && !data) return <Gone>Loading…</Gone>
  if (!data) return <Gone>{error || 'That link does not work any more.'}</Gone>
  const flip = async () => { if (await save(() => rpc('stop_promos', { p_token: token, p_stop: !data.stopped }))) reload() }
  return (
    <PublicFrame>
      <h1 className="font-display text-[28px] font-semibold leading-tight mb-3" aria-live="polite">{data.stopped ? 'You will get no more offers' : `Stop offers from ${data.business}?`}</h1>
      <p className="text-[15px] mb-6">{data.stopped ? `${data.business} can still send you receipts and news about your own orders.` : 'You will still get receipts and news about your own orders.'}</p>
      <ErrorText>{bad}</ErrorText><Button variant={data.stopped ? 'secondary' : 'primary'} size="lg" disabled={busy} onClick={flip}>{data.stopped ? 'Start them again' : 'Stop offers'}</Button>
    </PublicFrame>
  )
}
