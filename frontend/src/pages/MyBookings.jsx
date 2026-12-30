import { useAuth } from '@/context/AuthContext'
import { useLive } from '@/context/FloorContext'
import { rpc } from '@/lib/api'
import { dayIn, longDay, today } from '@/lib/format'
import { MyVisits } from '@/components/MyVisits'
import { Earned } from '@/pages/tools/Appointments'
import { ErrorText, Heading, Loading, Muted, Panel } from '@/components/ui/Kit'

// The first screen of a stylist, barber or therapist: their own day, then what is coming.
export default function MyBookings() {
  const { staff } = useAuth()
  const { data, error, loading, reload } = useLive(() => rpc('my_visits', { p_tenant_id: staff.tenant_id }), [staff.tenant_id], `visits-${staff.id}`)
  if (loading) return <Loading />
  const days = [...new Set((data || []).map((v) => dayIn(v.starts_at)))].filter((d) => d !== today())
  const now = (data || []).filter((v) => dayIn(v.starts_at) === today()); const left = now.filter((v) => v.status !== 'done').length
  return (
    <div className="max-w-[760px]">
      <h1 className="font-display text-[26px] font-semibold">Today</h1>
      <Muted className="block mb-4">{!now.length ? 'No bookings today.' : left ? `${left} still to do` : 'All done for today.'}</Muted>
      <ErrorText>{error}</ErrorText>
      <MyVisits visits={now} reload={reload} />
      {days.map((d) => <section key={d} className="mt-7"><Heading>{longDay(d)}</Heading><MyVisits visits={data.filter((v) => dayIn(v.starts_at) === d)} reload={reload} coming /></section>)}
      {!data?.length && <Panel className="p-5 text-[15px] text-[var(--ink-text-muted)]">When reception books a customer with you, it shows here and your phone tells you.</Panel>}
      <section className="mt-8"><Heading>Your commission</Heading><Earned mine /></section>
    </div>
  )
}
