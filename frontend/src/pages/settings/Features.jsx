import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { getSettings, patchSettings } from '@/lib/api'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, GoodText, Heading, Loading, SaveBar, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

const FEATURES = [
  ['dining_options', 'Order types', 'Mark a sale as dine in, takeaway or delivery.'],
  ['customer_display', 'Customer screen', 'Adds a button at the till that opens a second window showing the order to the customer.'],
  ['weight_embedded_barcodes', 'Scale barcodes', 'Reads 13-digit labels from a weighing scale: 2, any digit, a 5-digit item code, then the weight in grams. The item’s SKU must be the 5-digit code.'],
]

export default function Features() {
  const { staff } = useAuth()
  const { data, error, loading } = useLoad(() => getSettings(staff.tenant_id), [staff.tenant_id])
  if (loading) return <Loading />
  return data ? <Form settings={data.settings} tenantId={staff.tenant_id} /> : <ErrorText>{error}</ErrorText>
}

function Form({ settings, tenantId }) {
  const { busy, error, save } = useSave()
  const [saved, setSaved] = useState(false)
  const [f, setF] = useState({ till_discount_limit: settings.till_discount_limit ?? 0, ...Object.fromEntries(FEATURES.map(([k]) => [k, !!settings[k]])) })
  const set = (k, v) => { setF({ ...f, [k]: v }); setSaved(false) }
  return (
    <form className="max-w-[560px]" onSubmit={async (e) => { e.preventDefault(); setSaved(await save(() => patchSettings(tenantId, { ...f, till_discount_limit: Number(f.till_discount_limit) || 0 }))) }}>
      <Heading>At the till</Heading>
      {FEATURES.map(([k, title, desc]) => <ToggleRow key={k} title={title} desc={desc} checked={f[k]} onChange={(v) => set(k, v)} />)}
      <Field label="Largest discount sales staff can give (%)" hint="0 means only people with the Money right can give discounts." className="mt-5">
        <Input type="number" min="0" max="100" step="0.5" value={f.till_discount_limit} onChange={(e) => set('till_discount_limit', e.target.value)} />
      </Field>
      <div className="mt-4"><ErrorText>{error}</ErrorText><GoodText>{saved && 'Saved.'}</GoodText></div>
      <SaveBar busy={busy} label="Save changes" />
    </form>
  )
}
