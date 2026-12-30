import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, rpc, updateRow } from '@/lib/api'
import { appLink } from '@/lib/tools'
import { fmtDate, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Label, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { CustomerPicker } from '@/components/CustomerPicker'
import { can } from '@/lib/permissions'
import { JobProfit } from '@/pages/tools/JobProfit'
import { ShareLink } from '@/components/ShareLink'

export const JOB = { new: ['Not started', 'neutral'], doing: ['Being done', 'info'], ready: ['Ready', 'success'], delivered: ['Collected', 'neutral'], cancelled: ['Cancelled', 'danger'] }
const NEXT = { new: ['doing', 'Start'], doing: ['ready', 'Mark ready'], ready: ['delivered', 'Collected'] }
export function Due({ j }) {
  if (!j.due_on) return <Muted>No date</Muted>
  const late = j.due_on < today() && ['new', 'doing'].includes(j.status)
  return late ? <Badge tone="danger">Late, {fmtDate(j.due_on)}</Badge> : <span className="text-[14px]">{j.due_on === today() ? 'Today' : fmtDate(j.due_on)}</span>
}

export default function Jobs() {
  const { staff } = useAuth()
  const [view, setView] = useState('open')
  const [editing, setEditing] = useState(null)
  const { busy, error: saveError, save } = useSave()
  const { data, error, loading, reload } = useLoad(() => {
    if (view === 'profit') return []
    const q = supabase.from('jobs').select('*, customers(id, name, phone, measurements), worker:staff!jobs_assigned_to_fkey(name)').eq('tenant_id', staff.tenant_id)
    return get((view === 'open' ? q.in('status', ['new', 'doing', 'ready']).order('due_on', { nullsFirst: false }).order('number') : q.in('status', ['delivered', 'cancelled']).order('updated_at', { ascending: false }).limit(200)))
  }, [staff.tenant_id, view])
  const move = async (j, status) => { if (await save(() => rpc('move_job', { p_id: j.id, p_status: status }))) reload() }
  return (
    <div>
      <PageIntro title="Jobs" action={<Button variant="primary" onClick={() => setEditing({})}>New job</Button>}>Work you are doing for customers, with who is on it and when it is due.</PageIntro>
      <div className="flex gap-2 mb-5">{[['open', 'Open jobs'], ['done', 'Finished'], ...(can(staff, 'finance') ? [['profit', 'Profit']] : [])].map(([k, l]) => <Button key={k} aria-pressed={view === k} variant={view === k ? 'primary' : 'secondary'} onClick={() => setView(k)}>{l}</Button>)}</div>
      <ErrorText>{error || saveError}</ErrorText>
      {view === 'profit' ? <JobProfit /> : loading ? <Loading /> : view === 'done' ? <DataTable rows={data || []} onRow={setEditing} empty="No finished jobs yet." columns={[{ label: 'Job', get: (j) => `${j.number}. ${j.title}` }, { label: 'Customer', get: (j) => j.customers.name }, { label: 'Status', get: (j) => <Badge tone={JOB[j.status][1]}>{JOB[j.status][0]}</Badge> }, { label: 'Finished', get: (j) => fmtDate(j.updated_at) }]} /> : (
        <div className="grid lg:grid-cols-3 gap-5 items-start">{['new', 'doing', 'ready'].map((st) => {
          const list = (data || []).filter((j) => j.status === st)
          return (
            <section key={st} className="bg-[var(--surface-3)] rounded-[var(--radius-lg)] p-3">
              <h2 className="font-display text-[19px] font-semibold px-1 mb-3">{JOB[st][0]} <span className="text-[var(--ink-text-muted)] font-normal">{list.length}</span></h2>
              {!list.length && <Muted className="block px-1 pb-2">None</Muted>}
              <div className="grid gap-2.5">{list.map((j) => (
                <article key={j.id} className="panel p-4">
                  <button type="button" className="text-left w-full" onClick={() => setEditing(j)}><span className="block text-[14px] font-semibold">{j.title}</span><Muted>{j.number}, {j.customers.name}</Muted></button>
                  <div className="flex justify-between items-center gap-2 mt-3"><div><Due j={j} />{j.worker && <Muted className="block">{j.worker.name}</Muted>}</div><Button size="sm" disabled={busy} onClick={() => move(j, NEXT[st][0])}>{NEXT[st][1]}</Button></div>
                </article>))}</div>
            </section>)
        })}</div>)}
      {editing && <JobForm job={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

export function JobForm({ job, onClose, onDone }) {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const { busy, error, setError, save } = useSave()
  const { data: people } = useLoad(() => get(supabase.from('staff').select('id, name').eq('tenant_id', staff.tenant_id).eq('active', true).order('name')), [staff.tenant_id])
  const [customer, setCustomer] = useState(job.customers || null)
  const [f, setF] = useState({ title: job.title || '', details: job.details || '', assigned_to: job.assigned_to || '', due_on: job.due_on || '', price: job.price ?? '' })
  const [sizes, setSizes] = useState(job.measurements || [])
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  function pick(c) { setCustomer(c); if (c?.measurements?.length && !sizes.length) setSizes(c.measurements) }
  async function submit(e) {
    e.preventDefault()
    if (!customer) { setError('Choose the customer.'); return }
    const measurements = sizes.filter((s) => s.name.trim() && String(s.value).trim())
    const row = { customer_id: customer.id, title: f.title.trim(), details: f.details.trim() || null, assigned_to: f.assigned_to || null, due_on: f.due_on || null, price: f.price === '' ? null : Number(f.price), measurements }
    if (await save(async () => {
      if (job.id) await updateRow('jobs', job.id, row)
      else await get(supabase.from('jobs').insert({ ...row, tenant_id: staff.tenant_id, branch_id: activeBranchId, quote_id: job.quote_id || null, order_id: job.order_id || null }))
      if (measurements.length) await updateRow('customers', customer.id, { measurements })
    })) onDone()
  }
  const setStatus = async (s) => { if (await save(() => rpc('move_job', { p_id: job.id, p_status: s }))) onDone() }
  return (
    <Modal title={job.id ? `Job ${job.number}` : 'New job'} onClose={onClose}>
      {job.id && <div className="mb-5"><Badge tone={JOB[job.status][1]} className="mb-3">{JOB[job.status][0]}</Badge><ShareLink url={appLink(`/job/${job.token}`)} phone={job.customers.phone} text={`Hello ${job.customers.name}, follow your job at ${staff.businessName} here:`} whatsapp="Send progress link" /></div>}
      <form onSubmit={submit} className="grid gap-4">
        <CustomerPicker value={customer} onChange={pick} />
        <Field label="What is the job?"><Input value={f.title} onChange={on('title')} minLength={2} maxLength={160} required placeholder="e.g. Two kaftans, navy blue" /></Field>
        <Field label="Details"><Textarea rows={3} maxLength={2000} value={f.details} onChange={on('details')} placeholder="Optional" /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Who will do it?"><Select value={f.assigned_to} onChange={on('assigned_to')}><option value="">Nobody yet</option>{(people || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field><Field label="Due"><Input type="date" value={f.due_on} onChange={on('due_on')} /></Field></div>
        {!job.quote_id && !job.order_id && <Field label="Agreed price"><Input type="number" min="0" step="0.01" value={f.price} onChange={on('price')} placeholder="Optional" /></Field>}
        <div><Label>Measurements</Label>
          {sizes.map((s, i) => <div key={i} className="grid grid-cols-[1fr_110px_auto] gap-2 mb-2"><Input aria-label="Measurement" list="size-names" value={s.name} maxLength={40} onChange={(e) => setSizes(sizes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="e.g. Waist" /><Input aria-label="Size" value={s.value} maxLength={30} onChange={(e) => setSizes(sizes.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder="e.g. 32" /><Button type="button" variant="ghost" className="h-11 px-3" aria-label="Remove measurement" onClick={() => setSizes(sizes.filter((_, j) => j !== i))}>✕</Button></div>)}
          <datalist id="size-names">{['Neck', 'Shoulder', 'Chest', 'Bust', 'Waist', 'Hip', 'Sleeve', 'Top length', 'Trouser length', 'Thigh', 'Head'].map((n) => <option key={n} value={n} />)}</datalist>
          <Button type="button" size="sm" onClick={() => setSizes([...sizes, { name: '', value: '' }])}>Add measurement</Button>
          {sizes.length > 0 && <Muted className="block mt-2">These are also kept on the customer for next time.</Muted>}</div>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save job" onCancel={onClose} />
      </form>
      {job.id && <div className="flex flex-wrap gap-4 mt-4 text-[14px] text-[var(--brand)]">{['delivered', 'cancelled'].includes(job.status) ? <button type="button" disabled={busy} onClick={() => setStatus('doing')}>Open this job again</button> : <>{job.status !== 'new' && <button type="button" disabled={busy} onClick={() => setStatus(job.status === 'ready' ? 'doing' : 'new')}>Move back a step</button>}<button type="button" disabled={busy} className="text-[var(--danger)]" onClick={() => setStatus('cancelled')}>Cancel job</button></>}</div>}
    </Modal>
  )
}
