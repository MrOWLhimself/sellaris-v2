import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { callServer } from '@/lib/billing'
import { fmtTime, whatsappLink } from '@/lib/format'
import { appLink } from '@/lib/tools'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { linkButton } from '@/components/ShareLink'

const HOW = { whatsapp: 'WhatsApp', email: 'Email', phone: 'Sent by hand' }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const fill = (body, name) => body.replaceAll('{name}', name.trim().split(' ')[0] || 'there')

export default function Messages() {
  const { staff } = useAuth()
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState(null)
  const [byHand, setByHand] = useState(null)
  const { data, error, loading, reload } = useLoad(() => rpc('campaign_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => { setWriting(true); setNote(null) }}>Write a message</Button>}>Tell customers about an offer or an event. Every message carries a link to stop them, and people who stop are left out from then on.</PageIntro>
      <ErrorText>{error}</ErrorText><GoodText>{note}</GoodText>
      {loading ? <Loading /> : <DataTable rows={data} empty="Nothing sent yet." columns={[
        { label: 'Message', get: (c) => <><span className="font-medium">{c.name}</span><Muted className="block max-w-[420px]">{c.body}</Muted></> }, { label: 'Sent', get: (c) => <>{fmtTime(c.created_at)}<Muted className="block">{HOW[c.channel]}</Muted></> }, { label: 'People', right: true, get: (c) => c.people },
        { label: 'Progress', get: (c) => (c.channel === 'phone' ? '—' : [c.sent && `${c.sent} sent`, c.waiting && `${c.waiting} waiting`, c.failed && `${c.failed} not sent`].filter(Boolean).join(', ') || '—') }]} />}
      {writing && <Write onClose={() => setWriting(false)} onSent={(c) => { setWriting(false); reload(); if (c.list) setByHand(c); else setNote(`On its way to ${c.people} ${c.people === 1 ? 'person' : 'people'}.`) }} />}
      {byHand && <ByHand {...byHand} business={staff.businessName} onClose={() => setByHand(null)} />}
    </div>
  )
}
function Write({ onClose, onSent }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const { data: ready } = useLoad(() => callServer('notify', { action: 'status' }).catch(() => ({})), [])
  const [f, setF] = useState({ name: '', body: '', channel: 'phone', kind: 'all', days: 30, spent: 50000, points: 100, month: String(new Date().getMonth() + 1) })
  const [people, setPeople] = useState(null)
  const audience = { kind: f.kind, days: Number(f.days) || 1, spent: Number(f.spent) || 0, points: Number(f.points) || 0, month: f.month }
  const want = JSON.stringify(audience)
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  useEffect(() => {
    let live = true; setPeople(null)
    const t = setTimeout(() => rpc('campaign_people', { p_tenant_id: staff.tenant_id, p_audience: JSON.parse(want), p_channel: f.channel }).then((d) => live && setPeople(d)).catch(() => {}), 300)
    return () => { live = false; clearTimeout(t) }
  }, [want, f.channel, staff.tenant_id])
  async function submit(e) {
    e.preventDefault()
    if (f.channel !== 'phone' && !window.confirm(`Send this to ${people.people} ${people.people === 1 ? 'person' : 'people'} now?`)) return
    if (await save(() => rpc('send_campaign', { p_tenant_id: staff.tenant_id, p: { name: f.name, body: f.body, channel: f.channel, audience, app: `${window.location.origin}${window.location.pathname}` } }))) onSent({ people: people.people, body: f.body, list: f.channel === 'phone' ? people.list : null })
  }
  return (
    <Modal title="Write a message" onClose={onClose} wide><form onSubmit={submit} className="grid gap-4">
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Who gets it"><Select value={f.kind} onChange={on('kind')}><option value="all">Every customer</option><option value="away">People who have not come for a while</option><option value="top">People who spend the most</option><option value="points">People with points to spend</option><option value="birthday">People with a birthday in a month</option></Select></Field>
        {f.kind === 'away' && <Field label="Not here for, days"><Input type="number" min="1" value={f.days} onChange={on('days')} /></Field>}
        {f.kind === 'top' && <Field label="Spent in 90 days, at least"><Input type="number" min="1" value={f.spent} onChange={on('spent')} /></Field>}
        {f.kind === 'points' && <Field label="Points, at least"><Input type="number" min="1" value={f.points} onChange={on('points')} /></Field>}
        {f.kind === 'birthday' && <Field label="Month"><Select value={f.month} onChange={on('month')}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>}</div>
      <Field label="How" hint={ready && !ready.whatsapp ? 'Automatic WhatsApp opens up once it is connected in Sellaris.' : undefined}><Select value={f.channel} onChange={on('channel')}><option value="phone">From my own WhatsApp, one by one</option>{ready?.whatsapp && <option value="whatsapp">WhatsApp, sent for me</option>}{ready?.email && <option value="email">Email, sent for me</option>}</Select></Field>
      <Field label="Title" hint={f.channel === 'email' ? 'Shown as the subject of the email.' : 'Only you see this.'}><Input value={f.name} minLength={2} maxLength={80} onChange={on('name')} placeholder="e.g. Friday live band" required /></Field>
      <Field label="Message" hint={`{name} becomes their first name. ${700 - f.body.length} letters left.`}><Textarea rows={5} value={f.body} minLength={10} maxLength={700} onChange={on('body')} placeholder="Hello {name}, we have a live band this Friday from 8pm. Show code FRIDAY10 for 10% off." required /></Field>
      {f.body.trim() && <div className="rounded-[var(--radius)] bg-[var(--surface-3)] p-4 text-[14px] whitespace-pre-wrap"><Muted className="block mb-1">How it will look</Muted>{fill(f.body, people?.list?.find((x) => x.name)?.name || 'Ada')}</div>}
      <p className="text-[14px]" aria-live="polite">{people ? (people.people ? <><span className="font-semibold">{people.people}</span> {people.people === 1 ? 'person' : 'people'} will get it.</> : 'Nobody matches yet. They need a phone number or email.') : 'Counting…'}</p>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} busyLabel="Sending…" label={f.channel === 'phone' ? 'Get the list' : 'Send now'} disabled={!people?.people} onCancel={onClose} /></div></form></Modal>
  )
}
function ByHand({ list, body, business, onClose }) {
  const [sent, setSent] = useState([])
  return (
    <Modal title={`${sent.length} of ${list.length} sent`} onClose={onClose}>
      <p className="text-[13.5px] mb-4">Tap a name. WhatsApp opens with the message ready, and you press send.</p>
      <ul className="divide-y divide-[var(--line)]">{list.map((c) => { const done = sent.includes(c.id); return (
        <li key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-[14px]"><span className="min-w-0 truncate">{c.name || `+${c.phone}`}{done && <Muted className="ml-2">Opened</Muted>}</span>
          <a className={`${linkButton} shrink-0 ${done ? 'opacity-60' : ''}`} target="_blank" rel="noreferrer" onClick={() => setSent((s) => [...new Set([...s, c.id])])} href={whatsappLink(c.phone, `${fill(body, c.name || '')}\n${business}. No more offers: ${appLink(`/stop/${c.token}`)}`)}>{done ? 'Open again' : 'Send'}</a></li>) })}</ul>
    </Modal>
  )
}
