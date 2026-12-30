import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { addDays, fmtDate, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { PrintSheet } from '@/components/Payslip'

export const OUTCOME = { accepted: ['Explanation accepted', 'success'], verbal_warning: ['Verbal warning', 'warning'], written_warning: ['Written warning', 'warning'], final_warning: ['Final warning', 'danger'], withdrawn: ['Withdrawn', 'neutral'] }
function stateOf(q) {
  if (q.outcome) return OUTCOME[q.outcome]
  if (q.replied_at) return ['Answered', 'info']
  return q.reply_by < today() ? ['No answer', 'danger'] : ['Waiting for an answer', 'warning']
}

export default function Queries() {
  const { staff } = useAuth()
  const [writing, setWriting] = useState(false)
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [queries, people] = await Promise.all([rpc('query_list', { p_tenant_id: staff.tenant_id }), get(supabase.from('staff').select('id, name, roles(name)').eq('tenant_id', staff.tenant_id).eq('active', true).neq('id', staff.id).order('name'))])
    return { queries, people: people.filter((p) => p.roles?.name !== 'Owner') }
  }, [staff.tenant_id, staff.id])
  if (loading) return <Loading />
  const { queries = [], people = [] } = data || {}
  const done = () => { setWriting(false); setOpen(null); reload() }
  return (
    <div>
      <PageIntro action={people.length > 0 && <Button variant="primary" onClick={() => setWriting(true)}>Write a query</Button>}>Ask someone to explain what happened. They read it and answer in My work, and everything is kept with dates. Only people with a login can get one.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={queries} onRow={setOpen} empty="No queries yet." columns={[
        { label: 'Number', get: (q) => q.number }, { label: 'Person', get: (q) => q.person }, { label: 'About', get: (q) => q.subject }, { label: 'Sent', get: (q) => fmtDate(q.created_at) }, { label: 'Status', get: (q) => { const [t, tone] = stateOf(q); return <Badge tone={tone}>{t}</Badge> } },
      ]} />
      {writing && <WriteQuery people={people} onClose={() => setWriting(false)} onDone={done} />}
      {open && <OneQuery q={open} onClose={() => setOpen(null)} onDone={done} />}
    </div>
  )
}

function WriteQuery({ people, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ who: '', subject: '', details: '', by: addDays(today(), 2) })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title="Write a query" onClose={onClose}>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('send_query', { p_tenant_id: staff.tenant_id, p_staff_id: f.who, p_subject: f.subject, p_details: f.details, p_reply_by: f.by }))) onDone() }}>
        <div className="grid grid-cols-2 gap-4"><Field label="To"><Select value={f.who} onChange={on('who')} required><option value="">Choose a person</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field><Field label="Answer by"><Input type="date" min={today()} max={addDays(today(), 60)} value={f.by} onChange={on('by')} required /></Field></div>
        <Field label="What is it about?"><Input value={f.subject} onChange={on('subject')} minLength={3} maxLength={160} required placeholder="e.g. Late to work three times" /></Field>
        <Field label="What happened?"><Textarea rows={6} maxLength={4000} value={f.details} onChange={on('details')} required placeholder="Say what happened, with dates, and what you want them to explain." /></Field>
        <Muted>It cannot be changed after you send it.</Muted>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Send query" busyLabel="Sending…" onCancel={onClose} />
      </form>
    </Modal>
  )
}

function OneQuery({ q, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [outcome, setOutcome] = useState('')
  const [note, setNote] = useState('')
  const early = !q.replied_at && q.reply_by >= today()
  return (
    <Modal title={`Query ${q.number}`} onClose={onClose}>
      <QueryText q={q} />
      <PrintSheet><div className="text-[14px]"><div className="font-display text-[22px] font-semibold mb-6">{staff.businessName}</div><p className="mb-1">Query {q.number}</p><p className="mb-5">To: {q.person}</p><QueryText q={q} /><div className="grid grid-cols-2 gap-10 mt-16"><div className="border-t border-black pt-2">For {staff.businessName}</div><div className="border-t border-black pt-2">{q.person}</div></div></div></PrintSheet>
      <Muted className="block mt-4">{q.seen_at ? `They opened it on ${fmtDate(q.seen_at)}.` : 'They have not opened it yet.'}</Muted>
      {!q.closed_at && !q.mine && <form className="grid gap-4 mt-5 pt-5 border-t border-[var(--line)]" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('close_query', { p_id: q.id, p_outcome: outcome, p_note: note }))) onDone() }}>
        <Field label="Outcome" hint={early ? `They have until ${fmtDate(q.reply_by)} to answer. Until then you can only withdraw it.` : undefined}><Select value={outcome} onChange={(e) => setOutcome(e.target.value)} required><option value="">Choose</option>{Object.entries(OUTCOME).filter(([k]) => !early || k === 'withdrawn').map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="What you tell them"><Textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Close query" busyLabel="Closing…" />
      </form>}
      <Button className="w-full mt-5" onClick={() => window.print()}>Print or save as PDF</Button>
    </Modal>
  )
}

export function QueryText({ q }) {
  const part = (title, when, text) => <section><h3 className="font-semibold">{title}{when && <span className="font-normal text-[var(--ink-text-muted)]">, {fmtDate(when)}</span>}</h3><p className="whitespace-pre-wrap mt-1">{text}</p></section>
  return (
    <div className="grid gap-4 text-[14.5px]">
      <div><div className="text-[17px] font-semibold">{q.subject}</div><Muted>Sent {fmtDate(q.created_at)}{q.by && ` by ${q.by}`}. Answer by {fmtDate(q.reply_by)}.</Muted></div>
      <p className="whitespace-pre-wrap">{q.details}</p>
      {q.reply && part('Answer', q.replied_at, q.reply)}
      {q.outcome && part('Outcome', q.closed_at, `${OUTCOME[q.outcome][0]}.${q.outcome_note ? ` ${q.outcome_note}` : ''}`)}
    </div>
  )
}
