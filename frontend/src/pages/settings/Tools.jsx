import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { Link } from 'react-router-dom'
import { TOOLS } from '@/lib/tools'
import { lockedBy } from '@/lib/plans'
import { Badge } from '@/components/ui/Badge'
import { ErrorText, PageIntro, ToggleRow, useSave } from '@/components/ui/Kit'

export default function Tools() {
  const { staff, refreshStaff } = useAuth()
  const { busy, error, save } = useSave()
  const [on, setOn] = useState(staff.chosenModules || staff.enabledModules)
  const flip = (key, yes) => save(async () => { setOn(await rpc('set_tool', { p_tenant_id: staff.tenant_id, p_tool: key, p_on: yes })); await refreshStaff() })
  return (
    <div className="max-w-[640px]">
      <PageIntro>Turn on only what your business needs. Turning a tool off hides it and keeps its records.</PageIntro>
      <ErrorText>{error}</ErrorText>
      {TOOLS.filter(([key]) => key !== 'rooms' || !on.includes('hotelpass')).map(([key, title, desc]) => lockedBy(staff, key) ? <Link key={key} to="/settings/billing" className="flex items-center justify-between gap-4 px-5 py-4 panel mb-2.5"><span><span className="block text-[15px] font-semibold">{title}</span><span className="block text-[13px] text-[var(--ink-text-muted)]">{desc}</span></span><Badge tone="info">{lockedBy(staff, key)} plan</Badge></Link> : <ToggleRow key={key} title={title} desc={desc} disabled={busy} checked={on.includes(key)} onChange={(v) => flip(key, v)} />)}
    </div>
  )
}
