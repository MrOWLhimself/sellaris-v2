import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc, updateRow } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const FIELDS = ['name', 'address', 'city', 'state', 'postal_code', 'country', 'phone', 'description']

export default function Stores() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const { data, error, loading, reload } = useLoad(() => get(supabase.from('branches').select(`id, ${FIELDS.join(', ')}, is_main, is_warehouse, archived_at`).eq('tenant_id', staff.tenant_id).order('is_warehouse').order('created_at')), [staff.tenant_id])
  if (loading) return <Loading />
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({ country: 'Nigeria' })}>Add store</Button>}>Stock is received into the warehouse and moved to a store with a transfer.</PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={data || []} onRow={setEditing} empty="No stores." columns={[
        { label: 'Name', get: (s) => s.name }, { label: 'Address', get: (s) => [s.address, s.city, s.state].filter(Boolean).join(', ') || '—' }, { label: 'Phone', get: (s) => s.phone || '—' },
        { label: '', get: (s) => (s.archived_at ? <Badge>Closed</Badge> : s.is_warehouse ? <Badge tone="info">Warehouse</Badge> : '') },
      ]} />
      {editing && <StoreForm store={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
    </div>
  )
}
function StoreForm({ store, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState(Object.fromEntries(FIELDS.map((k) => [k, store[k] || ''])))
  const field = (k, label, p) => <Field label={label}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...p} /></Field>
  async function submit(e) {
    e.preventDefault()
    const row = Object.fromEntries(FIELDS.map((k) => [k, f[k].trim() || null]))
    if (await save(() => (store.id ? updateRow('branches', store.id, row) : get(supabase.from('branches').insert({ ...row, tenant_id: staff.tenant_id, is_main: false, is_warehouse: false }))))) onDone()
  }
  const archive = async () => { if ((store.archived_at || window.confirm(`Close ${store.name}? Its history stays.`)) && await save(() => rpc('archive_record', { p_kind: 'branches', p_id: store.id, p_restore: !!store.archived_at }))) onDone() }
  return (
    <Modal title={store.id ? 'Edit store' : 'Add store'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        {field('name', 'Name', { required: true })}{field('address', 'Address')}
        <div className="grid grid-cols-2 gap-4">{field('city', 'City')}{field('state', 'State')}{field('phone', 'Phone', { type: 'tel' })}{field('country', 'Country')}</div>
        {field('description', 'Note', { placeholder: 'Optional' })}
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save store" onCancel={onClose} />
        {store.id && !store.is_warehouse && <button type="button" disabled={busy} onClick={archive} className="text-[13px] text-left text-[var(--danger)]">{store.archived_at ? 'Open this store again' : 'Close this store'}</button>}
      </form>
    </Modal>
  )
}
