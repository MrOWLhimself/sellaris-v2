import { openingSomething } from '@/lib/lock'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble, Mail, Ticket, Vote } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { ErrorText, Field, Loading, Modal, Muted, PageIntro, Panel, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const SOON = [[Ticket, 'Event tickets', 'Sell tickets for your nights and shows, and see the money in your accounts.'], [Vote, 'Voting', 'Run paid or free votes for contests and awards.'], [Mail, 'Invites', 'Send digital invitations and see who is coming.']]

export default function AddOns() {
  const { staff, refreshStaff } = useAuth()
  const { busy, error: bad, save } = useSave()
  const [open, setOpen] = useState(false)
  const { data: d, error, loading, reload } = useLoad(() => rpc('addons', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const h = d?.hotel
  // The owner agrees on HotelPass in another tab, so look again until it is done.
  useEffect(() => { if (h?.status !== 'waiting') return; const t = setInterval(reload, 4000); return () => clearInterval(t) }, [h?.status, reload])
  const listed = staff.enabledModules.includes('hotelpass')
  useEffect(() => { if (d && (h?.status === 'on') !== listed) refreshStaff() }, [d, h?.status, listed, refreshStaff])
  if (loading && !d) return <Loading />
  if (!d) return <ErrorText>{error}</ErrorText>
  const off = async () => { if (window.confirm(`Disconnect ${h.name}?${h.inside ? ` ${h.inside === 1 ? '1 guest is' : `${h.inside} guests are`} in the hotel now, and what they owe for food and drinks will no longer show at the front desk.` : ''} Your records stay.`) && await save(() => rpc('hotel_disconnect', { p_tenant_id: staff.tenant_id }))) { await reload(); refreshStaff() } }
  return (
    <div className="max-w-[820px]">
      <PageIntro>Products from TicketPass that work inside your Sellaris account. Switch on only what you need. There is no second business account to set up.</PageIntro>
      <ErrorText>{bad || error}</ErrorText>
      <Panel className="p-6 mb-4">
        <div className="flex items-start gap-4"><span className="w-11 h-11 shrink-0 grid place-items-center rounded-[var(--radius)] bg-[var(--fill)] text-[var(--on-fill)]"><BedDouble size={22} /></span>
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2.5"><h2 className="font-display text-[21px] font-semibold">Hotel</h2>{h?.status === 'on' && <Badge tone={h.error ? 'warning' : 'success'}>{h.error ? 'Connection problem' : 'Connected'}</Badge>}</div>
            <p className="text-[14.5px] text-[var(--ink-text-muted)] mt-1">Reception works on HotelPass. You see bookings, rooms and money here, and your bar and kitchen can charge a guest’s room.</p>
            {h?.status === 'on' && <><p className="text-[14.5px] mt-4">{h.name}, connected {fmtDate(h.on_at)}. Hotel money goes to {h.store}.</p>{h.error && <p className="text-[14.5px] mt-1 text-[var(--danger)]">{h.error} Since {fmtTime(h.error_since)}. We keep trying, and nothing is lost.</p>}</>}
            {h?.status === 'waiting' && <p role="status" className="text-[14.5px] mt-4">Finish on the HotelPass page that opened. This page changes by itself when it is done.</p>}
            {h?.status === 'expired' && <p className="text-[14.5px] mt-4">The connection was not finished in time. Start again.</p>}
            {d.own_rooms > 0 && !h && <p className="text-[14.5px] mt-4 text-[var(--danger)]">You still have {d.own_rooms === 1 ? '1 guest or booking' : `${d.own_rooms} guests or bookings`} in the Sellaris rooms tool. Finish them first, so that no room is sold twice.</p>}
            {d.owner ? <div className="flex flex-wrap gap-2.5 mt-5">{h?.status === 'on' ? <><Link to="/hotel"><Button variant="primary">Open the hotel</Button></Link><Button disabled={busy} onClick={off}>Disconnect</Button></> : <><Button variant="primary" disabled={d.own_rooms > 0} onClick={() => setOpen(true)}>{h ? 'Start again' : 'Connect HotelPass'}</Button>{h?.status === 'waiting' && <Button disabled={busy} onClick={async () => { if (await save(() => rpc('hotel_disconnect', { p_tenant_id: staff.tenant_id }))) reload() }}>Cancel</Button>}</>}</div> : <Muted className="block mt-4">Only the owner can change this.</Muted>}
          </div></div>
      </Panel>
      <div className="grid md:grid-cols-3 gap-4">{SOON.map(([Icon, title, text]) => <Panel key={title} className="p-5"><Icon size={22} className="text-[var(--ink-text-muted)]" /><h2 className="font-display text-[19px] font-semibold mt-3">{title}</h2><p className="text-[14.5px] text-[var(--ink-text-muted)] mt-1 mb-3">{text}</p><Badge>Coming soon</Badge></Panel>)}</div>
      {open && <Connect onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload() }} />}
    </div>
  )
}

function Connect({ onClose, onDone }) {
  const { staff } = useAuth()
  const { availableBranches: branches, activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const [store, setStore] = useState(activeBranchId || branches[0]?.id || '')
  async function submit(e) {
    e.preventDefault()
    // Opened before waiting, or phones block the new page.
    openingSomething(); const page = window.open('', '_blank')
    const ok = await save(async () => { const url = await rpc('hotel_connect', { p_tenant_id: staff.tenant_id, p_branch_id: store }); if (page) page.location.href = url; else window.location.assign(url) })
    if (ok) onDone(); else page?.close()
  }
  return (
    <Modal title="Connect HotelPass" onClose={onClose}><form onSubmit={submit}>
      <ol className="text-[14.5px] grid gap-2 mb-5 list-decimal pl-5"><li>HotelPass opens in a new page. Sign in with your TicketPass account, or make one.</li><li>Choose your hotel, or add it.</li><li>Agree, and come back here.</li></ol>
      {branches.length > 1 && <Field label="Which store does the hotel belong to?" hint="Money from rooms goes to this store’s accounts."><Select value={store} onChange={(e) => setStore(e.target.value)} required>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
      <p className="text-[14.5px] text-[var(--ink-text-muted)] mt-3">Only you can use the link that opens. It works for one hour.</p>
      <div className="mt-3"><ErrorText>{error}</ErrorText></div><SaveBar busy={busy} label="Open HotelPass" busyLabel="Opening…" onCancel={onClose} />
    </form></Modal>
  )
}
