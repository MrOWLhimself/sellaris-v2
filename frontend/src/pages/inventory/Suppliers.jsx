import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc, updateRow } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Suppliers() {
  const { staff } = useAuth()
  const [archived, setArchived] = useState(false)
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(() => {
    const q = supabase.from('suppliers').select('id, name, contact_person, contact_phone, contact_email, address, archived_at').eq('tenant_id', staff.tenant_id)
    return get((archived ? q.not('archived_at', 'is', null) : q.is('archived_at', null)).order('name'))
  }, [staff.tenant_id, archived])
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>Add supplier</Button>}>The people you buy stock from.</PageIntro>
      <label className="text-[13px] flex gap-2 items-center mb-4"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="w-4 h-4 accent-[var(--violet)]" />Show removed</label>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <DataTable rows={data || []} onRow={setEditing} empty={archived ? 'No removed suppliers.' : 'No suppliers yet.'} columns={[
        { label: 'Supplier', get: (s) => s.name }, { label: 'Contact', get: (s) => s.contact_person || '—' }, { label: 'Phone', get: (s) => s.contact_phone || '—' }, { label: 'Email', get: (s) => s.contact_email || '—' },
      ]} />}
      {editing && <SupplierForm supplier={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function SupplierForm({ supplier, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState(Object.fromEntries(['name', 'contact_person', 'contact_phone', 'contact_email', 'address'].map((k) => [k, supplier[k] || ''])))
  const field = (k, label, props) => <Field label={label}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></Field>
  async function submit(e) {
    e.preventDefault()
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]))
    if (await save(() => (supplier.id ? updateRow('suppliers', supplier.id, row) : get(supabase.from('suppliers').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  const archive = async () => { if (await save(() => rpc('archive_record', { p_kind: 'suppliers', p_id: supplier.id, p_restore: !!supplier.archived_at }))) onDone() }
  return (
    <Modal title={supplier.id ? 'Edit supplier' : 'Add supplier'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        {field('name', 'Name', { required: true })}
        {field('contact_person', 'Contact person')}
        <div className="grid grid-cols-2 gap-4">{field('contact_phone', 'Phone', { type: 'tel' })}{field('contact_email', 'Email', { type: 'email' })}</div>
        {field('address', 'Address')}
        <ErrorText>{error}</ErrorText>
        <SaveBar busy={busy} onCancel={onClose} />
        {supplier.id && <button type="button" disabled={busy} onClick={archive} className={`text-[13px] text-left ${supplier.archived_at ? 'text-[var(--violet)]' : 'text-[var(--danger)]'}`}>{supplier.archived_at ? 'Bring back' : 'Remove supplier'}</button>}
      </form>
    </Modal>
  )
}
