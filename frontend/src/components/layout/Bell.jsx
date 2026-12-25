import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Bell as BellIcon } from 'lucide-react'
import { rpc } from '@/lib/api'
import { fmtTime } from '@/lib/format'
import { Modal, Muted } from '@/components/ui/Kit'

export function Bell({ tenantId }) {
  const [rows, setRows] = useState([])
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  useEffect(() => {
    let live = true
    const load = () => { if (document.visibilityState === 'visible' && navigator.onLine) rpc('my_notices', { p_tenant_id: tenantId }).then((d) => live && setRows(d)).catch(() => {}) }
    load()
    const t = setInterval(load, 45000)
    document.addEventListener('visibilitychange', load)
    return () => { live = false; clearInterval(t); document.removeEventListener('visibilitychange', load) }
  }, [tenantId])
  const fresh = rows.filter((r) => r.is_new).length
  function show() { setOpen(true); if (fresh) rpc('notices_seen', { p_tenant_id: tenantId }).catch(() => {}) }
  function close() { setOpen(false); setRows((r) => r.map((x) => ({ ...x, is_new: false }))) }
  return (
    <>
      <button onClick={show} aria-label={fresh ? `Alerts, ${fresh} new` : 'Alerts'} className="relative w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 text-white">
        <BellIcon size={18} />{fresh > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4.5 h-4.5 px-1 rounded-full bg-white text-[var(--violet)] text-[11px] font-semibold leading-[18px] text-center">{fresh > 9 ? '9+' : fresh}</span>}
      </button>
      {open && createPortal(
        <Modal title="Alerts" onClose={close}>
          {rows.length === 0 ? <Muted>Nothing to tell you yet.</Muted> : (
            <ul className="divide-y divide-[var(--line)]">{rows.map((r) => (
              <li key={r.id}><button className="w-full text-left py-3 text-[13.5px] flex gap-2.5" onClick={() => { close(); if (r.link) navigate(r.link) }}>
                <span className={`w-2 h-2 mt-1.5 rounded-full shrink-0 ${r.is_new ? 'bg-[var(--violet)]' : ''}`} /><span><span className="whitespace-pre-line">{r.body}</span><Muted className="block mt-0.5">{fmtTime(r.created_at)}</Muted></span></button></li>
            ))}</ul>)}
        </Modal>, document.body)}
    </>
  )
}
