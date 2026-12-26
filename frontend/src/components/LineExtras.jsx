import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { Select } from '@/components/ui/Input'
import { ErrorText, Field, Modal, Muted, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

// Who did this service. Their commission follows from it.
export function DoneBy({ line, onSaved }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const { data } = useLoad(() => get(supabase.from('staff').select('id, name').eq('tenant_id', staff.tenant_id).eq('active', true).eq('takes_bookings', true).order('name')), [staff.tenant_id])
  if (!data?.length) return null
  return <span className="block mt-1.5"><Select className="h-9 w-[190px]" aria-label={`Who did ${line.name}`} disabled={busy} value={line.done_by || ''} onChange={(e) => save(async () => onSaved(await rpc('set_done_by', { p_order_item_id: line.id, p_staff_id: e.target.value || null })))}><option value="">Who did this?</option>{data.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select><ErrorText>{error}</ErrorText></span>
}

// Moves an open sale to the bill of a guest in the hotel.
export function RoomPicker({ orderId, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [id, setId] = useState('')
  const { data, loading } = useLoad(() => get(supabase.from('stays').select('id, name, rooms(name)').eq('tenant_id', staff.tenant_id).eq('status', 'in')), [staff.tenant_id])
  const rows = [...(data || [])].sort((a, b) => a.rooms.name.localeCompare(b.rooms.name, undefined, { numeric: true }))
  const now = rows.find((s) => s.id === id)
  return (
    <Modal title="Put on a room" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('room_charge', { p_order_id: orderId, p_stay_id: id }))) onDone(`room ${now.rooms.name}`) }}>
      {!loading && !rows.length ? <Muted>No guest is checked in right now.</Muted> : <Field label="Guest"><Select value={id} onChange={(e) => setId(e.target.value)} required><option value="">Choose the room…</option>{rows.map((s) => <option key={s.id} value={s.id}>{s.rooms.name}, {s.name}</option>)}</Select></Field>}
      <div className="mt-3"><ErrorText>{error}</ErrorText></div><SaveBar busy={busy} label="Put on this room" onCancel={onClose} /></form></Modal>
  )
}
