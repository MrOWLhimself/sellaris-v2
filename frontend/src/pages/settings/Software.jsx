import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/format'
import { hasTool } from '@/lib/tools'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, Loading, Modal, Muted, PageIntro, Panel, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { linkButton } from '@/components/ShareLink'

const RIGHTS = [['items', 'Items', 'Names, prices and stock. Never your costs.'], ['sales', 'Sales', 'Every sale and how it was paid.'], ['customers', 'Customers', 'Names and phone numbers. It can add new ones.'], ['bookings', 'Room bookings', 'Free rooms and prices. It can book, and cancel its own bookings.']]
export const API_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/api/v1`
const GUIDE = 'https://sellarisapp.com/developers/'

export default function Software() {
  const { staff } = useAuth()
  const [adding, setAdding] = useState(false)
  const [hook, setHook] = useState(null)
  const [secret, setSecret] = useState(null)
  const { busy, error: bad, save } = useSave()
  const { data, error, loading, reload } = useLoad(() => rpc('api_key_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (loading && !data) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const end = async (k) => { if (window.confirm(`Stop ${k.name}? It loses access at once, and this cannot be undone.`) && await save(() => rpc('api_key_end', { p_id: k.id }))) reload() }
  return (
    <div className="max-w-[820px]">
      <PageIntro action={<Button variant="primary" onClick={() => setAdding(true)}>Connect software</Button>}>Let another company’s software work with Sellaris, such as TicketPass, your website or your accountant’s program. Each one gets its own key, and sees only what you tick.</PageIntro>
      <ErrorText>{bad || error}</ErrorText>
      {!data.length && <Panel className="p-6 text-[14.5px]">Nothing is connected.</Panel>}
      <div className="grid gap-4">{data.map((k) => (
        <Panel key={k.id} className="p-5">
          <div className="flex flex-wrap justify-between items-start gap-3"><div><h2 className="font-display text-[19px] font-semibold">{k.name}</h2><Muted>Key ending {k.hint}, made {fmtDate(k.created_at)}. {k.used_at ? `Last used ${fmtTime(k.used_at)}.` : 'Not used yet.'}</Muted></div><Button size="sm" disabled={busy} onClick={() => end(k)}>Disconnect</Button></div>
          <div className="flex flex-wrap gap-1.5 my-3">{k.rights.map((r) => <Badge key={r}>{RIGHTS.find(([x]) => x === r)?.[1]}</Badge>)}</div>
          <div className="text-[14.5px] flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3"><span className="min-w-0 break-all">{k.url ? <>Updates go to {k.url}{k.problem && <span className="block text-[var(--danger)]">{k.problem}. We keep trying.</span>}{!k.problem && k.last_ok && <Muted className="block">Last one arrived {fmtTime(k.last_ok)}</Muted>}</> : 'It asks Sellaris when it needs something. Sellaris does not send it updates.'}</span><button type="button" className="text-[14px] font-medium text-[var(--violet)]" onClick={() => setHook(k)}>{k.url ? 'Change' : 'Send it updates'}</button></div>
        </Panel>))}</div>
      <p className="text-[14.5px] mt-6">For the people who write that software: the address is <code className="break-all">{API_URL}</code> and <a className="text-[var(--violet)] underline" href={GUIDE} target="_blank" rel="noreferrer">this guide</a> explains the rest.</p>
      {adding && <Add hotel={hasTool(staff, 'rooms')} onClose={() => setAdding(false)} onDone={(s) => { setAdding(false); setSecret(s); reload() }} />}
      {hook && <Hook k={hook} onClose={() => setHook(null)} onDone={(s) => { setHook(null); if (s) setSecret(s); reload() }} />}
      {secret && <Secret {...secret} onClose={() => setSecret(null)} />}
    </div>
  )
}
function Add({ hotel, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save, setError } = useSave()
  const [name, setName] = useState('')
  const [rights, setRights] = useState([])
  async function submit(e) {
    e.preventDefault()
    if (!rights.length) { setError('Choose at least one thing it may use.'); return }
    let key
    if (await save(async () => { key = await rpc('api_key_add', { p_tenant_id: staff.tenant_id, p_name: name, p_rights: rights }) })) onDone({ title: `Key for ${name}`, value: key, say: 'Send this to the people who run that software, in private. Anyone who has it can use what you ticked.' })
  }
  return (
    <Modal title="Connect software" onClose={onClose}><form onSubmit={submit} className="grid gap-4">
      <Field label="Name of the software"><Input value={name} minLength={2} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. TicketPass" required /></Field>
      <fieldset className="grid gap-2"><legend className="text-[14px] font-medium mb-1.5">It may use</legend>{RIGHTS.filter(([k]) => k !== 'bookings' || hotel).map(([k, l, d]) => <label key={k} className="flex gap-3 p-3 rounded-[var(--radius)] border border-[var(--line)] cursor-pointer"><input type="checkbox" className="mt-1 accent-[var(--violet)]" checked={rights.includes(k)} onChange={(e) => setRights(e.target.checked ? [...rights, k] : rights.filter((x) => x !== k))} /><span className="text-[14px] font-medium">{l}<Muted className="block font-normal">{d}</Muted></span></label>)}</fieldset>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Make the key" onCancel={onClose} /></div></form></Modal>
  )
}
function Hook({ k, onClose, onDone }) {
  const { busy, error, save } = useSave()
  const [url, setUrl] = useState(k.url || '')
  const run = async (u) => { let s; if (await save(async () => { s = await rpc('api_hook_set', { p_key_id: k.id, p_url: u }) })) onDone(s && { title: 'Code to check our updates', value: s, say: 'Give this to them too. They use it to be sure an update really came from Sellaris.' }) }
  return (
    <Modal title={`Updates for ${k.name}`} onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); run(url) }}>
      <p className="text-[14px]">Sellaris tells {k.name} within a minute or so when something it may see changes, such as a walk-in guest taking a room.</p>
      <Field label="Web address to send to" hint="They give you this. Saving makes a new checking code."><Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" required /></Field>
      <div><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} />{k.url && <button type="button" disabled={busy} className="text-[14px] text-[var(--danger)]" onClick={() => run('')}>Stop sending updates</button>}</div></form></Modal>
  )
}
function Secret({ title, value, say, onClose }) {
  const [copied, setCopied] = useState(false)
  return (
    <Modal title={title} onClose={onClose}><p className="text-[14px] mb-3">{say}</p><p className="text-[14px] font-semibold mb-3">Copy it now. You will not see it again.</p>
      <code className="block p-3 rounded-[var(--radius-sm)] bg-[var(--surface-2)] break-all text-[14px] mb-4 select-all">{value}</code>
      <div className="flex gap-2"><button type="button" className={linkButton} onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true) }}>{copied ? 'Copied' : 'Copy'}</button><Button variant="primary" onClick={onClose}>I have saved it</Button></div></Modal>
  )
}
