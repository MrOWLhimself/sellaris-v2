import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { get, updateRow } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'
import { PrintSheet } from '@/components/Payslip'
import { QrCode } from '@/components/QrCode'
import { menuLink } from '@/lib/format'

export default function Tables() {
  const { staff } = useAuth()
  const { availableBranches, activeBranchId } = useBranch()
  const [branch, setBranch] = useState(activeBranchId)
  const [editing, setEditing] = useState(null)
  const [codes, setCodes] = useState(false)
  const { data, error, loading, reload } = useLoad(async () => {
    const [tables, t] = await Promise.all([get(supabase.from('dining_tables').select('*').eq('branch_id', branch).order('sort').order('name')), get(supabase.from('tenants').select('slug, settings').eq('id', staff.tenant_id).single())])
    return { tables, slug: t.slug, online: t.settings?.online_orders || {} }
  }, [branch])
  if (loading) return <Loading />
  const tables = data?.tables || []
  // Codes only work for the store that takes online orders.
  const canCode = data?.online.on && (!data.online.branch_id || data.online.branch_id === branch)
  return (
    <div className="max-w-[680px]">
      <PageIntro action={<div className="flex gap-2">{tables.length > 0 && canCode && <Button onClick={() => setCodes(true)}>Table codes</Button>}<Button variant="primary" onClick={() => setEditing({})}>Add tables</Button></div>}>Tables show in the till, so staff can see which are free. {canCode ? 'Print the codes so guests can order from their phones.' : 'Switch on Online orders for this store to let guests order by scanning a code.'}</PageIntro>
      {availableBranches.length > 1 && <Field label="Store" className="max-w-[280px] mb-4"><Select value={branch} onChange={(e) => setBranch(e.target.value)}>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
      <ErrorText>{error}</ErrorText>
      <DataTable rows={tables} onRow={setEditing} empty="No tables yet." columns={[{ label: 'Table', get: (t) => t.name }, { label: 'Area', get: (t) => t.area }, { label: 'Seats', right: true, get: (t) => t.seats || '—' }]} />
      {editing && <TableForm row={editing} branch={branch} count={tables.length} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload() }} />}
      {codes && <Codes {...{ tables, slug: data.slug, business: staff.businessName }} onClose={() => setCodes(false)} />}
    </div>
  )
}

function Codes({ tables, slug, business, onClose }) {
  const sheet = <div className="grid grid-cols-2 gap-6">{tables.map((t) => <div key={t.id} className="text-center break-inside-avoid border border-[var(--line-strong)] rounded-[var(--radius)] p-4"><div className="text-[13px]">{business}</div><div className="text-[18px] font-medium mb-2">{t.name}</div><div className="flex justify-center"><QrCode text={menuLink(slug, t.name)} size={170} label={`Order code for ${t.name}`} /></div><div className="text-[13px] mt-2">Scan to see the menu and order</div></div>)}</div>
  return <Modal title="Table codes" onClose={onClose} wide><Button variant="primary" className="mb-5" onClick={() => window.print()}>Print</Button>{sheet}<PrintSheet>{sheet}</PrintSheet></Modal>
}

function TableForm({ row, branch, count, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState({ name: row.name || '', area: row.area || 'Main', seats: row.seats || '', how: 1 })
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const base = { area: f.area.trim() || 'Main', seats: Number(f.seats) || null }; const n = Number(f.how) || 1
    const rows = n > 1 ? Array.from({ length: n }, (_, i) => ({ name: `${f.name.trim()} ${i + 1}`, sort: count + i })) : [{ name: f.name.trim(), sort: count }]
    if (await save(async () => {
      try { await (row.id ? updateRow('dining_tables', row.id, { ...base, name: f.name.trim() }) : get(supabase.from('dining_tables').insert(rows.map((r) => ({ ...r, ...base, tenant_id: staff.tenant_id, branch_id: branch }))))) } catch (err) { throw err.code === '23505' ? new Error('A table with that name is already there.') : err }
    })) onDone()
  }
  return (
    <Modal title={row.id ? row.name : 'Add tables'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Name"><Input value={f.name} onChange={on('name')} placeholder="e.g. Table" maxLength={40} required /></Field>
        {!row.id && <Field label="How many" hint={Number(f.how) > 1 ? `Makes ${f.name || 'Table'} 1 to ${f.how}` : undefined}><Input type="number" min="1" max="60" value={f.how} onChange={on('how')} required /></Field>}
        <Field label="Area"><Input value={f.area} onChange={on('area')} placeholder="e.g. Garden" /></Field><Field label="Seats"><Input type="number" min="1" value={f.seats} onChange={on('seats')} placeholder="Optional" /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div>
        {row.id && <button type="button" disabled={busy} className="col-span-2 text-left text-[13px] text-[var(--danger)]" onClick={async () => { if (window.confirm(`Remove ${row.name}?`) && await save(() => get(supabase.from('dining_tables').delete().eq('id', row.id)))) onDone() }}>Remove table</button>}
      </form>
    </Modal>
  )
}
