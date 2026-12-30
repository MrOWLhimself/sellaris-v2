import { useEffect, useState } from 'react'
import { callServer } from '@/lib/billing'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate, whatsappLink } from '@/lib/format'
import { logAudit } from '@/lib/audit'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const joinLink = (email) => `${window.location.origin}${window.location.pathname}#/signup?join=${encodeURIComponent(email)}`

export default function Employees() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const [inviting, setInviting] = useState(false)
  const [invite, setInvite] = useState(null)
  const { data, error, loading, reload } = useLoad(async () => {
    const [people, invites, roles, branches] = await Promise.all([
      get(supabase.from('staff').select('id, name, role, role_id, branch_id, active, work_times, roles(name), branches(name)').eq('tenant_id', staff.tenant_id).order('created_at')),
      get(supabase.from('staff_invitations').select('id, email, created_at, roles(name)').eq('tenant_id', staff.tenant_id).eq('accepted', false).is('cancelled_at', null).order('created_at', { ascending: false })),
      get(supabase.from('roles').select('id, name').eq('tenant_id', staff.tenant_id).order('name')),
      get(supabase.from('branches').select('id, name').eq('tenant_id', staff.tenant_id).eq('is_warehouse', false).is('archived_at', null).order('name')),
    ])
    return { people, invites, roles, branches }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { people = [], invites = [], roles = [], branches = [] } = data || {}
  const isBoss = ['owner', 'administrator'].includes((staff.roleName || staff.role || '').toLowerCase())
  const grantable = roles.filter((r) => r.name.toLowerCase() !== 'owner' && (isBoss || r.name.toLowerCase() !== 'administrator'))
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setInviting(true)}>Invite someone</Button>}>People who can sign in. Tap a person to change their role or store, or to switch off their login when they leave.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={people} onRow={setEditing} empty="No one yet." columns={[
        { label: 'Name', get: (p) => p.name }, { label: 'Role', get: (p) => p.roles?.name || p.role }, { label: 'Store', get: (p) => p.branches?.name || '—' },
        { label: 'Login', get: (p) => <Badge tone={p.active ? 'success' : 'neutral'}>{p.active ? 'On' : 'Switched off'}</Badge> },
      ]} />
      {invites.length > 0 && (
        <div className="mt-7"><Heading>Waiting to join</Heading>
          <DataTable rows={invites} onRow={setInvite} empty="" columns={[{ label: 'Email', get: (i) => i.email }, { label: 'Role', get: (i) => i.roles?.name }, { label: 'Invited', get: (i) => fmtDate(i.created_at) }]} /></div>
      )}
      {inviting && <InviteForm {...{ branches }} roles={grantable} onClose={() => setInviting(false)} onDone={(i) => { setInviting(false); setInvite(i); reload() }} />}
      {invite && <InviteShare invite={invite} onClose={() => setInvite(null)} onDone={() => { setInvite(null); reload() }} />}
      {editing && <StaffForm person={editing} roles={editing.roles?.name === 'Owner' || !can(staff, 'staff') ? roles : [...grantable, ...roles.filter((r) => r.id === editing.role_id && !grantable.includes(r))]} branches={branches} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function InviteForm({ roles, branches, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [email, setEmail] = useState('')
  const [roleId, setRoleId] = useState(roles.find((r) => r.name === 'Cashier')?.id || roles[0]?.id || '')
  const [branchId, setBranchId] = useState(branches[0]?.id || '')
  async function submit(e) {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (await save(async () => {
      await get(supabase.from('staff_invitations').insert({ tenant_id: staff.tenant_id, email: clean, role_id: roleId, branch_id: branchId || null, invited_by: staff.id }))
      logAudit('staff_invited', { email: clean, role_id: roleId, branch_id: branchId }, staff.tenant_id)
    })) onDone({ email: clean })
  }
  return (
    <Modal title="Invite someone" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Their email" hint="They must sign up with this exact email."><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role"><Select value={roleId} onChange={(e) => setRoleId(e.target.value)} required>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
          <Field label="Store"><Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} label="Create invite" onCancel={onClose} />
      </form>
    </Modal>
  )
}

function InviteShare({ invite, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [copied, setCopied] = useState(false)
  const [emailed, setEmailed] = useState(false)
  useEffect(() => { callServer('notify', { action: 'status' }).then((s) => setEmailed(!!s.email)).catch(() => {}) }, [])
  const link = joinLink(invite.email)
  const message = `${staff.businessName} has invited you to Sellaris. Create your login here with the email ${invite.email}: ${link}`
  const cancel = async () => {
    if (await save(async () => { if (!(await get(supabase.from('staff_invitations').update({ cancelled_at: new Date().toISOString() }).eq('id', invite.id).select('id'))).length) throw new Error('Not cancelled: you don’t have permission.') })) onDone()
  }
  return (
    <Modal title="Send them the link" onClose={onClose}>
      <p className="text-[14px] text-[var(--ink-text-muted)] mb-4">{emailed ? `We are emailing the invitation to ${invite.email}. You can also send this link yourself.` : 'Send them this link yourself.'} If they already have a login, they only need to sign in with {invite.email}.</p>
      <Input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} className="mb-4" />
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true) } catch { setCopied(false) } }}>{copied ? 'Copied' : 'Copy message'}</Button>
        <a href={whatsappLink('', message)} target="_blank" rel="noreferrer" className="h-10 rounded-[var(--radius)] bg-[var(--fill)] text-[var(--on-fill)] text-[14px] font-medium flex items-center justify-center">Send on WhatsApp</a>
      </div>
      {invite.id && <button disabled={busy} onClick={cancel} className="text-[14px] text-[var(--danger)] mt-5">Cancel this invite</button>}
    </Modal>
  )
}

function StaffForm({ person, roles, branches, onClose, onDone }) {
  const { staff, refreshStaff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: person.name, role_id: person.role_id || roles.find((r) => r.name.toLowerCase() === person.role)?.id || '', branch_id: person.branch_id || '', active: person.active })
  const [times, setTimes] = useState(person.work_times)
  const isOwner = person.roles?.name === 'Owner' || person.role === 'owner'
  const isMe = person.id === staff.id
  async function submit(e) {
    e.preventDefault()
    if (await save(async () => {
      await rpc('update_staff_member', { p_staff_id: person.id, p_name: f.name, p_role_id: f.role_id, p_branch_id: f.branch_id || null, p_active: f.active })
      if (JSON.stringify(times) !== JSON.stringify(person.work_times)) await rpc('set_work_times', { p_staff_id: person.id, p_times: times })
    })) {
      if (isMe) refreshStaff()
      onDone()
    }
  }
  return (
    <Modal title={person.name} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role"><Select value={f.role_id} disabled={isOwner || isMe} onChange={(e) => setF({ ...f, role_id: e.target.value })} required><option value="">Choose…</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
          <Field label="Store"><Select value={f.branch_id} onChange={(e) => setF({ ...f, branch_id: e.target.value })}><option value="">None</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        </div>
        {!isOwner && !isMe && <ToggleRow title="Can sign in" desc="Turn off when someone leaves. Their past sales stay." checked={f.active} onChange={(v) => setF({ ...f, active: v })} />}
        <div>
          <ToggleRow title="Has set work times" desc="Shows when they are late, miss a day or work extra." checked={!!times} onChange={(v) => setTimes(v ? { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' } : null)} />
          {times && (
            <div className="grid grid-cols-2 gap-4 mt-3">
              <fieldset className="col-span-2"><legend className="text-[14px] text-[var(--ink-text-muted)] mb-1.5">Work days</legend><div className="flex flex-wrap gap-1.5">{DAYS.map((d, i) => { const on = times.days.includes(i + 1); return (
                <button key={d} type="button" aria-pressed={on} onClick={() => setTimes({ ...times, days: on ? times.days.filter((x) => x !== i + 1) : [...times.days, i + 1].sort() })} className={`w-11 h-9 rounded-[var(--radius)] text-[14px] ${on ? 'bg-[var(--fill)] text-[var(--on-fill)]' : 'bg-[var(--surface-3)]'}`}>{d}</button>) })}</div></fieldset>
              <Field label="Starts"><Input type="time" value={times.start} onChange={(e) => setTimes({ ...times, start: e.target.value })} required /></Field>
              <Field label="Ends" hint={times.end < times.start ? 'The next morning' : undefined}><Input type="time" value={times.end} onChange={(e) => setTimes({ ...times, end: e.target.value })} required /></Field>
            </div>
          )}
        </div>
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}
