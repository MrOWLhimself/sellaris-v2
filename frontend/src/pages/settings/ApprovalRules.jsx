import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { KINDS } from '@/pages/Approvals'

const NEEDS = { purchase: 'inventory', stock: 'inventory', leave: 'staff' }
const boss = (r) => ['owner', 'administrator'].includes(r.name.toLowerCase())

export default function ApprovalRules() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [rules, roles] = await Promise.all([
      get(supabase.from('approval_rules').select('*').eq('tenant_id', staff.tenant_id).order('kind').order('min_amount')),
      get(supabase.from('roles').select('id, name, permissions').eq('tenant_id', staff.tenant_id).order('name')),
    ])
    return { rules, roles }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { rules = [], roles = [] } = data || {}
  const steps = (r) => (r.steps.length ? r.steps.map((id) => roles.find((x) => x.id === id)?.name || 'A removed role').join(', then ') : 'Anyone else with the right')
  return (
    <div className="max-w-[760px]">
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({ kind: 'expense', min_amount: '', steps: [] })}>Add rule</Button>}>
        With no rules, staff with the right act at once and everyone else has to ask. Add a rule to make even staff with the right wait for someone else’s yes. You and your administrators are never held up.
      </PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={rules} onRow={setEditing} empty="No rules. Staff with the right do not need approval." columns={[
        { label: 'What', get: (r) => KINDS[r.kind] }, { label: 'From', get: (r) => (r.kind === 'leave' ? `${Number(r.min_amount)} days` : naira(r.min_amount)) }, { label: 'Who approves', get: steps },
      ]} />
      {editing && <RuleForm rule={editing} roles={roles} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function RuleForm({ rule, roles, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ kind: rule.kind, min: rule.min_amount, steps: rule.steps })
  const allowed = roles.filter((r) => boss(r) || r.permissions?.[NEEDS[f.kind] || 'finance'])
  const setStep = (i, v) => setF({ ...f, steps: v ? Object.assign([...f.steps], { [i]: v }) : f.steps.filter((_, j) => j !== i) })
  async function submit(e) {
    e.preventDefault()
    if (await save(() => rpc('save_approval_rule', { p_tenant_id: staff.tenant_id, p_id: rule.id || null, p_kind: f.kind, p_min: Number(f.min) || 0, p_steps: f.steps }))) onDone()
  }
  return (
    <Modal title={rule.id ? 'Change rule' : 'Add rule'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="What needs approval"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, steps: [] })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label={f.kind === 'leave' ? 'From how many days' : 'From what amount'} hint="0 means always"><Input type="number" min="0" step="any" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} placeholder="0" /></Field>
        </div>
        {[...f.steps, ''].slice(0, 3).map((s, i) => (
          <Field key={i} label={i === 0 ? 'Who approves' : `Then who`}><Select value={s} onChange={(e) => setStep(i, e.target.value)}><option value="">{i === 0 ? 'Anyone else with the right' : 'Nobody else'}</option>{allowed.filter((r) => r.id === s || !f.steps.includes(r.id)).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
        ))}
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} onCancel={onClose} />
        {rule.id && <button type="button" disabled={busy} className="text-[13px] text-[var(--danger)] justify-self-start" onClick={async () => { if (await save(() => rpc('delete_approval_rule', { p_id: rule.id }))) onDone() }}>Remove rule</button>}
      </form>
    </Modal>
  )
}
