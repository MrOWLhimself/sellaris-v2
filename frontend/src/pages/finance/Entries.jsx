import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, rpc } from '@/lib/api'
import { fmtDate, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

// Everyday moves, each a balanced pair of accounts. 'pay' is cash or bank.
const MOVES = [
  ['Owner put money in', 'pay', '3000'], ['Owner took money out', '3100', 'pay'], ['Cash taken to the bank', '1010', '1000'], ['Cash taken from the bank', '1000', '1010'],
  ['Card and POS money reached the bank', '1010', '1020'], ['Bank or card charges', '6300', 'pay'], ['Bought equipment or furniture', '1400', 'pay'], ['Paid VAT', '2100', 'pay'], ['Paid PAYE tax', '2200', 'pay'],
  ['Paid pension', '2210', 'pay'], ['Paid NHF', '2220', 'pay'], ['Paid NSITF', '2250', 'pay'], ['Borrowed money', 'pay', '2300'], ['Paid back borrowed money', '2300', 'pay'], ['Paid loan interest', '6500', 'pay'],
  ['Other income', 'pay', '4200'], ['Wear on equipment (depreciation)', '6400', '1450'],
]

export default function Entries() {
  const { staff } = useAuth()
  const [adding, setAdding] = useState(null)
  const { busy, error: saveError, save } = useSave()
  const { data, error, loading, reload } = useLoad(async () => {
    const [accounts, journals] = await Promise.all([rpc('account_list', { p_tenant_id: staff.tenant_id }),
      get(supabase.from('journals').select('id, day, memo, reverses, journal_lines(code, debit, credit)').eq('tenant_id', staff.tenant_id).order('day', { ascending: false }).order('created_at', { ascending: false }).limit(200))])
    return { accounts, journals }
  }, [staff.tenant_id])
  if (loading) return <Loading />
  const { accounts = [], journals = [] } = data || {}
  const name = (c) => accounts.find((a) => a.code === c)?.name || c
  const undone = new Set(journals.map((j) => j.reverses).filter(Boolean))
  const undo = async (j) => { if (window.confirm(`Undo “${j.memo}”? An opposite entry dated today is added.`) && await save(() => rpc('reverse_journal', { p_id: j.id }))) reload() }
  return (
    <div>
      <PageIntro action={<div className="flex gap-2"><Button onClick={() => setAdding('full')}>Accountant’s entry</Button><Button variant="primary" onClick={() => setAdding('move')}>Record a move</Button></div>}>
        Money that is not a sale, an expense, a supplier bill or payroll: money you put in or take out, trips to the bank, and tax you pay over.
      </PageIntro>
      <ErrorText>{saveError || error}</ErrorText>
      <DataTable rows={journals} empty="Nothing recorded yet." columns={[
        { label: 'Date', get: (j) => fmtDate(j.day) }, { label: 'For', get: (j) => <>{j.memo}<Muted className="block">{j.journal_lines.map((l) => `${name(l.code)} ${l.debit > 0 ? '+' : '−'}`).join(', ')}</Muted></> },
        { label: 'Amount', right: true, get: (j) => naira(j.journal_lines.reduce((s, l) => s + Number(l.debit), 0)) },
        { label: '', right: true, get: (j) => (undone.has(j.id) ? <Badge>Undone</Badge> : j.reverses ? '' : <button disabled={busy} className="text-[14px] text-[var(--violet)]" onClick={() => undo(j)}>Undo</button>) },
      ]} />
      {adding === 'move' && <MoveForm onClose={() => setAdding(null)} onDone={() => { setAdding(null); reload() }} />}
      {adding === 'full' && <JournalForm accounts={accounts.filter((a) => a.manual)} onClose={() => setAdding(null)} onDone={() => { setAdding(null); reload() }} />}
    </div>
  )
}

function MoveForm({ onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [i, setI] = useState(0)
  const [f, setF] = useState({ amount: '', day: today(), pay: '1010', note: '' })
  const [label, dr, cr] = MOVES[i]
  const code = (c) => (c === 'pay' ? f.pay : c)
  async function submit(e) {
    e.preventDefault()
    const n = Number(f.amount)
    if (await save((p_key) => rpc('post_journal', { p_tenant_id: staff.tenant_id, p_day: f.day, p_memo: f.note.trim() ? `${label}: ${f.note.trim()}` : label, p_lines: [{ code: code(dr), debit: n }, { code: code(cr), credit: n }], p_key }))) onDone()
  }
  return (
    <Modal title="Record a move" onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="What happened" className="col-span-2"><Select value={i} onChange={(e) => setI(Number(e.target.value))}>{MOVES.map(([m], j) => <option key={m} value={j}>{m}</option>)}</Select></Field>
        <Field label="Amount"><Input type="number" min="0.01" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></Field>
        <Field label="Date"><Input type="date" max={today()} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} required /></Field>
        {(dr === 'pay' || cr === 'pay') && <Field label="Cash or bank"><Select value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })}><option value="1010">Bank</option><option value="1000">Cash</option></Select></Field>}
        <Field label="Note" className="col-span-2"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional" /></Field>
        <div className="col-span-2"><ErrorText>{error}</ErrorText><SaveBar busy={busy} onCancel={onClose} /></div>
      </form>
    </Modal>
  )
}

function JournalForm({ accounts, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [day, setDay] = useState(today())
  const [memo, setMemo] = useState('')
  const [lines, setLines] = useState([{ code: '', debit: '', credit: '' }, { code: '', debit: '', credit: '' }])
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const sum = (k) => Math.round(lines.reduce((s, l) => s + (Number(l[k]) || 0), 0) * 100) / 100
  const even = sum('debit') === sum('credit') && sum('debit') > 0
  async function submit(e) {
    e.preventDefault()
    const p_lines = lines.filter((l) => l.code && (Number(l.debit) || Number(l.credit))).map((l) => ({ code: l.code, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 }))
    if (await save((p_key) => rpc('post_journal', { p_tenant_id: staff.tenant_id, p_day: day, p_memo: memo, p_lines, p_key }))) onDone()
  }
  return (
    <Modal title="Accountant’s entry" onClose={onClose} wide>
      <form onSubmit={submit}>
        <p className="text-[14px] text-[var(--ink-text-muted)] mb-4">For opening balances and corrections. Debits and credits must be equal. Sales, stock, supplier bills and customers owing fill in by themselves.</p>
        <div className="grid grid-cols-[160px_1fr] gap-4 mb-4"><Field label="Date"><Input type="date" max={today()} value={day} onChange={(e) => setDay(e.target.value)} required /></Field><Field label="What it is for"><Input value={memo} onChange={(e) => setMemo(e.target.value)} required /></Field></div>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1.6fr_1fr_1fr] gap-2 mb-2">
            <Select aria-label="Account" value={l.code} onChange={(e) => set(i, { code: e.target.value })}><option value="">Account…</option>{accounts.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}</Select>
            <Input aria-label="Debit" type="number" min="0" step="0.01" placeholder="Debit" value={l.debit} onChange={(e) => set(i, { debit: e.target.value, credit: '' })} />
            <Input aria-label="Credit" type="number" min="0" step="0.01" placeholder="Credit" value={l.credit} onChange={(e) => set(i, { credit: e.target.value, debit: '' })} />
          </div>
        ))}
        <div className="flex justify-between items-center text-[14px] mb-3"><Button type="button" size="sm" onClick={() => setLines([...lines, { code: '', debit: '', credit: '' }])}>Add line</Button>
          <span className={even ? 'text-[var(--success)]' : 'text-[var(--ink-text-muted)]'}>Debits {naira(sum('debit'))}, credits {naira(sum('credit'))}</span></div>
        <ErrorText>{error}</ErrorText><SaveBar busy={busy} disabled={!even} label="Save entry" onCancel={onClose} />
      </form>
    </Modal>
  )
}
