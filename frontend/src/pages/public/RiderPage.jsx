import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Modal, Muted, SaveBar, ToggleRow, useSave } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'
import { linkButton } from '@/components/ShareLink'

// A rider's own page. The link is the key, so no login is needed.
export default function RiderPage() {
  const { token } = useParams()
  const [d, setD] = useState(undefined)
  const [failed, setFailed] = useState(null)
  const [act, setAct] = useState(null) // { job, how: delivered | failed }
  const [share, setShare] = useState(false)
  const [said, setSaid] = useState(null)
  const { busy, error, setError, save } = useSave()
  const load = useCallback(() => rpc('rider_page', { p_token: token }).then((x) => { setD(x); setFailed(null) }).catch((e) => { setFailed(e.message); setD((x) => x || null) }), [token])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])
  const moving = d?.jobs.some((j) => j.status === 'picked')
  // The place is sent only while a delivery is on the way and the rider allows it.
  useEffect(() => {
    if (!share || !moving || !navigator.geolocation) return
    let last = 0
    const w = navigator.geolocation.watchPosition((p) => { if (Date.now() - last > 20000) { last = Date.now(); rpc('rider_here', { p_token: token, p_lat: p.coords.latitude, p_lng: p.coords.longitude }).catch(() => {}) } }, () => { setShare(false); setError('Your phone did not allow it. Turn on location for this page.') }, { enableHighAccuracy: true })
    return () => navigator.geolocation.clearWatch(w)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [share, moving, token])
  if (d === undefined) return <PublicFrame><Muted className="block text-center pt-16">Loading…</Muted></PublicFrame>
  if (!d) return <PublicFrame><p className="text-center pt-16 text-[14px]">{failed ? 'Could not load your deliveries. Check your internet.' : 'This link no longer works. Ask the business for a new one.'}</p></PublicFrame>
  const update = (j, status, name, cash) => save(async () => { await rpc('rider_update', { p_token: token, p_delivery: j.id, p_status: status, p_name: name || null, p_cash: cash || 0 }); await load() })
  return (
    <PublicFrame>
      <Muted>{d.business}</Muted>
      <h1 className="font-display text-[28px] font-semibold mb-1">{d.jobs.length ? `${d.jobs.length} to deliver` : 'Nothing to deliver now'}</h1>
      <p className="text-[14px] mb-5">Hello {d.name}. {d.done > 0 ? `${d.done} delivered today.` : ''} {Number(d.cash) > 0 && <span className="font-semibold">You are holding {naira(d.cash)} for the business.</span>}</p>
      <ErrorText>{error || (failed && 'No internet. Showing what was loaded before.')}</ErrorText><GoodText>{said}</GoodText>
      {moving && 'geolocation' in navigator && <ToggleRow title="Let the customer see where I am" desc="Only while a delivery is on the way. Keep this page open." checked={share} onChange={(v) => { setError(null); setShare(v) }} />}
      <div className="grid gap-4 mt-4">{d.jobs.map((j) => (
        <article key={j.id} className="panel p-5">
          <div className="flex justify-between gap-3"><h2 className="font-display text-[17px] font-semibold">{j.name}</h2><Muted>{j.number}</Muted></div>
          <p className="text-[15px] my-1.5">{j.address}</p>{j.what && <p className="text-[14.5px] text-[var(--ink-text-muted)]">{j.what}</p>}{j.note && <p className="text-[14.5px] mt-1">“{j.note}”</p>}
          <p className={`text-[15px] mt-3 ${Number(j.collect) > 0 ? 'font-semibold' : 'text-[var(--success)]'}`}>{Number(j.collect) > 0 ? `Collect ${naira(j.collect)}` : 'Already paid. Collect nothing.'}</p>
          <div className="flex flex-wrap gap-2 my-4"><a className={linkButton} href={`tel:${j.phone}`}>Call</a><a className={linkButton} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.address)}`}>Directions</a></div>
          {j.status === 'given' ? <Button variant="primary" size="lg" className="w-full" disabled={busy} onClick={async () => { setSaid(null); await update(j, 'picked') }}>I have picked it up{j.from ? ` from ${j.from}` : ''}</Button> : <Button variant="primary" size="lg" className="w-full" onClick={() => { setError(null); setAct({ job: j, how: 'delivered' }) }}>Delivered</Button>}
          <button type="button" className="text-[14.5px] text-[var(--danger)] mt-4" onClick={() => { setError(null); setAct({ job: j, how: 'failed' }) }}>I could not deliver it</button>
        </article>))}</div>
      {act && <Finish {...act} busy={busy} error={error} onClose={() => setAct(null)} onSave={async (name, cash) => { if (await update(act.job, act.how, name, cash)) { setSaid(act.how === 'delivered' ? `Delivered to ${act.job.name}.` : 'The business has been told.'); setAct(null) } }} />}
    </PublicFrame>
  )
}
function Finish({ job, how, busy, error, onClose, onSave }) {
  const [text, setText] = useState('')
  const [cash, setCash] = useState(Number(job.collect) > 0 ? String(job.collect) : '')
  const ok = how === 'delivered'
  return (
    <Modal title={ok ? `Delivered to ${job.name}?` : 'What went wrong?'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onSave(text, Number(cash) || 0) }}>
        <Field label={ok ? 'Who received it?' : 'Tell the business'}><Input value={text} onChange={(e) => setText(e.target.value)} minLength={ok ? 2 : 3} maxLength={ok ? 80 : 300} required placeholder={ok ? 'Name' : 'e.g. Nobody was at home'} /></Field>
        {ok && Number(job.collect) > 0 && <Field label="Cash you collected" hint="Enter 0 if they paid another way."><Input type="number" min="0" step="any" max={job.collect} value={cash} onChange={(e) => setCash(e.target.value)} required /></Field>}
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label={ok ? 'Yes, delivered' : 'Send'} onCancel={onClose} />
      </form>
    </Modal>
  )
}
