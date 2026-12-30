import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, updateRow } from '@/lib/api'
import { roleCan } from '@/lib/permissions'
import { hasTool } from '@/lib/tools'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const RIGHTS = [
  ['sales', 'Sell', 'Use the till, open tickets, receipts and online orders.'],
  ['customers', 'Customers', 'See the customer list, what each one owes, gift cards and offers.'],
  ['bookings', 'Bookings', 'Appointments, rooms and table reservations for everyone.', ['appointments', 'rooms', 'reservations', 'hotelpass']],
  ['own_bookings', 'Their own bookings', 'See only the customers booked with them. No prices or phone numbers.', ['appointments']],
  ['jobs', 'Quotes, jobs and deliveries', 'Send prices, take on work and give orders to riders.', ['quotes', 'jobs', 'deliveries']],
  ['pharmacy', 'Pharmacy', 'Sell medicine that needs a prescription and see the prescription book.', ['pharmacy']],
  ['serve', 'Serve tables', 'Take orders at tables and collect payment. Someone else confirms the money.'],
  ['bar', 'Bar screen', 'See drink orders and mark them ready. No prices.'],
  ['kitchen', 'Kitchen screen', 'See food orders and mark them ready. No prices.'],
  ['shifts', 'Shifts', 'Open and close their own cash shift.'],
  ['inventory', 'Stock', 'Add items, receive, move and count stock. Shows what stock costs.'],
  ['finance', 'Money', 'Confirm payments, give refunds, void, approve shifts, and see reports and accounts.'],
  ['staff', 'Staff', 'Invite people, change roles, see hours and approve leave.'],
  ['payroll', 'Payroll', 'See everyone’s pay and prepare payroll.'],
  ['settings', 'Settings', 'Change how the business is set up.'],
]
const SPLIT = ['customers', 'bookings', 'jobs', 'pharmacy']
const fixed = (r) => ['owner', 'administrator'].includes(r.name.toLowerCase())

export default function AccessRights() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const boss = fixed({ name: staff.roleName || staff.role || '' })
  const { data, error, loading, reload } = useLoad(async () => {
    const [roles, people] = await Promise.all([
      get(supabase.from('roles').select('id, name, permissions').eq('tenant_id', staff.tenant_id).order('name')),
      get(supabase.from('staff').select('role_id').eq('tenant_id', staff.tenant_id).eq('active', true)),
    ])
    return roles.map((r) => ({ ...r, people: people.filter((p) => p.role_id === r.id).length }))
  }, [staff.tenant_id])
  if (loading) return <Loading />
  return (
    <div>
      <PageIntro action={boss && <Button variant="primary" onClick={() => setEditing({})}>Add role</Button>}>What each role can do. The Owner and Administrator roles can always do everything.{!boss && ' Only they can change this page.'}</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={data || []} onRow={boss ? (r) => !fixed(r) && setEditing(r) : undefined} empty="No roles." columns={[
        { label: 'Role', get: (r) => r.name }, { label: 'Can use', get: (r) => (fixed(r) ? 'Everything' : RIGHTS.filter(([k, , , tools]) => roleCan(r.permissions, k) && (!tools || tools.some((t) => hasTool(staff, t)))).map(([, n]) => n).join(', ') || 'Nothing') }, { label: 'People', right: true, get: (r) => r.people },
      ]} />
      {editing && <RoleForm role={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function RoleForm({ role, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [name, setName] = useState(role.name || '')
  const [p, setP] = useState({ ...(role.permissions || { sales: true, shifts: true }), ...Object.fromEntries(SPLIT.map((k) => [k, role.permissions ? roleCan(role.permissions, k) : false])) })
  async function submit(e) {
    e.preventDefault()
    const row = { name: name.trim(), permissions: { ...p, pos: !!p.sales }, pos_access: !!p.sales, back_office_access: !!(p.inventory || p.finance || p.staff || p.payroll || p.settings) }
    if (await save(() => (role.id ? updateRow('roles', role.id, row) : get(supabase.from('roles').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  const remove = async () => { if (await save(async () => { if (!(await get(supabase.from('roles').delete().eq('id', role.id).select('id'))).length) throw new Error('Not deleted.') })) onDone() }
  return (
    <Modal title={role.id ? `Edit ${role.name}` : 'Add role'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Name" className="mb-4"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Shift supervisor" required /></Field>
        {RIGHTS.filter(([k, , , tools]) => !tools || p[k] || tools.some((t) => hasTool(staff, t))).map(([k, title, desc]) => <ToggleRow key={k} title={title} desc={desc} checked={!!p[k]} onChange={(v) => setP({ ...p, [k]: v })} />)}
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} label="Save role" onCancel={onClose} />
        {role.id && !role.people && <button type="button" disabled={busy} onClick={remove} className="text-[14px] text-[var(--danger)]">Delete role</button>}
      </form>
    </Modal>
  )
}
