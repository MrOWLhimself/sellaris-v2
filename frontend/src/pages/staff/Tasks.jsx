import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { fmtDate, fmtTime, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const EVERY = { day: 'Every day', week: 'Every week', month: 'Every month' }
export const DueDay = ({ day }) => (day < today() ? <Badge tone="danger">Late, {fmtDate(day)}</Badge> : <span>{day === today() ? 'Today' : fmtDate(day)}</span>)

export default function Tasks() {
  const { staff } = useAuth()
  const [view, setView] = useState('open')
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [tasks, people] = await Promise.all([rpc('task_list', { p_tenant_id: staff.tenant_id }), get(supabase.from('staff').select('id, name').eq('tenant_id', staff.tenant_id).eq('active', true).order('name'))])
    return { tasks, people }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { tasks = [], people = [] } = data || {}
  const close = () => { setEditing(null); reload() }
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>New task</Button>}>Say what needs doing, who does it and by when. They see it in My work and mark it done there.</PageIntro>
      <div className="flex gap-2 mb-5">{[['open', 'To do'], ['done', 'Done']].map(([k, l]) => <Button key={k} aria-pressed={view === k} variant={view === k ? 'primary' : 'secondary'} onClick={() => setView(k)}>{l}</Button>)}</div>
      <ErrorText>{error}</ErrorText>
      {view === 'open' ? <DataTable rows={tasks.filter((t) => !t.done_at)} onRow={setEditing} empty="Nothing to do. Add a task such as “Clean the freezer” and let it repeat every week." columns={[
        { label: 'Task', get: (t) => <>{t.title}{t.every && <Muted className="block">{EVERY[t.every]}</Muted>}</> }, { label: 'Who', get: (t) => t.person || 'Anyone' }, { label: 'By', get: (t) => <DueDay day={t.due_on} /> },
      ]} /> : <DataTable rows={tasks.filter((t) => t.done_at)} empty="Nothing done in the last 60 days." columns={[
        { label: 'Task', get: (t) => <>{t.title}{t.note && <Muted className="block">{t.note}</Muted>}</> }, { label: 'Done by', get: (t) => t.done_by || '—' }, { label: 'When', get: (t) => fmtTime(t.done_at) }, { label: 'Was due', get: (t) => fmtDate(t.due_on) },
      ]} />}
      {editing && <TaskForm task={editing} people={people} onClose={() => setEditing(null)} onDone={close} />}
    </div>
  )
}

function TaskForm({ task, people, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ title: task.title || '', details: task.details || '', assigned_to: task.assigned_to || '', due_on: task.due_on || today(), every: task.every || '' })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const go = async (fn) => { if (await save(fn)) onDone() }
  return (
    <Modal title={task.id ? 'Change task' : 'New task'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); go(() => rpc('save_task', { p_tenant_id: staff.tenant_id, p_id: task.id || null, p: f })) }}>
        <Field label="What needs to be done?"><Input value={f.title} onChange={on('title')} minLength={2} maxLength={160} required placeholder="e.g. Clean the freezer" /></Field>
        <Field label="Details"><Textarea rows={3} maxLength={2000} value={f.details} onChange={on('details')} placeholder="Optional" /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Who will do it?" className="col-span-2"><Select value={f.assigned_to} onChange={on('assigned_to')}><option value="">Anyone</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          <Field label="By"><Input type="date" value={f.due_on} onChange={on('due_on')} required /></Field>
          <Field label="Repeat"><Select value={f.every} onChange={on('every')}><option value="">Only once</option>{Object.entries(EVERY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field></div>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save task" onCancel={onClose} />
      </form>
      {task.id && <div className="flex flex-wrap gap-5 mt-3 text-[14px]">{!(task.every && task.due_on > today()) && <button type="button" className="min-h-11 text-[var(--brand)]" disabled={busy} onClick={() => go(() => rpc('finish_task', { p_id: task.id }))}>Mark as done</button>}<button type="button" className="min-h-11 text-[var(--danger)]" disabled={busy} onClick={() => { if (window.confirm(task.every ? 'Delete this task? It stops repeating.' : 'Delete this task?')) go(() => rpc('remove_task', { p_id: task.id })) }}>Delete task</button></div>}
    </Modal>
  )
}
