import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { naira } from '@/lib/format'
import { Input, Select } from '@/components/ui/Input'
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
export function RoomPicker({ orderId, amount, title = 'Put on a room', charge, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [id, setId] = useState('')
  const { data, loading } = useLoad(() => rpc('room_guests', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const rows = data || []
  const [q, setQ] = useState('')
  const now = rows.find((s) => s.id === id)
  const shown = rows.filter((s) => `${s.room} ${s.name}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Modal title={title} onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); if (await save(() => (charge ? charge(id) : rpc('room_charge', { p_order_id: orderId, p_stay_id: id })))) onDone(`room ${now.room}`) }}>
      {!loading && !rows.length ? <Muted>No guest is checked in right now.</Muted> : <>{rows.length > 8 && <Input className="mb-3" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a room" placeholder="Room number or name" />}
        <div role="radiogroup" aria-label="Room" className="grid gap-2 max-h-[46dvh] overflow-y-auto">{shown.map((s) => <button key={s.id} type="button" role="radio" aria-checked={id === s.id} onClick={() => setId(s.id)} className={`flex items-baseline gap-4 px-4 py-3 text-left rounded-[var(--radius)] border ${id === s.id ? 'border-[var(--brand)] bg-[var(--surface-2)]' : 'border-[var(--line-strong)]'}`}><span className="text-[19px] font-semibold min-w-[52px]">{s.room}</span><span className="text-[15px]">{s.name}</span></button>)}</div>
        {now && <p className="text-[14.5px] mt-4">Ask the guest’s name before you charge the room.</p>}</>}
      <div className="mt-3"><ErrorText>{error}</ErrorText></div><SaveBar busy={busy} disabled={!now} label={now ? `Charge ${amount ? `${naira(amount)} to ` : ''}room ${now.room}` : 'Choose the room'} onCancel={onClose} /></form></Modal>
  )
}
