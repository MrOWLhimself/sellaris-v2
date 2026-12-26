import { useState } from 'react'
import { rpc } from '@/lib/api'
import { fmtDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Muted, useSave } from '@/components/ui/Kit'
import { Scanner, canScan } from '@/components/Scanner'

// The serial numbers of the pieces sold on one receipt line.
export function SerialLine({ line, canAdd, onSaved }) {
  const { busy, error, save } = useSave()
  const [text, setText] = useState('')
  const [scan, setScan] = useState(false)
  const missing = Number(line.qty) - Number(line.returned || 0) - line.serials.length
  const add = (s) => save(async () => { onSaved(await rpc('attach_serials', { p_order_item_id: line.id, p_serials: [s] })); setText('') })
  return (
    <span className="block mt-1">
      {line.serials.map((s) => <Muted key={s.serial} className="block">Serial {s.serial}{s.warranty_until ? `, warranty until ${fmtDate(s.warranty_until)}` : ''}</Muted>)}
      {canAdd && missing > 0 && <form className="mt-2 grid gap-1" onSubmit={(e) => { e.preventDefault(); if (text.trim()) add(text.trim()) }}>
        <span className="text-[12.5px] text-[var(--warning)]">{missing === 1 ? 'Serial number missing' : `${missing} serial numbers missing`}</span>
        <span className="flex gap-1.5"><Input className="h-9 w-[170px]" aria-label={`Serial number for ${line.name}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Serial or IMEI" /><Button size="sm" type="submit" disabled={busy}>Add</Button>{canScan() && <Button size="sm" type="button" onClick={() => setScan(true)}>Scan</Button>}</span>
        <ErrorText>{error}</ErrorText></form>}
      {scan && <Scanner title="Scan the serial number" onClose={() => setScan(false)} onCode={(c) => { setScan(false); add(c) }} />}
    </span>
  )
}
