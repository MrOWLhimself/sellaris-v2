import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Field, Modal } from '@/components/ui/Kit'
import { today } from '@/lib/format'

// Who the medicine is for and who wrote the prescription. Kept with the sale.
export function PrescriptionDialog({ value, items, customer, phone, onSave, onClose }) {
  const [f, setF] = useState(() => ({ patient: customer?.name || '', phone: customer?.phone || phone || '', prescriber: '', facility: '', written_on: today(), note: '', ...value, directions: { ...Object.fromEntries(items.map((i) => [i.id, i.directions || ''])), ...value?.directions } }))
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title="Prescription" onClose={onClose} wide>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, patient: f.patient.trim(), prescriber: f.prescriber.trim() }) }}>
        <p className="text-[14.5px]">{items.length === 1 ? `${items[0].name} needs a prescription.` : 'Some of these medicines need a prescription.'} Check it, then write it down here.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Patient"><Input value={f.patient} onChange={on('patient')} minLength={2} maxLength={80} required /></Field><Field label="Patient’s phone"><Input type="tel" value={f.phone} onChange={on('phone')} maxLength={20} placeholder="Optional" /></Field>
          <Field label="Written by"><Input value={f.prescriber} onChange={on('prescriber')} minLength={2} maxLength={80} required placeholder="e.g. Dr Amina Bello" /></Field><Field label="Hospital or clinic"><Input value={f.facility} onChange={on('facility')} maxLength={120} placeholder="Optional" /></Field>
          <Field label="Date on it"><Input type="date" max={today()} value={f.written_on} onChange={on('written_on')} /></Field><Field label="Note"><Input value={f.note} onChange={on('note')} maxLength={500} placeholder="Optional" /></Field>
        </div>
        {items.map((i) => <Field key={i.id} label={`How to take ${i.name}`}><Textarea rows={2} maxLength={300} value={f.directions[i.id]} onChange={(e) => setF({ ...f, directions: { ...f.directions, [i.id]: e.target.value } })} placeholder="e.g. Take 1 tablet twice a day after food" /></Field>)}
        <Button type="submit" variant="primary" size="lg" className="w-full">Save and continue</Button>
      </form>
    </Modal>)
}
