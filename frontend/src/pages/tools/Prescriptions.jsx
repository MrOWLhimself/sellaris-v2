import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Loading, Modal, Muted, Stage } from '@/components/ui/Kit'
import { MedicineLabels } from '@/components/MedicineLabels'
import { ReceiptSheet } from '@/components/ReceiptSheet'
import { linkButton } from '@/components/ShareLink'

// The prescription book: who got which medicine, who wrote it and who sold it.
export default function Prescriptions() {
  const { staff } = useAuth()
  const [q, setQ] = useState('')
  const [rows, setRows] = useState(null)
  const [more, setMore] = useState(false)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null)
  const [labels, setLabels] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const load = (search, offset) => rpc('rx_list', { p_tenant_id: staff.tenant_id, p_search: search, p_offset: offset })
  useEffect(() => {
    let live = true
    const t = setTimeout(() => load(q.trim(), 0).then((r) => { if (live) { setRows(r); setMore(r.length === 50); setError(null) } }).catch((e) => live && setError(e.message)), q ? 250 : 0)
    return () => { live = false; clearTimeout(t) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, staff.tenant_id])
  const next = async () => { try { const r = await load(q.trim(), rows.length); setRows([...rows, ...r]); setMore(r.length === 50) } catch (e) { setError(e.message) } }
  return (
    <div>
      <Stage title="Prescriptions" note="Written down at the till each time you sell a medicine that needs one." />
      <Input className="max-w-[340px] mb-4" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search prescriptions" placeholder="Patient, doctor, medicine or number" />
      <ErrorText>{error}</ErrorText>
      {!rows ? !error && <Loading /> : <DataTable rows={rows} onRow={setOpen} empty={q ? 'Nothing matches.' : 'No prescriptions yet. Open a medicine in Inventory and turn on “Needs a prescription”.'} columns={[
        { label: 'Number', get: (r) => r.number }, { label: 'Patient', get: (r) => <>{r.patient}{r.phone && <Muted className="block">{r.phone}</Muted>}</> }, { label: 'Medicine', get: (r) => r.lines.map((l) => `${l.name}, ${Number(l.qty)}`).join('; ') },
        { label: 'Written by', get: (r) => <>{r.prescriber}{r.facility && <Muted className="block">{r.facility}</Muted>}</> }, { label: 'Sold', get: (r) => <>{fmtTime(r.created_at)}<Muted className="block">{r.staff}</Muted></> },
      ]} />}
      {more && <Button className="mt-4" onClick={next}>Show older ones</Button>}
      {open && <Modal title={`Prescription ${open.number}`} onClose={() => setOpen(null)}>
        <dl className="grid grid-cols-2 gap-4 text-[15px] mb-5">{[['Patient', open.patient], ['Phone', open.phone], ['Written by', open.prescriber], ['Hospital or clinic', open.facility], ['Date on it', open.written_on && fmtDate(open.written_on)], ['Sold by', open.staff]].map(([k, v]) => <div key={k}><dt className="text-[13px] text-[var(--ink-text-muted)]">{k}</dt><dd>{v || 'Not given'}</dd></div>)}</dl>
        <ul className="border-y border-[var(--line)] divide-y divide-[var(--line)] mb-4">{open.lines.map((l, i) => <li key={i} className="py-3 text-[15px]"><span className="font-semibold">{l.name}, {Number(l.qty)}</span>{l.directions && <span className="block">{l.directions}</span>}{l.reg_no && <Muted>NAFDAC {l.reg_no}</Muted>}</li>)}</ul>
        {open.note && <p className="text-[15px] mb-4">{open.note}</p>}
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="primary" onClick={() => setLabels(true)}>Print labels</Button>{open.order_id && <Button size="sm" onClick={() => setReceipt(open.order_id)}>Receipt {open.receipt_no}</Button>}{open.phone && <a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(open.phone, `Hello ${open.patient}, from ${staff.businessName}. How to take your medicine:\n${open.lines.map((l) => `${l.name}: ${l.directions || 'as directed'}`).join('\n')}`)}>Send directions on WhatsApp</a>}</div>
        {labels && <MedicineLabels lines={open.lines} patient={open.patient} prescriber={open.prescriber} date={open.created_at} onClose={() => setLabels(false)} />}
        {receipt && <ReceiptSheet orderId={receipt} onClose={() => setReceipt(null)} />}</Modal>}
    </div>)
}
