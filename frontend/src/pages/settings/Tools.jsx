import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { TOOLS } from '@/lib/tools'
import { ErrorText, PageIntro, ToggleRow, useSave } from '@/components/ui/Kit'

export default function Tools() {
  const { staff, refreshStaff } = useAuth()
  const { busy, error, save } = useSave()
  const [on, setOn] = useState(staff.enabledModules)
  const flip = (key, yes) => save(async () => { setOn(await rpc('set_tool', { p_tenant_id: staff.tenant_id, p_tool: key, p_on: yes })); await refreshStaff() })
  return (
    <div className="max-w-[640px]">
      <PageIntro>Turn on only what your business needs. Turning a tool off hides it and keeps its records.</PageIntro>
      <ErrorText>{error}</ErrorText>
      {TOOLS.filter(([key]) => key !== 'rooms' || !on.includes('hotelpass')).map(([key, title, desc]) => <ToggleRow key={key} title={title} desc={desc} disabled={busy} checked={on.includes(key)} onChange={(v) => flip(key, v)} />)}
    </div>
  )
}
