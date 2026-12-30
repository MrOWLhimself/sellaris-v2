import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { fmtDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Field, Modal, Muted } from '@/components/ui/Kit'
import { PrintSheet } from '@/components/Payslip'

const PAPER = [['70mm 40mm', 'Label printer, 70 × 40 mm'], ['60mm 40mm', 'Label printer, 60 × 40 mm'], ['50mm 40mm', 'Label printer, 50 × 40 mm'], ['A4', 'A4 paper']]
// The sticker on the box: who it is for and how to take it. lines: [{ name, qty, directions, reg_no }].
export function MedicineLabels({ lines, patient, prescriber, date, phone, onClose }) {
  const { staff } = useAuth()
  const [who, setWho] = useState(patient || '')
  const [paper, setPaper] = useState('70mm 40mm')
  const [rows, setRows] = useState(lines.map((l) => ({ ...l, directions: l.directions || '', on: true })))
  const set = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const [w, h] = paper === 'A4' ? ['70mm', '40mm'] : paper.split(' ')
  const label = (r, i) => (
    <div key={i} className="bg-white text-black flex flex-col justify-between overflow-hidden" style={{ width: w, height: h, padding: '2.4mm 3mm', fontFamily: 'Arial, sans-serif', fontSize: '2.7mm', lineHeight: 1.22, breakAfter: paper === 'A4' ? 'auto' : 'page', ...(paper === 'A4' ? { border: '0.2mm solid #999' } : {}) }}>
      <div className="flex justify-between gap-2"><b className="truncate" style={{ fontSize: '3mm' }}>{staff.businessName}</b><span className="shrink-0">{fmtDate(date || new Date().toISOString())}</span></div>
      <div><b>{r.name}</b>{r.qty ? `, ${Number(r.qty)}` : ''}{r.reg_no && <span style={{ fontSize: '2.2mm' }}> NAFDAC {r.reg_no}</span>}</div>
      <div className="font-bold" style={{ fontSize: r.directions.length > 90 ? '2.7mm' : '3.3mm', lineHeight: 1.18 }}>{r.directions || 'Use as directed.'}</div>
      <div style={{ fontSize: '2.3mm' }}>{who && <div className="truncate">For <b>{who}</b>{prescriber && `, from ${prescriber}`}</div>}<div className="truncate">Keep away from children.{phone && ` Questions? Call ${phone}`}</div></div>
    </div>)
  const chosen = rows.filter((r) => r.on)
  return (
    <Modal title="Medicine labels" onClose={onClose} wide>
      <div className="grid sm:grid-cols-2 gap-4 mb-5"><Field label="Patient"><Input value={who} maxLength={80} onChange={(e) => setWho(e.target.value)} placeholder="Optional" /></Field><Field label="Paper"><Select value={paper} onChange={(e) => setPaper(e.target.value)}>{PAPER.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field></div>
      <ul className="grid gap-6">{rows.map((r, i) => <li key={i} className="grid sm:grid-cols-[1fr_auto] gap-4 items-start"><div><label className="flex items-center gap-2.5 text-[15px] font-semibold mb-2"><input type="checkbox" checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} className="w-4 h-4 accent-[var(--brand)]" />{r.name}</label><Textarea rows={2} maxLength={200} aria-label={`How to take ${r.name}`} value={r.directions} onChange={(e) => set(i, { directions: e.target.value })} placeholder="e.g. Take 1 tablet twice a day after food" /></div>{r.on && <div className="shadow-[var(--shadow-card)] border border-[var(--line)] overflow-hidden justify-self-start">{label(r, i)}</div>}</li>)}</ul>
      <Button variant="primary" size="lg" className="w-full mt-6" disabled={!chosen.length} onClick={() => window.print()}>{chosen.length === 1 ? 'Print 1 label' : `Print ${chosen.length} labels`}</Button><Muted className="block mt-2">In the print window, set margins to None and scale to 100%.</Muted>
      <PrintSheet><style>{`@page { size: ${paper}; margin: ${paper === 'A4' ? '8mm' : 0} } @media print { html, body { margin: 0; background: #fff } }`}</style><div style={paper === 'A4' ? { display: 'grid', gridTemplateColumns: 'repeat(2, 70mm)', gap: '3mm' } : undefined}>{chosen.map(label)}</div></PrintSheet>
    </Modal>)
}
