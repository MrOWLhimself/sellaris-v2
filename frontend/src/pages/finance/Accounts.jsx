import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { rpc } from '@/lib/api'
import { downloadCsv, fmtDate, naira } from '@/lib/format'
import { daysAgo } from '@/components/ui/DateRangePicker'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, Loading, Modal, Muted, useLoad } from '@/components/ui/Kit'
import { PrintSheet } from '@/components/Payslip'

const VIEWS = { profit: 'Profit and loss', position: 'What you own and owe', cash: 'Money in and out', trial: 'Trial balance' }
const FLOW = { payment: 'From customers', refund: 'Refunds to customers', expense: 'Expenses', supplier_payment: 'Paid to suppliers', wages: 'Wages paid', staff_loan: 'Staff loans', shift: 'Till shortages and extras', bill: 'Supplier bills', loan_repayment: 'Loans repaid by staff', claim: 'Paid back to staff', asset: 'Equipment bought', asset_sale: 'Equipment sold', repair: 'Equipment repairs', wallet: 'Customer wallets', extra: 'Online money not on a receipt' }
const amount = (n) => (n < -0.004 ? `(${naira(-n)})` : naira(Math.abs(n)))

export default function Accounts() {
  const { staff } = useAuth()
  const { availableBranches } = useBranch()
  const [view, setView] = useState('profit')
  const [from, setFrom] = useState(`${daysAgo(0).slice(0, 7)}-01`)
  const [to, setTo] = useState(daysAgo(0))
  const [branch, setBranch] = useState('')
  const [account, setAccount] = useState(null)
  const { data, error, loading } = useLoad(async () => {
    const [balances, flow] = await Promise.all([
      rpc('account_balances', { p_tenant_id: staff.tenant_id, p_from: from, p_to: to, p_branch_id: view === 'profit' && branch ? branch : null }),
      view === 'cash' ? rpc('money_flow', { p_tenant_id: staff.tenant_id, p_from: from, p_to: to }) : [],
    ])
    return { balances: balances.map((b) => ({ ...b, opening: Number(b.opening), move: b.debit - b.credit, closing: Number(b.opening) + (b.debit - b.credit) })), flow }
  }, [staff.tenant_id, from, to, branch, view])

  const rows = data ? build(view, data) : []
  const sheet = (
    <table className="w-full text-[14.5px] max-w-[720px]">
      <tbody>
        {rows.map((r, i) => {
          if (r.head) return <tr key={i}><th colSpan={2} className="text-left font-medium text-[15px] pt-5 pb-1.5">{r.head}</th></tr>
          return (
            <tr key={i} className={r.total ? 'font-medium border-t border-[var(--line-strong)]' : 'border-t border-[var(--line)]'}>
              <td className="py-2">{r.code ? <button className="text-left hover:underline" onClick={() => setAccount(r)}>{r.label}</button> : r.label}</td>
              {r.cells.map((c, j) => <td key={j} className="py-2 pl-4 text-right tabular-nums whitespace-nowrap">{c === null ? '' : typeof c === 'number' ? amount(c) : c}</td>)}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
  const period = view === 'position' ? `At ${fmtDate(to)}` : `${fmtDate(from)} to ${fmtDate(to)}`
  return (
    <div>
      <div className="flex flex-wrap gap-3 items-end mb-6">
        <Field label="Show"><Select value={view} onChange={(e) => setView(e.target.value)}>{Object.entries(VIEWS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        {view !== 'position' && <Field label="From"><Input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>}
        <Field label={view === 'position' ? 'On' : 'To'}><Input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
        {view === 'profit' && availableBranches.length > 1 && <Field label="Store"><Select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">All stores</option>{availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
        <Button disabled={!rows.length} onClick={() => window.print()}>Print</Button>
        <Button disabled={!rows.length} onClick={() => downloadCsv(`${view}-${to}.csv`, [VIEWS[view], period], rows.map((r) => (r.head ? [r.head] : [r.label, ...r.cells])))}>Download</Button>
      </div>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <div className="panel w-fit max-w-full min-w-[min(100%,680px)] overflow-x-auto p-5 md:p-8"><h2 className="font-display text-[26px] font-semibold leading-tight">{VIEWS[view]}</h2><Muted>{period}</Muted>{rows.length ? sheet : <p className="text-[14.5px] mt-4">Nothing recorded in these dates.</p>}</div>}
      <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-6 max-w-[640px]">
        {view === 'profit' && branch ? 'Wages and other entries that belong to no store are left out when you pick one store. ' : ''}
        Worked out live from your sales, payments, stock, expenses and payroll. A sale counts once it is fully paid or put on a customer’s account. Goods on open tickets stay under Stock until then, so Stock here can be a little higher than your shelf count. Opening balances from before Sellaris go in Other money moves.
      </p>
      {rows.length > 0 && <PrintSheet><h1 className="text-[18px] font-medium">{staff.businessName}</h1><div>{VIEWS[view]}, {period}</div>{sheet}</PrintSheet>}
      {account && <Entries account={account} from={view === 'position' ? '2000-01-01' : from} to={to} onClose={() => setAccount(null)} />}
    </div>
  )
}

function build(view, { balances, flow }) {
  const of = (type) => balances.filter((b) => b.type === type)
  const show = (list, value) => list.filter((b) => Math.abs(value(b)) > 0.004).map((b) => ({ code: b.code, label: b.name, cells: [value(b)] }))
  const total = (label, n) => ({ label, cells: [n], total: true })
  const add = (list, value) => list.reduce((s, b) => s + value(b), 0)
  if (!balances.length) return []
  if (view === 'profit') {
    const up = (b) => -b.move
    const cost = of('expense').filter((b) => ['5000', '5100'].includes(b.code)); const running = of('expense').filter((b) => !cost.includes(b))
    const income = add(of('income'), up); const gross = income - add(cost, (b) => b.move)
    return [{ head: 'Income' }, ...show(of('income'), up), total('Total income', income), { head: 'Cost of what you sold' }, ...show(cost, (b) => b.move), total('Gross profit', gross),
      { head: 'Running costs' }, ...show(running, (b) => b.move), total('Total running costs', add(running, (b) => b.move)), total(gross - add(running, (b) => b.move) >= 0 ? 'Profit' : 'Loss', gross - add(running, (b) => b.move))]
  }
  if (view === 'position') {
    const close = (b) => b.closing; const flip = (b) => -b.closing
    const profit = -add([...of('income'), ...of('expense')], close)
    const owe = add(of('liability'), flip); const equity = add(of('equity'), flip) + profit
    return [{ head: 'What the business owns' }, ...show(of('asset'), close), total('Total owned', add(of('asset'), close)), { head: 'What it owes' }, ...show(of('liability'), flip), total('Total owed', owe),
      { head: 'What is yours' }, ...show(of('equity'), flip), { label: 'Profit kept in the business', cells: [profit] }, total('Total yours', equity), total('Owed plus yours', owe + equity)]
  }
  if (view === 'cash') {
    const money = of('asset').filter((b) => ['1000', '1010', '1020', '1030'].includes(b.code))
    const by = new Map()
    for (const f of flow) { const k = f.source === 'journal' ? f.memo : FLOW[f.source] || f.source; by.set(k, (by.get(k) || 0) + Number(f.amount)) }
    const lines = [...by].map(([label, n]) => ({ label, cells: [n] }))
    return [total('Money at the start', add(money, (b) => b.opening)), { head: 'Came in' }, ...lines.filter((l) => l.cells[0] > 0), { head: 'Went out' }, ...lines.filter((l) => l.cells[0] < 0), total('Money at the end', add(money, (b) => b.closing)),
      { head: 'Where it is' }, ...show(money, (b) => b.closing)]
  }
  const dr = add(balances.filter((b) => b.closing > 0), (b) => b.closing); const cr = -add(balances.filter((b) => b.closing < 0), (b) => b.closing)
  return [{ label: 'Account', cells: ['Debit', 'Credit'], total: true }, ...balances.filter((b) => Math.abs(b.closing) > 0.004).map((b) => ({ code: b.code, label: `${b.code.startsWith('E:') ? '' : `${b.code} `}${b.name}`, cells: b.closing > 0 ? [b.closing, null] : [null, -b.closing] })),
    { label: 'Total', cells: [dr, cr], total: true }]
}

function Entries({ account, from, to, onClose }) {
  const { staff } = useAuth()
  const { data, error, loading } = useLoad(() => rpc('account_entries', { p_tenant_id: staff.tenant_id, p_code: account.code, p_from: from, p_to: to }), [account.code, from, to])
  return (
    <Modal title={account.label} onClose={onClose} wide>
      <ErrorText>{error}</ErrorText>
      {loading ? <Loading /> : <DataTable rows={data || []} empty="No entries in these dates." columns={[
        { label: 'Date', get: (e) => fmtDate(e.day) }, { label: 'For', get: (e) => e.memo }, { label: 'Debit', right: true, get: (e) => (e.debit > 0 ? naira(e.debit) : '') }, { label: 'Credit', right: true, get: (e) => (e.credit > 0 ? naira(e.credit) : '') },
      ]} />}
    </Modal>
  )
}
