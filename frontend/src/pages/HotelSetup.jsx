import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { BedDouble, Check, Martini } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { openHotelPass } from '@/lib/hotel'
import { Button } from '@/components/ui/Button'
import { ErrorText, Loading, useLoad, useSave } from '@/components/ui/Kit'
import { SetupPage } from '@/components/layout/SetupPage'

// Step 3 for hotels: the rooms, photos and prices are set up on HotelPass and stay connected to Sellaris.
export default function HotelSetup() {
  const { staff, refreshStaff } = useAuth()
  const { availableBranches: stores, activeBranchId } = useBranch()
  const navigate = useNavigate()
  const { busy, error: bad, save } = useSave()
  const { data: d, error, loading, reload } = useLoad(() => rpc('addons', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const h = d?.hotel; const on = h?.status === 'on'; const s = d?.steps || {}
  const finished = on && s.types > 0 && s.photo && s.live
  // The hotel is set up in another page or on another phone, so look again until everything is done.
  useEffect(() => {
    if (!h || finished) return
    const look = () => { if (document.visibilityState === 'visible') reload() }
    const t = setInterval(look, 4000); document.addEventListener('visibilitychange', look)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look) }
  }, [h, finished, reload])
  const listed = staff.enabledModules.includes('hotelpass')
  useEffect(() => { if (on && !listed) refreshStaff() }, [on, listed, refreshStaff])

  const connect = async () => { if (await openHotelPass(staff.tenant_id, activeBranchId || stores[0]?.id, save)) reload() }
  const next = () => navigate('/welcome')
  const edit = (tab) => d?.edit && `${d.edit}?tab=${tab}`
  const steps = [
    [on, on ? `${h.name} is connected` : 'Open HotelPass and add your hotel', on ? 'It stays connected until you switch it off.' : 'Sign in with TicketPass or make an account, type the hotel’s name, then agree.', null],
    [s.types > 0, s.types > 0 ? `${s.types} ${s.types === 1 ? 'kind of room' : 'kinds of room'} added` : 'Add your rooms and prices', 'Room numbers too, so reception can give them out.', 'rooms', 'Add rooms'],
    [s.photo, s.photo ? 'Photos added' : 'Add photos and hotel details', 'Address, facilities, check-in time and house rules.', 'details', 'Add details'],
    [s.live, s.live ? 'Guests can book online' : 'Press Go live', 'Guests can then find and book the hotel on TicketPass.', 'overview', 'Go live'],
  ]
  const at = steps.findIndex(([ok]) => !ok)
  return (
    <SetupPage at={3} of={4} narrow title={on ? 'Your hotel is connected' : 'Now your rooms'} intro={on ? 'Whatever you add or change on HotelPass shows here by itself.' : 'Reception works on HotelPass, our front desk app. It is free. Set the hotel up there once and it stays connected to Sellaris.'}>
      {loading && !d ? <Loading /> : !d ? <ErrorText>{error}</ErrorText> : <>
        {!on && <div className="grid sm:grid-cols-2 gap-4 mb-10 text-[15px]">{[[BedDouble, 'On HotelPass', 'Rooms, photos, prices, bookings, check in and check out, housekeeping.'], [Martini, 'On Sellaris', 'Bar, kitchen, stock, staff and all the money. Food can be put on a guest’s room.']].map(([Icon, t, x]) => <div key={t} className="rounded-[22px] bg-[var(--surface-3)] p-5"><Icon size={26} className="text-[var(--brand)]" /><h2 className="font-display text-[20px] font-semibold mt-3">{t}</h2><p className="mt-1 leading-relaxed">{x}</p></div>)}</div>}
        <ol>{steps.map(([ok, title, why, tab, go], i) => (
          <li key={i} className="flex gap-4 py-5 border-t border-[var(--line)] first:border-0 first:pt-0">
            <span className={`w-10 h-10 shrink-0 rounded-full grid place-items-center text-[16px] font-semibold ${ok ? 'bg-[var(--brand)] text-white' : i === at ? 'border-2 border-[var(--brand)] text-[var(--brand)]' : 'border-2 border-[var(--line-strong)] text-[var(--ink-text-muted)]'}`}>{ok ? <Check size={20} strokeWidth={3} aria-label="Done" /> : i + 1}</span>
            <div className="min-w-0 flex-1 pt-1.5"><h2 className="text-[18px] font-semibold leading-snug">{title}</h2>{!ok && <p className="text-[15px] text-[var(--ink-text-muted)] mt-1">{why}</p>}
              {i === 0 && !on && (d.owner ? <div className="mt-4"><ErrorText>{bad}</ErrorText><Button variant="primary" size="lg" disabled={busy || d.own_rooms > 0} onClick={connect}>{busy ? 'Opening…' : h ? 'Open HotelPass again' : 'Open HotelPass'}</Button>
                {h?.status === 'waiting' && <p role="status" className="text-[15px] mt-3">Finish on the HotelPass page. This one changes by itself when you are connected.</p>}{h?.status === 'expired' && <p className="text-[15px] mt-3">That link has expired. Open HotelPass again.</p>}
                {d.own_rooms > 0 && <p className="text-[15px] mt-3">You still have guests or bookings in the Sellaris rooms tool. Finish them first, so no room is sold twice.</p>}</div> : <p className="text-[15px] mt-3">Only the owner can do this.</p>)}
              {on && !ok && tab && edit(tab) && <a className="inline-block mt-2 text-[15px] font-semibold text-[var(--brand)]" href={edit(tab)} target="_blank" rel="noreferrer">{go}</a>}
            </div></li>))}</ol>
        <div className="flex flex-wrap items-center gap-4 mt-6 pt-7 border-t border-[var(--line)]"><Button variant={on ? 'primary' : 'secondary'} size="lg" onClick={next}>{on ? 'Next, your bar and kitchen' : 'Do this later'}</Button>{!on && <p className="text-[15px] text-[var(--ink-text-muted)]">We keep a reminder on your dashboard.</p>}</div>
      </>}
    </SetupPage>
  )
}
