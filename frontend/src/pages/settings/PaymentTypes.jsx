import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { getSettings, patchSettings, updateRow } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Loading, PageIntro, Toggle, useLoad, useSave } from '@/components/ui/Kit'

const nice = (t) => (t === 'pos' ? 'POS' : t[0].toUpperCase() + t.slice(1))

export default function PaymentTypes() {
  const { staff } = useAuth()
  const [name, setName] = useState('')
  const { busy, error: saveError, save, setError } = useSave()
  const { data, error, loading, reload } = useLoad(() => getSettings(staff.tenant_id), [staff.tenant_id])
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const types = data.payment_types; const auto = data.settings.auto_confirm || []
  const act = async (fn) => { const ok = await save(fn); if (ok) await reload(); return ok }
  async function add(e) {
    e.preventDefault()
    const v = name.trim().toLowerCase()
    if (!v || types.includes(v)) return
    if (v === 'loyalty') { setError('Points are added by themselves. Choose another name.'); return }
    if (await act(() => updateRow('tenants', staff.tenant_id, { payment_types: [...types, v] }))) setName('')
  }
  return (
    <div className="max-w-[640px]">
      <PageIntro>How customers pay you. A payment waits for someone with the Money right to confirm it, unless you let that type count straight away. Cash is usually safe to count straight away. For transfers, check your bank first.</PageIntro>
      <ErrorText>{saveError || error}</ErrorText>
      <DataTable rows={types.map((t) => ({ id: t }))} empty="No payment types." columns={[
        { label: 'Type', get: (t) => nice(t.id) },
        { label: 'Counts straight away', get: (t) => <Toggle label={`${nice(t.id)} counts straight away`} disabled={busy} checked={auto.includes(t.id)} onChange={(v) => act(() => patchSettings(staff.tenant_id, { auto_confirm: v ? [...auto, t.id] : auto.filter((x) => x !== t.id) }))} /> },
        { label: '', right: true, get: (t) => types.length > 1 && <button disabled={busy} className="text-[13px] text-[var(--danger)] font-sans" onClick={() => act(async () => { await updateRow('tenants', staff.tenant_id, { payment_types: types.filter((x) => x !== t.id) }); if (auto.includes(t.id)) await patchSettings(staff.tenant_id, { auto_confirm: auto.filter((x) => x !== t.id) }) })}>Remove</button> },
      ]} />
      <form onSubmit={add} className="flex gap-2 mt-4 max-w-[380px]"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Another way to pay" aria-label="New payment type" /><Button type="submit" disabled={busy || !name.trim()}>Add</Button></form>
    </div>
  )
}
