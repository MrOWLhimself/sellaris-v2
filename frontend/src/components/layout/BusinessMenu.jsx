import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronsUpDown, LayoutGrid, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { rpc } from '@/lib/api'
import { isNetworkError } from '@/lib/errors'
import { isOwner } from '@/lib/permissions'
import { Button } from '@/components/ui/Button'
import { ErrorText, useSave } from '@/components/ui/Kit'
import { TradeArt } from '@/lib/trades'

// Opens another business of this login, and says so when it cannot.
export function useSwitch() {
  const { switchBusiness } = useAuth()
  const [going, setGoing] = useState(null)
  const [error, setError] = useState(null)
  const go = async (id, to) => {
    setError(null)
    if (!navigator.onLine) { setError('You need the internet to open another business.'); return }
    setGoing(id)
    try { await switchBusiness(id, to) } catch (e) { setError(isNetworkError(e) ? 'You need the internet to open another business.' : e.message); setGoing(null) }
  }
  return { go, going, error }
}

export const TradeTile = ({ type, className = 'w-9 h-9' }) => <span style={{ '--tile': '#E4EFEC' }} className={`${className} shrink-0 rounded-[10px] bg-[var(--tile)] grid place-items-center`}><TradeArt type={type} className="w-[78%] h-[78%]" /></span>

// The name of the business on screen. With more than one, or for an owner, it opens a list.
export function BusinessMenu() {
  const { staff } = useAuth()
  const navigate = useNavigate()
  const { go, going, error } = useSwitch()
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const list = staff.businesses || []
  const many = list.length > 1; const boss = isOwner(staff)
  useEffect(() => {
    if (!open) return
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  const name = <><TradeTile type={staff.businessType} /><span className="min-w-0 flex-1 text-left"><span className="block text-[15px] font-semibold leading-tight truncate">{staff.businessName}</span>{many && <span className="block text-[13px] text-[var(--ink-text-muted)] truncate">{list.length} businesses</span>}</span></>
  if (!many && !boss) return <div className="flex items-center gap-2.5 px-1 mb-4">{name}</div>
  const row = 'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-left hover:bg-white/8 disabled:opacity-60'
  const open2 = (to) => { setOpen(false); navigate(to) }
  return (
    <div ref={box} className="mb-4">
      <button type="button" aria-expanded={open} aria-label={`${staff.businessName}. Change business`} onClick={() => setOpen(!open)} className="w-full flex items-center gap-2.5 p-2 rounded-[var(--radius)] border border-[var(--line)] bg-white/5 hover:bg-white/10">{name}<ChevronsUpDown size={17} className="shrink-0 text-[var(--ink-text-muted)]" /></button>
      {open && (
        <div className="mt-1.5 p-1.5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface-2)]">
          {many && <ul>{list.map((b) => <li key={b.id}><button type="button" disabled={!!going} aria-current={b.id === staff.tenant_id || undefined} className={row} onClick={() => (b.id === staff.tenant_id ? setOpen(false) : go(b.id))}>
            <TradeTile type={b.type} className="w-8 h-8" /><span className="min-w-0 flex-1"><span className="block text-[14.5px] font-medium truncate">{b.name}</span><span className="block text-[13px] text-[var(--ink-text-muted)]">{going === b.id ? 'Opening…' : b.role}</span></span>{b.id === staff.tenant_id && <Check size={17} className="shrink-0 text-[#6EE7A0]" />}</button></li>)}</ul>}
          {error && <p role="alert" className="text-[13.5px] text-[#FFB9BE] px-2.5 py-2">{error}</p>}
          <div className={many ? 'mt-1.5 pt-1.5 border-t border-[var(--line)]' : ''}>
            {many && list.some((b) => b.money) && <button type="button" className={`${row} h-11 text-[14.5px] font-medium`} onClick={() => open2('/businesses')}><LayoutGrid size={18} className="mx-1.5" />All businesses today</button>}
            {boss && <button type="button" className={`${row} h-11 text-[14.5px] font-medium`} onClick={() => open2('/businesses/new')}><Plus size={18} className="mx-1.5" />Add another business</button>}
          </div>
        </div>
      )}
    </div>
  )
}

// Someone else's business asked this person to work there too. They answer it themselves.
export function Invites() {
  const { staff, switchBusiness } = useAuth()
  const [invites, setInvites] = useState([])
  const { busy, error, save } = useSave()
  useEffect(() => {
    let live = true
    supabase.rpc('my_businesses').then(({ data }) => { if (live) setInvites(data?.invites || []) })
    return () => { live = false }
  }, [staff.id])
  const answer = (i, yes) => save(async () => {
    const tenant = await rpc('answer_invitation', { p_id: i.id, p_yes: yes })
    setInvites((all) => all.filter((x) => x.id !== i.id))
    if (yes) await switchBusiness(tenant)
  })
  return invites.map((i) => (
    <div key={i.id} role="status" className="no-print bg-[var(--info-bg)] text-[var(--info)] text-[14.5px] px-4 md:px-8 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="min-w-0">{i.name} has invited you to work there{i.role ? ` as ${i.role}` : ''}. You keep this login and can move between the two.</span>
      <span className="flex gap-2"><Button size="sm" variant="primary" disabled={busy} onClick={() => answer(i, true)}>Join and open it</Button><Button size="sm" disabled={busy} onClick={() => window.confirm(`Say no to ${i.name}?`) && answer(i, false)}>No, thanks</Button></span>
      <ErrorText>{error}</ErrorText>
    </div>
  ))
}
