import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { callServer } from '@/lib/billing'
import { fmtTime, naira } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { ErrorText, GoodText, Muted, useLoad, useSave } from '@/components/ui/Kit'

const HOURS = 6 * 3600 * 1000
// Brings statement lines in from the bank by itself. The bank's own page asks for the login, never ours.
export function BankLink({ onNew }) {
  const { staff } = useAuth()
  const [params, setParams] = useSearchParams()
  const [said, setSaid] = useState(null)
  const { busy, error, save } = useSave()
  const started = useRef(false)
  const { data: banks, reload } = useLoad(() => rpc('bank_link_status', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  const { data: on } = useLoad(() => callServer('bank-link', { action: 'ready' }).then((r) => r.ready, () => false), [])
  const ask = (body) => callServer('bank-link', { tenant_id: staff.tenant_id, ...body })
  const sync = () => save(async () => { const { added } = await ask({ action: 'sync' }); setSaid(added ? `${added} new ${added === 1 ? 'line' : 'lines'} from your bank.` : 'Nothing new from your bank.'); reload(); onNew() })
  useEffect(() => {
    if (started.current || !banks || !on) return
    const id = params.get('bank')
    if (id) {
      started.current = true
      save(async () => { const r = await ask({ action: 'done', id, code: params.get('code') || undefined }); setParams({}, { replace: true }); setSaid(r.linked ? `Your bank is linked. ${r.added} ${r.added === 1 ? 'line' : 'lines'} added.` : 'Your bank is still confirming the link. Check again in a minute.'); reload(); onNew() })
    } else if (banks.some((b) => !b.problem && (!b.synced_at || Date.now() - new Date(b.synced_at) > HOURS))) { started.current = true; sync() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banks, on])
  if (!banks || (!on && !banks.length)) return null
  const link = () => save(async () => { window.location = (await ask({ action: 'link' })).url })
  const remove = (b) => window.confirm(`Stop reading ${b.bank || 'this bank'}? Lines already here stay.`) && save(async () => { await ask({ action: 'remove', id: b.id }); reload() })
  return (
    <section className="panel p-5 mb-8">
      <div className="flex flex-wrap justify-between items-center gap-3"><div><h2 className="font-display text-[19px] font-semibold">{banks.length ? 'Linked banks' : 'Link your bank'}</h2><Muted>{banks.length ? 'New lines come in when you open this page.' : 'Lines come in by themselves, so you do not need to upload a statement. We can only read. Nobody can move money through this.'}</Muted></div>
        <div className="flex gap-2">{banks.length > 0 && <Button size="sm" disabled={busy} onClick={sync}>{busy ? 'Checking…' : 'Check now'}</Button>}<Button size="sm" variant={banks.length ? 'secondary' : 'primary'} disabled={busy} onClick={link}>{banks.length ? 'Link another' : 'Link my bank'}</Button></div></div>
      {banks.length > 0 && <ul className="divide-y divide-[var(--line)] mt-3">{banks.map((b) => <li key={b.id} className="py-3 flex flex-wrap justify-between items-center gap-3 text-[14px]"><span><span className="font-semibold">{b.bank || 'Bank'}</span>{b.last4 && ` ending ${b.last4}`}<Muted className="block">{b.problem || (b.synced_at ? `Checked ${fmtTime(b.synced_at)}` : 'Not checked yet')}</Muted></span><span className="flex items-center gap-4">{b.balance != null && <span className="tabular-nums font-semibold">{naira(b.balance)}</span>}<button type="button" disabled={busy} className="text-[14px] text-[var(--danger)]" onClick={() => remove(b)}>Unlink</button></span></li>)}</ul>}
      <div className="mt-3 empty:hidden"><ErrorText>{error}</ErrorText><GoodText>{said}</GoodText></div>
    </section>
  )
}
