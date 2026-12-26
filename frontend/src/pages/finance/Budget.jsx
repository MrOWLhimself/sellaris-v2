import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { fmtMonth, naira, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, GoodText, Heading, Loading, Muted, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

const move = (m, n) => { const d = new Date(`${m}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10) }
const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0)

export default function Budget() {
  const { staff } = useAuth()
  const [month, setMonth] = useState(`${today().slice(0, 7)}-01`)
  const [edit, setEdit] = useState(null)
  const [said, setSaid] = useState(null)
  const { busy, error: bad, save } = useSave()
  const { data, error, loading, reload } = useLoad(() => rpc('budget_report', { p_tenant_id: staff.tenant_id, p_month: month }), [staff.tenant_id, month])
  if (loading && !data) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const go = (n) => { setMonth(move(month, n)); setEdit(null); setSaid(null) }
  const start = () => { setSaid(null); setEdit(Object.fromEntries(data.map((r) => [r.code, r.budget == null ? '' : String(Number(r.budget))]))) }
  const fillLast = () => setEdit(Object.fromEntries(data.map((r) => [r.code, edit[r.code] || (Number(r.before) > 0 ? String(Math.ceil(Number(r.before) / 1000) * 1000) : '')])))
  async function submit(e) {
    e.preventDefault()
    const lines = data.filter((r) => edit[r.code] !== '' && Number(edit[r.code]) !== Number(r.budget ?? NaN) || (edit[r.code] === '' && r.budget != null && Number(r.budget) !== 0)).map((r) => ({ code: r.code, amount: Number(edit[r.code]) || 0 }))
    if (await save(() => (lines.length ? rpc('save_budget', { p_tenant_id: staff.tenant_id, p_month: month, p_lines: lines }) : null))) { setEdit(null); setSaid(`Saved. It holds from ${fmtMonth(month)} until you change it.`); reload() }
  }
  const income = data.filter((r) => r.type === 'income'); const out = data.filter((r) => r.type === 'expense')
  const planned = data.some((r) => Number(r.budget) > 0)
  const left = sum(out, 'budget') - sum(out.filter((r) => Number(r.budget) > 0), 'actual')
  return (
    <div className="max-w-[820px]">
      <PageIntro action={!edit && <Button variant="primary" onClick={start}>{planned ? 'Change budget' : 'Set a budget'}</Button>}>Decide what each month should bring in and cost. Sellaris fills in the real figures, and warns you at 80% and again if you go over.</PageIntro>
      <div className="flex items-center gap-2 mb-5"><Button className="px-3" aria-label="Month before" onClick={() => go(-1)}>‹</Button><span className="text-[15px] font-semibold min-w-[150px] text-center">{fmtMonth(month)}</span><Button className="px-3" aria-label="Month after" onClick={() => go(1)}>›</Button></div>
      <ErrorText>{bad || error}</ErrorText><GoodText>{said}</GoodText>
      {!edit && planned && <p className="mb-6 text-[15px]">{left >= 0 ? <><span className="font-display text-[26px] font-semibold">{naira(left)}</span> left to spend this month.</> : <><span className="font-display text-[26px] font-semibold text-[var(--danger)]">{naira(-left)}</span> over what you planned to spend.</>}</p>}
      <form onSubmit={submit}>{edit && <Button type="button" size="sm" className="mb-4" onClick={fillLast}>Fill empty ones from last month</Button>}
        {[['Money in', income, true], ['Money out', out, false]].map(([title, rows, good]) => <section key={title} className="mb-8"><Heading>{title}</Heading><ul className="panel divide-y divide-[var(--line)]">{rows.map((r) => <Row key={r.code} {...{ r, good }} value={edit?.[r.code]} onChange={edit && ((v) => setEdit({ ...edit, [r.code]: v }))} />)}</ul></section>)}
        {edit && <SaveBar busy={busy} label="Save budget" onCancel={() => setEdit(null)} />}</form>
    </div>
  )
}
function Row({ r, good, value, onChange }) {
  const budget = Number(r.budget || 0); const actual = Number(r.actual); const part = budget > 0 ? actual / budget : 0
  const colour = good ? 'var(--success)' : part > 1 ? 'var(--danger)' : part >= 0.8 ? 'var(--warning)' : 'var(--violet)'
  return (
    <li className="px-4 py-3">
      <div className="flex items-center justify-between gap-4 text-[14px]"><span className="min-w-0">{r.name}{onChange && <Muted className="block">Last month {naira(r.before)}</Muted>}</span>
        {onChange ? <Input type="number" min="0" step="any" inputMode="decimal" aria-label={`Budget for ${r.name}`} className="w-[150px] text-right" value={value} placeholder="No plan" onChange={(e) => onChange(e.target.value)} />
          : <span className="text-right tabular-nums"><span className="font-semibold">{naira(actual)}</span><Muted className="block">{budget > 0 ? `of ${naira(budget)}` : 'no plan'}</Muted></span>}</div>
      {!onChange && budget > 0 && <div className="mt-2 flex items-center gap-3"><div className="flex-1 h-2 rounded-full bg-[var(--surface-3)] overflow-hidden" aria-hidden="true"><div className="h-full rounded-full" style={{ width: `${Math.min(Math.max(part, 0), 1) * 100}%`, backgroundColor: colour }} /></div><span className="text-[12.5px] w-[92px] text-right tabular-nums">{part > 1 && !good ? `${naira(actual - budget)} over` : `${Math.round(part * 100)}%`}</span></div>}
    </li>
  )
}
