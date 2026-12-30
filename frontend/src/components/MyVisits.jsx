import { rpc } from '@/lib/api'
import { clock12 } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ErrorText, Muted, Panel, useSave } from '@/components/ui/Kit'

export function MyVisits({ visits, reload, coming }) {
  const { busy, error, save } = useSave()
  const move = async (v, to) => { if (await save(() => rpc('visit_status', { p_id: v.id, p_status: to }))) reload() }
  return (
    <div className="grid gap-2.5"><ErrorText>{error}</ErrorText>{visits.map((v) => (
      <Panel key={v.id} className={`p-4 flex justify-between items-center gap-3 ${v.status === 'done' ? 'opacity-60' : ''}`}>
        <div className="min-w-0"><div className="text-[17px] font-semibold">{clock12(v.starts_at)}, {v.name}</div><Muted className="block text-[14.5px]!">{v.services.map((s) => s.name).join(', ')}</Muted>{v.note && <p className="text-[14.5px] mt-1">“{v.note}”</p>}</div>
        {v.status === 'done' ? <Badge tone="success">Done</Badge> : coming ? null : v.status === 'booked' ? <Button className="shrink-0 h-11" disabled={busy} onClick={() => move(v, 'arrived')}>They are here</Button> : <Button variant="primary" className="shrink-0 h-11" disabled={busy} onClick={() => move(v, 'done')}>Finished</Button>}
      </Panel>
    ))}</div>
  )
}
