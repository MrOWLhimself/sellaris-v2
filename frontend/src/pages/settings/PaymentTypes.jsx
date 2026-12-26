import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { getSettings, patchSettings, rpc, updateRow } from '@/lib/api'
import { shopPay } from '@/lib/billing'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Muted, PageIntro, SaveBar, Toggle, useLoad, useSave } from '@/components/ui/Kit'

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
    if (['loyalty', 'wallet', 'online', 'gift card'].includes(v)) { setError('Sellaris adds that one by itself. Choose another name.'); return }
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
      <BankForm settings={data.settings} onDone={reload} />
      <PayoutAccount />
    </div>
  )
}

function BankForm({ settings, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ bank: '', number: '', name: '', ...settings.bank_transfer })
  const [saved, setSaved] = useState(false)
  const on = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setSaved(false) }
  return (
    <form className="mt-9" onSubmit={async (e) => { e.preventDefault(); if (await save(() => patchSettings(staff.tenant_id, { bank_transfer: f }))) { setSaved(true); onDone() } }}>
      <Heading>Your account for transfers</Heading>
      <p className="text-[13px] text-[var(--ink-text-muted)] mb-3">Shown to cashiers at the till and to online customers, so nobody has to type it out.</p>
      <div className="grid sm:grid-cols-3 gap-3"><Field label="Bank"><Input value={f.bank} onChange={on('bank')} /></Field><Field label="Account number"><Input value={f.number} onChange={on('number')} inputMode="numeric" pattern="[0-9]{10}" title="Ten digits" /></Field><Field label="Name on the account"><Input value={f.name} onChange={on('name')} /></Field></div>
      <ErrorText>{error}</ErrorText><SaveBar busy={busy} label={saved ? 'Saved' : 'Save'} />
    </form>
  )
}

// The bank account that receives money customers pay by QR, link or online order.
function PayoutAccount() {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const { data, loading, reload } = useLoad(async () => {
    const [account, service] = await Promise.all([rpc('pay_account', { p_tenant_id: staff.tenant_id }), shopPay({ action: 'ready' }).catch(() => ({ ready: false }))])
    const banks = service.ready ? (await shopPay({ action: 'banks' }).catch(() => ({ banks: [] }))).banks : []
    return { account, ready: service.ready, banks }
  }, [staff.tenant_id])
  const [f, setF] = useState({ bank: '', number: '' })
  const [name, setName] = useState(null)
  const [changing, setChanging] = useState(false)
  const [done, setDone] = useState(null)
  if (loading || !data) return null
  async function submit(e) {
    e.preventDefault()
    await save(async () => {
      const r = await shopPay({ action: 'account', tenant_id: staff.tenant_id, ...f, confirm: !!name })
      if (r.saved) { setDone('Saved. You can now take payments by QR and link.'); setName(null); setChanging(false); reload() } else setName(r.account_name)
    })
  }
  return (
    <section className="mt-9">
      <Heading>Payments by QR and link</Heading>
      <p className="text-[13px] text-[var(--ink-text-muted)] mb-3">Customers scan a code and pay by card, transfer or USSD through Paystack. The money goes straight to your bank, less Paystack’s charge, and the sale is marked as paid by itself.</p>
      <GoodText>{done}</GoodText><ErrorText>{error}</ErrorText>
      {data.account && !changing ? <p className="text-[13.5px]">Paid into {data.account.bank_name}, account ending {data.account.last4}, {data.account.account_name}. {data.ready && <button className="text-[var(--violet)]" onClick={() => setChanging(true)}>Change</button>}</p>
        : !data.ready ? <Muted>Sellaris has not switched this on yet.</Muted> : (
          <form onSubmit={submit} className="p-4 bg-[var(--surface-2)] rounded-[var(--radius)] grid sm:grid-cols-2 gap-3">
            <Field label="Bank"><Select value={f.bank} onChange={(e) => { setF({ ...f, bank: e.target.value }); setName(null) }} required><option value="">Choose…</option>{data.banks.map((b) => <option key={b.code + b.name} value={b.code}>{b.name}</option>)}</Select></Field>
            <Field label="Account number"><Input value={f.number} onChange={(e) => { setF({ ...f, number: e.target.value }); setName(null) }} inputMode="numeric" pattern="[0-9]{10}" title="Ten digits" required /></Field>
            {name && <p className="sm:col-span-2 text-[13.5px]">This account belongs to <span className="font-medium">{name}</span>. Is that right?</p>}
            <div className="sm:col-span-2 -mt-3"><SaveBar busy={busy} label={name ? 'Yes, use this account' : 'Check account'} busyLabel="Checking…" /></div>
          </form>)}
    </section>
  )
}
