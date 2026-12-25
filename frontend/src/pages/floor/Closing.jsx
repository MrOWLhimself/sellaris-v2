import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { useLive } from '@/context/FloorContext'
import { get, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { floorDay, floorToday, methodName } from '@/lib/floor'
import { fmtDate, fmtTime, naira } from '@/lib/format'
import { ConfirmButtons } from '@/components/floor/Alerts'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, GoodText, Heading, Loading, Modal, Muted, PageIntro, useSave } from '@/components/ui/Kit'

const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k]), 0)

// End of the night: who sold what, what is confirmed, and what is still out there.
export default function Closing() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const [day, setDay] = useState(floorToday)
  const [person, setPerson] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [said, setSaid] = useState(null)
  const { busy, error: saveError, setError, save } = useSave()
  const { data, error, loading, reload, bump } = useLive(async () => {
    const [rows, waiting] = await Promise.all([rpc('floor_closing', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, ...floorDay(day) }), rpc('floor_payments', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId })])
    return { rows, waiting }
  }, [staff.tenant_id, activeBranchId, day])
  if (loading) return <Loading />
  const { rows, waiting } = data || { rows: [], waiting: [] }
  const done = (text) => { setSaid(text); reload(); bump() }
  const shown = person && rows.find((r) => r.staff_id === person)
  const finance = can(staff, 'finance')
  const cashOut = sum(rows, 'cash'); const unpaid = sum(rows, 'unpaid'); const others = Math.max(0, sum(rows, 'waiting') - cashOut)
  async function charge(p) {
    if (!window.confirm(`Charge ${naira(p.amount)} to ${p.taker}? It becomes money they owe the business.`)) return
    if (await save(() => get(supabase.from('payments').update({ status: 'rejected', confirmed_by: staff.id, answer: 'Charged to you. Speak to the manager.' }).eq('id', p.id).select('id')))) done(`${naira(p.amount)} charged to ${p.taker}. It is in Finance, under money staff owe.`)
  }
  return (
    <div>
      <PageIntro title="Closing" action={<div className="flex gap-2 items-center"><Input type="date" aria-label="Day" value={day} max={floorToday()} onChange={(e) => e.target.value && setDay(e.target.value)} className="w-40" /><Button onClick={() => window.print()}>Print</Button></div>}>Each person’s sales from 6 in the morning on {fmtDate(day)} to 6 the next morning, so late nights stay together.</PageIntro>
      <ErrorText>{saveError || error}</ErrorText><GoodText>{said}</GoodText>
      <div className={`p-4 mb-6 rounded-[var(--radius)] text-[14px] ${cashOut || unpaid || others ? 'bg-[var(--warning-bg)]' : 'bg-[var(--success-bg)]'}`}>
        {cashOut || unpaid || others ? <><p className="font-medium text-[15px] mb-1">Before you close</p><ul className="grid gap-0.5">{cashOut > 0 && <li>{naira(cashOut)} cash has not been handed in.</li>}{others > 0 && <li>{naira(others)} in other payments is waiting to be confirmed.{finance && <> See <Link to="/finance" className="underline">Payments</Link>.</>}</li>}{unpaid > 0 && <li>{naira(unpaid)} on open bills has not been paid.</li>}</ul></> : <p className="text-[15px]">Everything is paid and confirmed.</p>}
      </div>

      {waiting.length > 0 && <section className="mb-8"><Heading>Money from tables to confirm</Heading>
        <ul className="rounded-[var(--radius)] bg-[var(--surface-2)] divide-y divide-[var(--line)]">{waiting.map((p) => (
          <li key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3"><div><div className="text-[15px] font-medium">{naira(p.amount)} {methodName(p.method).toLowerCase().replace('pos', 'POS')}, {p.label}</div><Muted>{[p.taker, p.reference, fmtTime(p.at)].filter(Boolean).join(', ')}</Muted></div>
            {p.mine && !finance ? <Muted>Someone else must confirm this</Muted> : <span className="flex flex-wrap gap-1.5"><ConfirmButtons payment={p} onError={setError} onDone={(ok) => { setError(null); done(ok ? `${naira(p.amount)} received.` : `${p.label} is owing again and ${p.taker} was told.`) }} />{finance && p.method === 'cash' && <Button variant="ghost" disabled={busy} onClick={() => charge(p)}>Charge to {p.taker}</Button>}</span>}</li>
        ))}</ul></section>}

      <Heading>Sales by person</Heading>
      <DataTable rows={rows.map((r) => ({ ...r, id: r.staff_id || 'none' }))} onRow={(r) => setPerson(r.staff_id)} empty="No sales on this day." foot={rows.length > 1 ? ['Everyone', sum(rows, 'bills'), ...['sales', 'confirmed', 'waiting', 'unpaid', 'cash'].map((k) => naira(sum(rows, k)))] : undefined} columns={[
        { label: 'Person', get: (r) => r.name }, { label: 'Bills', right: true, get: (r) => r.bills }, { label: 'Sales', right: true, get: (r) => naira(r.sales) }, { label: 'Confirmed', right: true, get: (r) => naira(r.confirmed) },
        { label: 'Waiting', right: true, get: (r) => naira(r.waiting) }, { label: 'Not paid', right: true, get: (r) => naira(r.unpaid) }, { label: 'Cash not handed in', right: true, get: (r) => (Number(r.cash) > 0 ? <span className="text-[var(--danger)] font-medium">{naira(r.cash)}</span> : naira(0)) },
      ]} />
      {can(staff, 'shifts') && <p className="text-[13px] mt-5"><Link to="/shifts" className="text-[var(--violet)]">Count the drawer and close the shift</Link></p>}

      {shown && <Modal title={shown.name} onClose={() => setPerson(null)}>
        <dl className="text-[14px]">{[['Sales', shown.sales], ...Object.entries(shown.ways).map(([m, v]) => [`Received, ${methodName(m).toLowerCase().replace('pos', 'POS')}`, v]), ['Waiting to be confirmed', shown.waiting], ['Not paid', shown.unpaid]].map(([k, v]) => <div key={k} className="flex justify-between py-2 border-b border-[var(--line)]"><dt>{k}</dt><dd className="font-medium">{naira(v)}</dd></div>)}</dl>
        {shown.open.length > 0 && <div className="mt-4"><Heading>Bills not paid</Heading><ul>{shown.open.map((o) => <li key={o.id}><button className="w-full flex justify-between py-2.5 text-[14px] text-left" onClick={() => { setPerson(null); setOpenId(o.id) }}><span className="text-[var(--violet)]">{o.label}</span><span>{naira(o.left)}</span></button></li>)}</ul></div>}
        {Number(shown.cash) > 0 && shown.staff_id !== staff.id && <><ErrorText>{saveError}</ErrorText><Button variant="primary" className="w-full h-12 mt-4" disabled={busy} onClick={async () => { if (await save(() => rpc('floor_confirm', { p_ids: shown.cash_ids, p_ok: true, p_note: null }))) { setPerson(null); done(`${naira(shown.cash)} received from ${shown.name}.`) } }}>I have received {naira(shown.cash)} cash</Button></>}
      </Modal>}
      {openId && <ReceiptSheet orderId={openId} onClose={() => setOpenId(null)} onChanged={() => { reload(); bump() }} />}
    </div>
  )
}
