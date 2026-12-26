import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { longDay } from '@/lib/format'
import { hour } from '@/pages/staff/Timetable'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ErrorText, Heading, Loading, Muted, Panel, useLoad, useSave } from '@/components/ui/Kit'

const Line = ({ s, children }) => <Panel className="p-4 flex justify-between items-center gap-3"><div><div className="text-[14.5px] font-semibold">{longDay(s.day)}</div><div className="text-[14px]">{hour(s.starts)} to {hour(s.ends)}</div><Muted className="block">{[s.job, s.store, s.note, s.of && `${s.of} needs cover`].filter(Boolean).join(', ')}</Muted></div>{children}</Panel>
export function MyRoster() {
  const { staff } = useAuth()
  const { data, error, reload } = useLoad(() => rpc('my_roster', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const { busy, error: bad, save } = useSave()
  const act = async (fn) => { await save(fn); reload() }
  if (!data) return error ? <ErrorText>{error}</ErrorText> : <Loading />
  return (
    <section className="mb-7"><Heading>Your timetable</Heading><ErrorText>{bad}</ErrorText>
      {!data.mine.length && <Muted className="block mb-3">No shifts planned for you yet.</Muted>}
      <div className="grid gap-2">{data.mine.map((s) => <Line key={s.id} s={s}><div className="text-right shrink-0">{s.wants_cover && <Badge tone="warning">Asking for cover</Badge>}<button type="button" disabled={busy} className="block ml-auto mt-1 text-[13px] text-[var(--violet)]" onClick={() => act(() => rpc('want_cover', { p_id: s.id, p_on: !s.wants_cover }))}>{s.wants_cover ? 'I can come after all' : 'I cannot come'}</button></div></Line>)}</div>
      {data.free.length > 0 && <div className="mt-6"><Heading>Shifts you can take</Heading><div className="grid gap-2">{data.free.map((s) => <Line key={s.id} s={s}><Button size="sm" variant="primary" disabled={busy} onClick={() => window.confirm(`Work on ${longDay(s.day)}, ${hour(s.starts)} to ${hour(s.ends)}?`) && act(() => rpc('take_shift', { p_id: s.id }))}>Take it</Button></Line>)}</div></div>}
    </section>
  )
}
