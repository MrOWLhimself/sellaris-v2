import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, rpc, updateRow } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Heading, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const PAY = { transfer: 'Transfer', cash: 'Cash', card: 'Card' }
const options = (o) => Object.entries(o).map(([k, v]) => <option key={k} value={k}>{v}</option>)

export default function Equipment() {
  const { staff } = useAuth()
  const [editing, setEditing] = useState(null)
  const [open, setOpen] = useState(null)
  const { data, error, loading, reload } = useLoad(() => rpc('asset_list', { p_tenant_id: staff.tenant_id }), [staff.tenant_id])
  if (loading) return <Loading />
  const rows = data || []
  return (
    <div>
      <PageIntro action={<Button variant="primary" onClick={() => setEditing({})}>Add equipment</Button>}>
        Things the business keeps and uses, such as generators, fridges and furniture. Together they are worth {naira(rows.filter((a) => !a.sold_on).reduce((s, a) => s + Number(a.worth), 0))} now. Their cost, wear and repairs go into your accounts by themselves.
      </PageIntro>
      <ErrorText>{error}</ErrorText>
      <DataTable rows={rows} onRow={setOpen} empty="No equipment recorded yet." columns={[
        { label: 'Name', get: (a) => <>{a.name}<Muted className="block font-normal">{[a.kind, a.branch, a.held_by && `with ${a.held_by}`].filter(Boolean).join(', ')}</Muted></> }, { label: 'Bought', get: (a) => fmtDate(a.bought_on) },
        { label: 'Service', get: (a) => (a.sold_on ? <Badge tone="neutral">Sold or removed</Badge> : a.next_due ? <Badge tone={a.next_due <= today() ? 'warning' : 'neutral'}>{a.next_due <= today() ? 'Due' : `Next ${fmtDate(a.next_due)}`}</Badge> : '—') },
        { label: 'Cost', right: true, get: (a) => naira(a.cost) }, { label: 'Worth now', right: true, get: (a) => (a.sold_on ? '—' : naira(a.worth)) },
      ]} />
      {editing && <AssetForm asset={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
      {open && <Asset asset={open} onEdit={() => { setEditing(open); setOpen(null) }} onClose={() => setOpen(null)} onDone={() => { setOpen(null); reload() }} />}
    </div>
  )
}

function AssetForm({ asset, onClose, onDone }) {
  const { staff } = useAuth()
  const { availableBranches, activeBranchId } = useBranch()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({
    name: asset.name || '', kind: asset.kind || '', serial: asset.serial || '', held_by: asset.held_by || '', branch_id: asset.branch_id || activeBranchId || '', bought_on: asset.bought_on || today(), cost: asset.cost || '', method: asset.method || 'transfer',
    years: asset.life_months ? asset.life_months / 12 : 5, residual: asset.residual || '', note: asset.note || '',
  })
  const field = (k, label, props = {}, hint) => <Field label={label} hint={hint}><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></Field>
  async function submit(e) {
    e.preventDefault()
    const { years, ...rest } = f
    const row = { ...rest, cost: Number(f.cost), residual: Number(f.residual) || 0, life_months: Math.max(Math.round(Number(years) * 12), 1), branch_id: f.branch_id || null }
    if (await save(() => (asset.id ? updateRow('assets', asset.id, row) : get(supabase.from('assets').insert({ ...row, tenant_id: staff.tenant_id }))))) onDone()
  }
  const wear = Math.max(Number(f.cost) - (Number(f.residual) || 0), 0) / Math.max(Number(f.years) * 12, 1)
  return (
    <Modal title={asset.id ? `Edit ${asset.name}` : 'Add equipment'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        {field('name', 'Name', { required: true, placeholder: 'e.g. 10 kVA generator' })}{field('kind', 'Type', { placeholder: 'e.g. Power' })}
        {field('bought_on', 'Bought on', { type: 'date', max: today(), required: true })}{field('cost', 'Cost', { type: 'number', min: '0.01', step: '0.01', required: true })}
        <Field label="Paid by" className="col-span-2"><Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{options(PAY)}<option value="owned">Already owned before Sellaris</option></Select></Field>
        {field('years', 'Years it should last', { type: 'number', min: '0.5', max: '50', step: '0.5', required: true })}{field('residual', 'Worth after that', { type: 'number', min: 0, max: f.cost || undefined, step: '0.01', placeholder: '0' })}
        {wear > 0 && <Muted className="col-span-2 -mt-2">It loses {naira(Math.round(wear))} of value each month in your accounts.</Muted>}
        {field('serial', 'Serial number')}{field('held_by', 'Who looks after it')}
        <Field label="Store"><Select value={f.branch_id} onChange={(e) => setF({ ...f, branch_id: e.target.value })}><option value="">Shared</option>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>{field('note', 'Note')}
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

function Asset({ asset: a, onEdit, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [act, setAct] = useState(null)
  const [s, setS] = useState({ day: today(), work: '', cost: '', method: 'cash', next_due: '' })
  const [d, setD] = useState({ sold_on: today(), sold_for: '', sold_method: 'transfer', sold_note: '' })
  const { data: services } = useLoad(() => get(supabase.from('asset_services').select('*').eq('asset_id', a.id).order('day', { ascending: false })), [a.id])
  const service = async (e) => { e.preventDefault(); if (await save(() => get(supabase.from('asset_services').insert({ ...s, cost: Number(s.cost) || 0, next_due: s.next_due || null, asset_id: a.id, tenant_id: staff.tenant_id })))) onDone() }
  const sell = async (e) => { e.preventDefault(); if (await save(() => updateRow('assets', a.id, { ...d, sold_for: Number(d.sold_for) || 0 }))) onDone() }
  const remove = async () => { if (window.confirm(`Delete ${a.name}? This also takes its cost and repairs out of your accounts. If you sold it or threw it away, use “Sold or removed” instead.`) && await save(() => get(supabase.from('assets').delete().eq('id', a.id)))) onDone() }
  const row = (l, v) => v && <div className="flex justify-between text-[13px] py-1"><Muted>{l}</Muted><span>{v}</span></div>
  return (
    <Modal title={a.name} onClose={onClose}>
      {row('Worth now', a.sold_on ? null : naira(a.worth))}{row('Cost', naira(a.cost))}{row('Lost to wear', naira(a.wear))}{row('Serial number', a.serial)}{row('Looked after by', a.held_by)}{row('Note', a.note)}
      {a.sold_on && row('Sold or removed', `${fmtDate(a.sold_on)}, for ${naira(a.sold_for)}${a.sold_note ? `, ${a.sold_note}` : ''}`)}
      <div className="mt-4"><ErrorText>{error}</ErrorText></div>
      {!act && !a.sold_on && <div className="flex flex-wrap gap-2 mb-6"><Button size="sm" variant="primary" onClick={() => setAct('service')}>Record service or repair</Button><Button size="sm" onClick={onEdit}>Edit</Button><Button size="sm" onClick={() => setAct('sell')}>Sold or removed</Button></div>}
      {act === 'service' && (
        <form onSubmit={service} className="grid grid-cols-2 gap-4 mb-6">
          <Field label="What was done" className="col-span-2"><Input value={s.work} onChange={(e) => setS({ ...s, work: e.target.value })} required /></Field>
          <Field label="Date"><Input type="date" max={today()} value={s.day} onChange={(e) => setS({ ...s, day: e.target.value })} required /></Field><Field label="Cost"><Input type="number" min="0" step="0.01" value={s.cost} onChange={(e) => setS({ ...s, cost: e.target.value })} placeholder="0" /></Field>
          <Field label="Paid by"><Select value={s.method} onChange={(e) => setS({ ...s, method: e.target.value })}>{options(PAY)}</Select></Field><Field label="Next service"><Input type="date" min={s.day} value={s.next_due} onChange={(e) => setS({ ...s, next_due: e.target.value })} /></Field>
          <div className="col-span-2 -mt-2"><SaveBar busy={busy} onCancel={() => setAct(null)} /></div>
        </form>
      )}
      {act === 'sell' && (
        <form onSubmit={sell} className="grid grid-cols-2 gap-4 mb-6">
          <Field label="Date"><Input type="date" min={a.bought_on} max={today()} value={d.sold_on} onChange={(e) => setD({ ...d, sold_on: e.target.value })} required /></Field><Field label="Sold for" hint="0 if it was lost or thrown away"><Input type="number" min="0" step="0.01" value={d.sold_for} onChange={(e) => setD({ ...d, sold_for: e.target.value })} placeholder="0" /></Field>
          <Field label="Paid by"><Select value={d.sold_method} onChange={(e) => setD({ ...d, sold_method: e.target.value })}>{options(PAY)}</Select></Field><Field label="Note"><Input value={d.sold_note} onChange={(e) => setD({ ...d, sold_note: e.target.value })} placeholder="e.g. Sold to Musa" /></Field>
          <div className="col-span-2 -mt-2"><SaveBar busy={busy} label="Take it off my list" onCancel={() => setAct(null)} /></div>
        </form>
      )}
      <Heading>Service history</Heading>
      {!services?.length ? <Muted>Nothing recorded yet.</Muted> : <ul className="divide-y divide-[var(--line)] text-[13px]">{services.map((x) => <li key={x.id} className="py-2 flex justify-between gap-3"><span>{x.work}<Muted className="block">{fmtDate(x.day)}</Muted></span><span>{naira(x.cost)}</span></li>)}</ul>}
      {!act && <button disabled={busy} onClick={remove} className="text-[13px] text-[var(--danger)] mt-6">Added by mistake? Delete it</button>}
    </Modal>
  )
}
