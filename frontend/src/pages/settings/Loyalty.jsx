import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, patchSettings, updateRow } from '@/lib/api'
import { naira } from '@/lib/format'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Loading, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function Loyalty() {
  const { staff } = useAuth()
  const { data, error, loading } = useLoad(() => get(supabase.from('tenants').select('loyalty_points_percentage, settings').eq('id', staff.tenant_id).single()), [staff.tenant_id])
  if (loading) return <Loading />
  return data ? <Form data={data} tenantId={staff.tenant_id} /> : <ErrorText>{error}</ErrorText>
}
function Form({ data, tenantId }) {
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [pct, setPct] = useState(data.loyalty_points_percentage ?? 1)
  const [value, setValue] = useState(data.settings?.loyalty_point_value ?? 1)
  async function submit(e) {
    e.preventDefault()
    setSaved(await save(async () => { await updateRow('tenants', tenantId, { loyalty_points_percentage: Number(pct) || 0 }); await patchSettings(tenantId, { loyalty_point_value: Number(value) || 0 }) }))
  }
  return (
    <form onSubmit={submit} className="max-w-[460px] grid gap-4">
      <PageIntro>Customers earn points when a sale is attached to their name, and can spend them at the till.</PageIntro>
      <Field label="Points for every ₦100 spent"><Input type="number" step="0.1" min="0" max="100" value={pct} onChange={(e) => { setPct(e.target.value); setSaved(false) }} required /></Field>
      <Field label="What one point is worth (₦)"><Input type="number" step="0.01" min="0" value={value} onChange={(e) => { setValue(e.target.value); setSaved(false) }} required /></Field>
      <p className="text-[13px] text-[var(--ink-text-muted)]">A customer who spends ₦10,000 earns {Math.round(100 * Number(pct)) } points, worth {naira(100 * Number(pct) * Number(value))}. Use 0 points to turn this off.</p>
      <div><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText><SaveBar busy={busy} label="Save changes" /></div>
    </form>
  )
}
