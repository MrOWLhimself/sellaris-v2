import { useState } from 'react'
import { rpc } from '@/lib/api'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Loading, PageIntro, Panel, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

export default function PlatformSettings() {
  const { data, error, loading } = useLoad(() => rpc('admin_settings'), [])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  return <><PageIntro title="Settings">These apply to every business on Sellaris.</PageIntro><Form initial={data} /></>
}

function Form({ initial }) {
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [open, setOpen] = useState(initial.signups_open)
  const [notice, setNotice] = useState(initial.notice || '')
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setSaved(await save(() => rpc('admin_save_settings', { p_notice: notice, p_signups_open: open }))) }}>
      <Panel className="p-5 max-w-[640px]">
        <ToggleRow title="Take new businesses" desc="Off: nobody new can start a business. Existing businesses and invited staff are not affected." checked={open} onChange={(v) => { setOpen(v); setSaved(false) }} />
        <Field className="mt-4" label="Message to every business" hint="Shows at the top of the app for all staff. Leave it empty to show nothing."><Input value={notice} maxLength={200} onChange={(e) => { setNotice(e.target.value); setSaved(false) }} /></Field>
        <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText></div><SaveBar busy={busy} label="Save settings" />
      </Panel>
    </form>
  )
}
