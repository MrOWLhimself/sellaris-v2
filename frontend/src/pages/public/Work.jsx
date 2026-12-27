import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { ErrorText, Field, Modal, Muted, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { PublicFrame } from '@/pages/PublicMenu'
import { Gone } from '@/pages/public/Book'
import { KIND } from '@/pages/staff/Hiring'

export default function Work() {
  const { slug } = useParams()
  const [job, setJob] = useState(null)
  const [sent, setSent] = useState([])
  const { data, error, loading } = useLoad(() => rpc('work_with_us', { p_slug: slug }), [slug])
  if (loading) return <Gone>Loading…</Gone>
  if (!data) return <Gone>{error || 'There are no jobs here. Check the link.'}</Gone>
  return (
    <PublicFrame>
      <header className="mb-8">{data.logo && <img src={data.logo} alt="" className="w-14 h-14 rounded-full object-cover mb-4" />}<h1 className="font-display text-[34px] font-semibold leading-tight">Work at {data.name}</h1></header>
      {!data.jobs.length && <p className="text-[15px]">There are no open jobs right now. Please check again later.</p>}
      <div className="grid gap-4">{data.jobs.map((j) => (
        <article key={j.id} className="panel p-5"><h2 className="font-display text-[19px] font-semibold">{j.title}</h2><Muted className="block mt-0.5 text-[14.5px]!">{[KIND[j.kind], j.place, j.pay].filter(Boolean).join(', ')}</Muted>
          <p className="text-[14.5px] whitespace-pre-wrap my-4">{j.about}</p>
          {sent.includes(j.id) ? <p role="status" className="text-[14px] font-semibold text-[var(--success)]">Sent. {data.name} will call you if they want to meet.</p> : <div className="flex items-center gap-4"><Button variant="primary" onClick={() => setJob(j)}>Apply</Button>{j.closes_on && <Muted>Closes {fmtDate(j.closes_on)}</Muted>}</div>}</article>))}</div>
      {job && <Apply job={job} business={data.name} onClose={() => setJob(null)} onDone={() => { setSent([...sent, job.id]); setJob(null) }} />}
    </PublicFrame>
  )
}
function Apply({ job, business, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: '', phone: '', email: '', about: '', link: '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title={job.title} onClose={onClose}><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('apply_for_job', { p_id: job.id, p: f }))) onDone() }}>
      <Field label="Your name"><Input value={f.name} minLength={2} maxLength={80} autoComplete="name" onChange={on('name')} required /></Field>
      <div className="grid sm:grid-cols-2 gap-4"><Field label="Phone number"><Input type="tel" value={f.phone} autoComplete="tel" onChange={on('phone')} placeholder="0803 000 0000" required /></Field><Field label="Email"><Input type="email" value={f.email} autoComplete="email" onChange={on('email')} placeholder="Optional" /></Field></div>
      <Field label="Tell them about yourself"><Textarea rows={5} value={f.about} maxLength={2000} onChange={on('about')} placeholder="Where you have worked and what you are good at" required /></Field>
      <Field label="Link to your CV"><Input type="url" value={f.link} maxLength={300} onChange={on('link')} placeholder="Optional, e.g. from Google Drive" /></Field>
      <Muted>Your details go to {business} only, for this job. They are deleted after a year if you are not hired.</Muted>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Send application" busyLabel="Sending…" onCancel={onClose} /></div></form></Modal>
  )
}
