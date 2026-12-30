import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { patchSettings, rpc } from '@/lib/api'
import { Panel, useLoad, useSave } from '@/components/ui/Kit'

// The owner's first day. Each line ticks itself once the thing is really done.
export function FirstSteps() {
  const { staff } = useAuth()
  const { busy, save } = useSave()
  const { data: d, reload } = useLoad(() => rpc('first_steps', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (!d) return null
  const till = staff.enabledModules.includes('pos')
  const steps = [
    ...(d.hotel ? [[d.hotel.on, d.hotel.on ? 'HotelPass is connected' : 'Install HotelPass', 'Set up your rooms, photos and prices there. The front desk is free, and it stays connected to Sellaris.', '/hotel-setup', 'Set up the hotel'],
      [d.hotel.on && d.hotel.live && d.hotel.types > 0, d.hotel.live ? 'Guests can book online' : 'Open for bookings', 'Add your rooms, then press Go live on HotelPass.', '/hotel-setup', 'See what is left']] : []),
    [d.items > 0, d.items > 0 ? `${d.items} ${d.items === 1 ? 'item' : 'items'} added` : 'Add what you sell', 'So the till has something to sell.', d.items > 0 ? '/inventory' : '/welcome', 'Add items'],
    [d.sale, d.sale ? 'First sale made' : 'Make your first sale', till ? 'Sell one thing at the till, even a small one. You can void it after.' : 'Send a quotation, then turn it into an invoice.', till ? '/pos' : '/quotes', till ? 'Open the till' : 'Make a quotation'],
    [d.staff, d.staff ? 'Your team is invited' : 'Invite your staff', 'Each person gets their own login, so you know who sold what.', '/staff', 'Invite someone'],
    [d.shared, d.shared ? 'Your QR code is out there' : 'Share your QR code', 'Put your page online, then print the code for your counter.', '/website', 'Get the code'],
  ]
  const left = steps.filter(([ok]) => !ok).length; const next = steps.findIndex(([ok]) => !ok)
  const hide = async () => { if (await save(() => patchSettings(staff.tenant_id, { first_steps: { on: false } }))) reload() }
  return (
    <Panel className="p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 mb-4"><h2 className="font-display text-[25px] font-semibold leading-tight">{left ? 'Your first day' : 'You are ready'}</h2><button type="button" disabled={busy} className="text-[14px] font-semibold text-[var(--brand)]" onClick={hide}>{left ? 'Hide this list' : 'Done, hide this'}</button></div>
      <ol className={`grid ${steps.length > 4 ? 'md:grid-cols-3 md:gap-y-7' : 'md:grid-cols-4'} gap-x-6`}>{steps.map(([ok, title, why, to, go], i) => (
        <li key={i} className="flex md:flex-col gap-3.5 md:gap-3 py-3.5 md:py-0 max-md:border-t max-md:border-[var(--line)] max-md:first:border-0">
          <span className={`w-9 h-9 shrink-0 rounded-full grid place-items-center text-[15px] font-semibold ${ok ? 'bg-[var(--brand)] text-white' : i === next ? 'border-2 border-[var(--brand)] text-[var(--brand)]' : 'border-2 border-[var(--line-strong)] text-[var(--ink-text-muted)]'}`}>{ok ? <Check size={18} strokeWidth={3} aria-label="Done" /> : i + 1}</span>
          <div className="text-[14.5px]"><h3 className={`text-[16px] font-semibold leading-snug ${ok ? 'text-[var(--ink-text-muted)]' : ''}`}>{title}</h3>{!ok && <><p className="text-[var(--ink-text-muted)] mt-1 mb-2">{why}</p><Link to={to} className="font-semibold text-[var(--brand)]">{go}</Link></>}</div></li>))}</ol>
    </Panel>
  )
}
// Called when the owner copies, prints or sends their code. The list ticks itself.
export const markShared = (tenantId) => patchSettings(tenantId, { first_steps: { on: true, shared: true } })
