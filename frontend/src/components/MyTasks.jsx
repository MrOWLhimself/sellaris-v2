import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtDate, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { ErrorText, Field, Heading, Modal, Muted, Panel, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { DueDay } from '@/pages/staff/Tasks'
import { OUTCOME, QueryText } from '@/pages/staff/Queries'

// What this person was asked to do, and any query they must answer.
export function MyTasks() {
  const { staff } = useAuth()
  const { data, error, reload } = useLoad(async () => { const [tasks, queries] = await Promise.all([rpc('my_tasks', { p_tenant_id: staff.tenant_id }), rpc('my_queries', { p_tenant_id: staff.tenant_id })]); return { tasks, queries } }, [staff.tenant_id])
  const { busy, error: saveError, save } = useSave()
  const [open, setOpen] = useState(null)
  if (!data) return <ErrorText>{error}</ErrorText>
  const done = async (t) => { if (await save(() => rpc('finish_task', { p_id: t.id }))) reload() }
  return (
    <>
      <ErrorText>{saveError || error}</ErrorText>
      {data.queries.length > 0 && <section className="mb-7"><Heading>Queries</Heading><div className="grid gap-2">{data.queries.map((q) => (
        <Panel key={q.id} className="p-4 flex justify-between items-center gap-3"><div><div className="text-[15px] font-semibold">{q.subject}</div><Muted>{q.outcome ? `Closed ${fmtDate(q.closed_at)}` : q.replied_at ? 'You have answered' : `Answer by ${fmtDate(q.reply_by)}`}</Muted></div>
          <div className="flex items-center gap-3">{q.outcome && <Badge tone={OUTCOME[q.outcome][1]}>{OUTCOME[q.outcome][0]}</Badge>}<Button size="sm" variant={q.replied_at || q.outcome ? 'secondary' : 'primary'} onClick={() => setOpen(q)}>{q.replied_at || q.outcome ? 'Read' : 'Read and answer'}</Button></div></Panel>))}</div></section>}
      {data.tasks.length > 0 && <section className="mb-7"><Heading>Your tasks</Heading><div className="grid gap-2">{data.tasks.map((t) => (
        <Panel key={t.id} className="p-4 flex justify-between items-center gap-3"><div className="min-w-0"><div className="text-[15px] font-semibold">{t.title}</div>{t.details && <p className="text-[14.5px] whitespace-pre-wrap">{t.details}</p>}<div className="text-[14px] mt-1"><DueDay day={t.due_on} />{t.anyone && <Muted> Anyone can do this</Muted>}</div></div>
          <Button variant={t.due_on <= today() ? 'primary' : 'secondary'} disabled={busy} onClick={() => done(t)}>Done</Button></Panel>))}</div></section>}
      {open && <Answer q={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}
    </>
  )
}

function Answer({ q, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [text, setText] = useState('')
  return (
    <Modal title={`Query ${q.number}`} onClose={onClose}>
      <QueryText q={q} />
      {!q.replied_at && !q.outcome && <form className="grid gap-4 mt-5" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('reply_query', { p_id: q.id, p_reply: text }))) onDone() }}>
        <Field label="Your answer" hint="You can answer once, so read it again before you send."><Textarea rows={6} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} required /></Field>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Send answer" busyLabel="Sending…" onCancel={onClose} /></form>}
    </Modal>
  )
}
