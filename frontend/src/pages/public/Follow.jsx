import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/format'
import { ErrorText, Muted } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'
import { linkButton } from '@/components/ShareLink'

// Reads something again and again while the page is open.
export function useFollow(fn, deps, every = 15000) {
  const [state, setState] = useState({ data: undefined, error: null })
  useEffect(() => {
    let live = true
    const load = () => fn().then((data) => live && setState({ data, error: null })).catch((e) => live && setState((s) => ({ data: s.data, error: e.message })))
    load(); const t = setInterval(load, every)
    return () => { live = false; clearInterval(t) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}
function Steps({ steps, at }) {
  return <ol className="grid gap-0 my-7">{steps.map((s, i) => (
    <li key={s} aria-current={i === at ? 'step' : undefined} className="flex gap-3.5 text-[14.5px]"><span className="flex flex-col items-center"><span className={`w-4 h-4 mt-0.5 rounded-full border-2 ${i <= at ? 'bg-[var(--violet)] border-[var(--violet)]' : 'border-[var(--line-strong)]'}`} />{i < steps.length - 1 && <span className={`w-0.5 h-7 ${i < at ? 'bg-[var(--violet)]' : 'bg-[var(--line-strong)]'}`} />}</span>
      <span className={i === at ? 'font-semibold' : i > at ? 'text-[var(--ink-text-muted)]' : ''}>{s}</span></li>))}</ol>
}
function Frame({ state, children }) {
  if (state.data === undefined && !state.error) return <PublicFrame><Muted className="block text-center pt-16">Loading…</Muted></PublicFrame>
  if (!state.data) return <PublicFrame><p className="text-center pt-16 text-[14px]">We could not find this. Check your internet and the link.</p></PublicFrame>
  return <PublicFrame>{children(state.data)}</PublicFrame>
}

export function TrackDelivery() {
  const { id } = useParams()
  const state = useFollow(() => rpc('delivery_track', { p_id: id }), [id])
  return <Frame state={state}>{(d) => (<>
    <Muted>{d.business}, delivery {d.number}</Muted>
    <h1 className="font-display text-[28px] font-semibold mt-1" aria-live="polite">{{ waiting: 'Getting your delivery ready', given: 'Getting your delivery ready', picked: 'Your delivery is on its way', delivered: 'Delivered', failed: 'We could not deliver it', cancelled: 'This delivery was cancelled' }[d.status]}</h1>
    {!['failed', 'cancelled'].includes(d.status) && <Steps steps={['Being prepared', 'On the way', 'Delivered']} at={d.status === 'delivered' ? 2 : d.status === 'picked' ? 1 : 0} />}
    {d.status === 'delivered' && <p className="text-[14px]">Received by {d.received_by}, {fmtTime(d.finished_at)}.</p>}
    {d.status === 'failed' && <p className="text-[14px] mt-2 mb-5">{d.business} will contact you to try again.</p>}
    {d.rider && <p className="text-[14px] mb-3">{d.rider} is bringing it.</p>}
    <div className="flex flex-wrap gap-2">{d.here && <a className={linkButton} target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${d.here.lat},${d.here.lng}`}>See the rider on the map</a>}{d.rider_phone && <a className={linkButton} href={`tel:${d.rider_phone}`}>Call the rider</a>}{d.phone && <a className={linkButton} href={`tel:${d.phone}`}>Call {d.business}</a>}</div>
  </>)}</Frame>
}

export function TrackJob() {
  const { token } = useParams()
  const state = useFollow(() => rpc('job_track', { p_token: token }), [token], 60000)
  return <Frame state={state}>{(j) => (<>
    <Muted>{j.business}, job {j.number}</Muted>
    <h1 className="font-display text-[28px] font-semibold mt-1">{j.title}</h1>
    {j.status === 'cancelled' ? <p className="text-[14px] my-5">This job was cancelled.</p> : <Steps steps={['Received', 'Being done', 'Ready to collect', 'Collected']} at={['new', 'doing', 'ready', 'delivered'].indexOf(j.status)} />}
    {j.due_on && ['new', 'doing'].includes(j.status) && <p className="text-[14px] mb-4">Expected on {fmtDate(j.due_on)}.</p>}
    {j.phone && <a className={linkButton} href={`tel:${j.phone}`}>Call {j.business}</a>}
  </>)}</Frame>
}
