import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc, updateRow } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate, fmtTime, today, whatsappLink } from '@/lib/format'
import { toLocalInput } from '@/lib/hours'
import { appLink } from '@/lib/tools'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, Muted, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'
import { linkButton, ShareLink } from '@/components/ShareLink'

const STAGE = { new: ['New', 'info'], interview: ['Interview', 'warning'], offer: ['Job offered', 'warning'], hired: ['Hired', 'success'], no: ['Not this time', 'neutral'] }
export const KIND = { full_time: 'Full time', part_time: 'Part time', contract: 'Contract' }

export default function Hiring() {
  const { staff } = useAuth()
  const [job, setJob] = useState(null)
  const [person, setPerson] = useState(null)
  const [only, setOnly] = useState('')
  const [said, setSaid] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [jobs, people, t] = await Promise.all([get(supabase.from('vacancies').select('*').eq('tenant_id', staff.tenant_id).order('created_at', { ascending: false })), get(supabase.from('applicants').select('*').eq('tenant_id', staff.tenant_id).order('created_at', { ascending: false }).limit(1000)), get(supabase.from('tenants').select('slug').eq('id', staff.tenant_id).single())])
    return { jobs, people, slug: t.slug }
  }, [staff.tenant_id])
  if (loading && !data) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const { jobs, people } = data
  const open = (j) => j.open && (!j.closes_on || j.closes_on >= today())
  const shown = people.filter((p) => !only || p.vacancy_id === only)
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setJob({})}>Add a job</Button>}>Post a job, share the link, and follow each person from first message to first day. People you did not hire are deleted after a year.</PageIntro>
      <GoodText>{said}</GoodText>
      {jobs.some(open) && <div className="panel p-4 mb-6 flex flex-wrap items-center justify-between gap-3"><span className="text-[14px]">Your jobs page is live.</span><ShareLink url={appLink(`/work/${data.slug}`)} text={`${staff.businessName} is hiring. See the jobs and apply here:`} /></div>}
      <Heading>Jobs</Heading>
      <div className="mb-8"><DataTable rows={jobs} onRow={setJob} empty="No jobs yet. Add the first one." columns={[{ label: 'Job', get: (j) => <><span className="font-semibold">{j.title}</span><Muted className="block">{[KIND[j.kind], j.place, j.pay].filter(Boolean).join(', ')}</Muted></> }, { label: 'Closes', get: (j) => (j.closes_on ? fmtDate(j.closes_on) : 'When filled') }, { label: 'People', right: true, get: (j) => people.filter((p) => p.vacancy_id === j.id).length }, { label: 'Status', get: (j) => <Badge tone={open(j) ? 'success' : 'neutral'}>{open(j) ? 'Open' : 'Closed'}</Badge> }]} /></div>
      <div className="flex justify-between items-center gap-3 mb-3"><Heading className="mb-0!">People</Heading>{jobs.length > 1 && <Select aria-label="Job" className="max-w-[220px]" value={only} onChange={(e) => setOnly(e.target.value)}><option value="">Every job</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</Select>}</div>
      <DataTable rows={shown} onRow={setPerson} empty="Nobody has applied yet. Share your jobs page." columns={[{ label: 'Name', get: (p) => <><span className="font-semibold">{p.name}</span><Muted className="block">{jobs.find((j) => j.id === p.vacancy_id)?.title}</Muted></> }, { label: 'Applied', get: (p) => fmtDate(p.created_at) }, { label: 'Your mark', get: (p) => (p.rating ? `${p.rating} of 5` : '—') }, { label: 'Status', get: (p) => <><Badge tone={STAGE[p.stage][1]}>{STAGE[p.stage][0]}</Badge>{p.stage === 'interview' && p.interview_at && <Muted className="block mt-1">{fmtTime(p.interview_at)}</Muted>}</> }]} />
      {job && <JobForm job={job} onClose={() => setJob(null)} onDone={() => { setJob(null); reload() }} />}
      {person && <Person p={person} job={jobs.find((j) => j.id === person.vacancy_id)} onClose={() => setPerson(null)} onDone={(m) => { setPerson(null); setSaid(m || null); reload() }} />}
    </div>
  )
}
function JobForm({ job, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ title: job.title || '', kind: job.kind || 'full_time', place: job.place || '', pay: job.pay || '', about: job.about || '', closes_on: job.closes_on || '', open: job.open ?? true })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const row = { title: f.title.trim(), kind: f.kind, place: f.place.trim() || null, pay: f.pay.trim() || null, about: f.about.trim(), closes_on: f.closes_on || null }
    if (await save(() => (job.id ? updateRow('vacancies', job.id, { ...row, open: f.open }) : get(supabase.from('vacancies').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  return (
    <Modal title={job.id ? job.title : 'Add a job'} onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <Field label="Job"><Input value={f.title} minLength={2} maxLength={80} onChange={on('title')} placeholder="e.g. Waitress" required /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Type"><Select value={f.kind} onChange={on('kind')}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field><Field label="Last day to apply"><Input type="date" value={f.closes_on} onChange={on('closes_on')} /></Field><Field label="Pay"><Input value={f.pay} maxLength={100} onChange={on('pay')} placeholder="e.g. ₦90,000 a month" /></Field><Field label="Where"><Input value={f.place} maxLength={100} onChange={on('place')} placeholder="e.g. Lekki Phase 1" /></Field></div>
      <Field label="About the job"><Textarea rows={6} value={f.about} maxLength={3000} onChange={on('about')} placeholder="What they will do, the hours, and what you are looking for" required /></Field>
      {job.id && <ToggleRow title="Taking applications" checked={f.open} onChange={(v) => setF({ ...f, open: v })} />}
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label={job.id ? 'Save' : 'Post job'} onCancel={onClose} /></div></form></Modal>
  )
}
function Person({ p, job, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ stage: p.stage, interview_at: p.interview_at ? toLocalInput(p.interview_at) : '', notes: p.notes || '', rating: p.rating || '' })
  const [start, setStart] = useState(today())
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); if (await save(() => updateRow('applicants', p.id, { stage: f.stage, interview_at: f.interview_at ? new Date(f.interview_at).toISOString() : null, notes: f.notes.trim() || null, rating: Number(f.rating) || null }))) onDone() }
  const hire = async () => { if (await save(() => rpc('hire', { p_id: p.id, p_start: start }))) onDone(`${p.name} is now in Employee records. Add their pay there.`) }
  const say = f.stage === 'interview' && f.interview_at ? `Hello ${p.name}, ${staff.businessName} would like to meet you about the ${job?.title} job on ${fmtTime(f.interview_at)}. Can you come?` : `Hello ${p.name}, this is ${staff.businessName} about the ${job?.title} job. `
  return (
    <Modal title={p.name} onClose={onClose}>
      <Muted className="block">{job?.title}, applied {fmtDate(p.created_at)}</Muted>
      {p.about && <p className="text-[14.5px] whitespace-pre-wrap mt-3">{p.about}</p>}
      <div className="flex flex-wrap gap-2 my-4"><a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(p.phone, say)}>WhatsApp</a><a className={linkButton} href={`tel:+${p.phone}`}>Call</a>{p.email && <a className={linkButton} href={`mailto:${p.email}`}>Email</a>}{p.link && <a className={linkButton} target="_blank" rel="noreferrer nofollow" href={p.link}>See their CV</a>}</div>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-4"><Field label="Status"><Select value={f.stage} disabled={p.stage === 'hired'} onChange={on('stage')}>{Object.entries(STAGE).filter(([k]) => k !== 'hired' || p.stage === 'hired').map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</Select></Field><Field label="Your mark"><Select value={f.rating} onChange={on('rating')}><option value="">None yet</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}</Select></Field></div>
        {f.stage === 'interview' && <Field label="When you will meet"><Input type="datetime-local" value={f.interview_at} onChange={on('interview_at')} /></Field>}
        <Field label="Your notes" hint="Only people who manage staff see this."><Textarea rows={3} maxLength={2000} value={f.notes} onChange={on('notes')} /></Field>
        <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div></form>
      {p.stage !== 'hired' && can(staff, 'payroll') && <div className="mt-6 p-4 rounded-[var(--radius)] bg-[var(--surface-2)] flex flex-wrap items-end gap-3"><Field label="First day at work" className="flex-1 min-w-[160px]"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field><Button variant="primary" disabled={busy || !start} onClick={hire}>Hire {p.name.split(' ')[0]}</Button></div>}
    </Modal>
  )
}
