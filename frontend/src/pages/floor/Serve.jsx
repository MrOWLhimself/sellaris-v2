import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate, useOutletContext } from 'react-router-dom'
import { BellRing, LayoutGrid, Moon } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { useFloor, useLive } from '@/context/FloorContext'
import { rpc } from '@/lib/api'
import { deviceKey, floorDay, floorToday, isFloorOnly, linesText, methodName, minutesSince } from '@/lib/floor'
import { naira } from '@/lib/format'
import { getAllQueuedSales, removeSale, retrySale } from '@/lib/offlineQueue'
import { syncPendingSales } from '@/lib/offlineSync'
import { sellingPlaces } from '@/lib/business'
import { buildOrderBytes, printViaBluetooth } from '@/lib/printer'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Loading, Modal, Muted, Stage } from '@/components/ui/Kit'

const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()
export const useServe = () => useOutletContext()

// The waitress's screens. They share one look at the floor, so every tab agrees.
export default function ServeLayout() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const home = useLive(() => (activeBranchId ? rpc('floor_home', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, p_device: deviceKey() }) : null), [staff.tenant_id, activeBranchId], `serve-${staff.id}-${activeBranchId}`)
  const wide = !isFloorOnly(staff)
  const ready = home.data?.ready.length || 0
  const tab = ({ isActive }) => `relative flex-1 h-[58px] flex flex-col items-center justify-center gap-1 text-[13px] ${isActive ? 'text-[var(--brand)] font-medium' : 'text-[var(--ink-text-muted)]'}`
  const seg = ({ isActive }) => `flex-1 h-10 rounded-[11px] flex items-center justify-center gap-2 text-[14.5px] whitespace-nowrap ${isActive ? 'bg-white text-[var(--brand)] font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.14)]' : 'text-[var(--ink-text-muted)] font-medium'}`
  const count = ready > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-[#F2B632] text-[#2A1D00] text-[13px] font-semibold leading-5 text-center">{ready}</span>
  if (!activeBranchId && !staff.branch_id) return <p className="p-5 text-[16px]">No store is assigned to you yet. Ask the owner.</p>
  if (home.loading || (!home.data && !home.error)) return <div className="p-4"><Loading /></div>
  if (!home.data) return <div className="p-5 max-w-[480px]"><p role="alert" className="text-[16px] mb-4">{home.error}</p><Button onClick={home.bump}>Try again</Button></div>
  return (
    <div className={wide ? 'max-w-[760px]' : 'flex-1 flex flex-col'}>
      <div className={wide ? '' : 'flex-1 w-full max-w-[760px] mx-auto p-4 pb-8'}>
        {wide && <><Stage title="Serve tables" />
          {/* The app already has a menu at the bottom here, so these three sit on top. */}
          <nav aria-label="Serve tables" className="no-print flex gap-1 p-1 mb-5 rounded-[14px] bg-[var(--surface-3)] md:max-w-[420px]"><NavLink to="/serve" end className={seg}><LayoutGrid size={17} />Tables</NavLink><NavLink to="/serve/ready" className={seg}>{count || <BellRing size={17} />}Ready</NavLink><NavLink to="/serve/night" className={seg}><Moon size={17} />My sales</NavLink></nav></>}
        <Unsent />
        <Outlet context={home} />
      </div>
      {!wide && <nav className="no-print sticky bottom-0 pad-b z-10 bg-[var(--surface)] border-t border-[var(--line-strong)] flex">
        <NavLink to="/serve" end className={tab}><LayoutGrid size={20} />Tables</NavLink>
        <NavLink to="/serve/ready" className={tab}><span className="relative"><BellRing size={20} />{ready > 0 && <span className="absolute -top-2 left-3 min-w-5 h-5 px-1 rounded-full bg-[#F2B632] text-[#2A1D00] text-[13px] font-semibold leading-5 text-center">{ready}</span>}</span>Ready</NavLink>
        <NavLink to="/serve/night" className={tab}><Moon size={20} />My sales</NavLink>
      </nav>}
    </div>
  )
}

// Orders this phone could not send. Nobody in the kitchen has seen them.
function Unsent() {
  const { staff } = useAuth()
  const { bump, tick } = useFloor()
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const look = useCallback(() => getAllQueuedSales().then((all) => setRows(all.filter((s) => s.rpc === 'floor_order' && s.staffId === staff.id))).catch(() => {}), [staff.id])
  useEffect(() => { look(); const t = setInterval(look, 3000); return () => clearInterval(t) }, [look, tick])
  async function send(s) { setBusy(s.localId); if (s.status === 'failed') await retrySale(s.localId); await syncPendingSales(sellingPlaces(staff)); await look(); bump(); setBusy(null) }
  async function print(s) { setError(null); try { await printViaBluetooth(buildOrderBytes({ label: s.payload.table_label || s.label, by: staff.name, at: s.createdAt, lines: s.cartLines, allergy: s.payload.allergy })) } catch (e) { if (e.name !== 'NotFoundError') setError(e.message) } }
  async function drop(s) { if (window.confirm(`Delete this order for ${s.label}? It was never sent.`)) { await removeSale(s.localId); look() } }
  if (!rows.length) return null
  return (
    <section className="mb-5 p-4 rounded-[var(--radius-lg)] bg-[var(--warning-bg)]">
      <h2 className="font-display text-[19px] font-semibold">Not sent yet</h2><p className="text-[14px] mb-3">The kitchen and bar have not seen {rows.length === 1 ? 'this order' : 'these orders'}. It sends by itself when the internet is back.</p>
      <ErrorText>{error}</ErrorText>
      {rows.map((s) => (
        <div key={s.localId} className="bg-[var(--surface)] rounded-[var(--radius)] p-3 mb-2"><div className="text-[15px] font-medium">{s.label}</div><div className="text-[14px] text-[var(--ink-text-muted)]">{linesText(s.cartLines)}</div>
          {s.errorMessage && <p role="alert" className="text-[14px] text-[var(--danger)] mt-1">{s.errorMessage}</p>}
          <div className="flex flex-wrap gap-2 mt-3"><Button disabled={!!busy} onClick={() => send(s)}>{busy === s.localId ? 'Sending…' : 'Send now'}</Button><Button onClick={() => print(s)}>Print for kitchen</Button>{s.status === 'failed' && <Button variant="ghost" onClick={() => drop(s)}>Delete</Button>}</div></div>
      ))}
    </section>
  )
}

export function TableList() {
  const { data } = useServe()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [choose, setChoose] = useState(null)
  const [note, setNote] = useState(null)
  const areas = [...new Set(data.tables.map((t) => t.area))]
  const at = (t) => data.open.filter((o) => same(o.table, t.name))
  const loose = data.open.filter((o) => o.mine && !data.tables.some((t) => same(o.table, t.name)))
  const fresh = (label) => navigate(`/serve/new/${encodeURIComponent(label)}`)
  function tap(t) {
    const bills = at(t); setNote(null)
    const mine = bills.filter((b) => b.mine)
    if (!bills.length) fresh(t.name)
    else if (bills.length === 1 && mine.length) navigate(`/serve/bill/${mine[0].id}`)
    else if (mine.length) setChoose({ name: t.name, bills: mine })
    else setNote({ text: `${bills[0].server || 'Someone else'} is serving ${t.name}.`, name: t.name })
  }
  return (
    <div>
      {areas.map((a) => (
        <section key={a} className="mb-6">{areas.length > 1 && <h2 className="font-display text-[19px] font-semibold mb-2.5">{a}</h2>}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">{data.tables.filter((t) => t.area === a).map((t) => <Tile key={t.name} table={t} bills={at(t)} onClick={() => tap(t)} />)}</div></section>
      ))}
      {note && <div role="status" className="mb-5 p-3.5 rounded-[var(--radius)] bg-[var(--surface-2)] text-[15px] flex flex-wrap items-center justify-between gap-2">{note.text}<Button onClick={() => fresh(note.name)}>Start a separate bill</Button></div>}
      {loose.length > 0 && <section className="mb-6"><h2 className="font-display text-[19px] font-semibold mb-2.5">{data.tables.length ? 'Your other bills' : 'Your bills'}</h2><div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">{loose.map((o) => <Tile key={o.id} table={{ name: o.label }} bills={[o]} onClick={() => navigate(`/serve/bill/${o.id}`)} />)}</div></section>}
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) fresh(name.trim()) }}>
        <label htmlFor="other" className="block text-[15px] font-medium mb-2">{data.tables.length ? 'Someone not at a table' : 'New bill'}</label>
        <div className="flex gap-2"><Input id="other" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name or table" className="h-12 text-[16px]" /><Button type="submit" className="h-12" disabled={!name.trim()}>Start</Button></div>
      </form>
      {choose && <Modal title={choose.name} onClose={() => setChoose(null)}><div className="grid gap-2">{choose.bills.map((b) => <Button key={b.id} className="h-14 justify-between" onClick={() => navigate(`/serve/bill/${b.id}`)}><span>Bill {b.no}</span><span>{naira(b.left)} to pay</span></Button>)}<Button variant="ghost" className="h-12" onClick={() => fresh(choose.name)}>Start another bill</Button></div></Modal>}
    </div>
  )
}

function Tile({ table, bills, onClick }) {
  const mine = bills.filter((b) => b.mine)
  const ready = mine.some((b) => b.ready > 0); const left = mine.reduce((s, b) => s + Number(b.left), 0); const pending = mine.reduce((s, b) => s + Number(b.pending), 0)
  const look = ready ? 'bg-[#F2B632] border-[#F2B632] text-[#2A1D00]' : mine.length ? 'bg-[var(--fill)] border-[var(--brand)] text-[var(--on-fill)]' : bills.length ? 'bg-[var(--surface-3)] border-transparent text-[var(--ink-text-muted)]' : 'bg-[var(--surface)] border-[var(--line)]'
  const line = mine.length ? (ready ? 'Ready to collect' : left <= 0 && pending > 0 ? 'Payment waiting' : naira(left)) : bills.length ? bills[0].server : `Free${table.seats ? `, ${table.seats} seats` : ''}`
  return <button type="button" onClick={onClick} className={`min-h-26 p-3.5 rounded-[20px] border shadow-[var(--shadow-card)] text-left active:scale-[0.98] transition-transform flex flex-col justify-between ${look}`}><span className="font-display text-[20px] font-semibold leading-tight break-words">{table.name}</span><span className="text-[14px] mt-2">{line}</span></button>
}

export function ReadyList() {
  const { data, bump } = useServe()
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  async function collect(r) { setBusy(r.order_id); setError(null); try { await rpc('floor_move', { p_lines: r.lines.map((l) => l.id), p_to: 'served' }); bump() } catch (e) { setError(e.message) } finally { setBusy(null) } }
  return (
    <div>
      <h1 className="font-display text-[20px] font-semibold mb-4">Ready to collect</h1><ErrorText>{error}</ErrorText>
      {!data.ready.length && <p className="text-[15px] text-[var(--ink-text-muted)]">Nothing is ready yet. Your phone will ring when it is.</p>}
      <ul className="grid gap-3">{data.ready.map((r) => (
        <li key={r.order_id} className="panel p-5">
          <div className="flex justify-between gap-3"><h2 className="font-display text-[20px] font-semibold">{r.label}</h2><span className="text-[14px] text-[var(--ink-text-muted)] pt-1">{minutesSince(r.since) < 1 ? 'just now' : `${minutesSince(r.since)} min ago`}</span></div>
          <ul className="my-2.5 text-[16px]">{r.lines.map((l) => <li key={l.id}>{Number(l.qty)} × {l.name} <Muted className="text-[14px]">{l.station === 'kitchen' ? 'kitchen' : 'bar'}</Muted></li>)}</ul>
          <Button variant="primary" className="w-full h-13 text-[16px]" disabled={busy === r.order_id} onClick={() => collect(r)}>Collected</Button>
        </li>
      ))}</ul>
    </div>
  )
}

export function MyNight() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const day = floorToday()
  const { data, error, loading } = useLive(() => rpc('floor_closing', { p_tenant_id: staff.tenant_id, p_branch_id: activeBranchId, ...floorDay(day) }), [staff.tenant_id, activeBranchId, day])
  if (loading) return <Loading />
  const me = (data || []).find((r) => r.staff_id === staff.id)
  const Line = ({ label, value, strong, warn }) => <div className={`flex justify-between py-3 border-b border-[var(--line)] ${strong ? 'text-[20px] font-medium' : 'text-[16px]'} ${warn ? 'text-[var(--danger)]' : ''}`}><dt>{label}</dt><dd>{value}</dd></div>
  return (
    <div>
      <h1 className="font-display text-[20px] font-semibold">My sales</h1><p className="text-[14px] text-[var(--ink-text-muted)] mb-3">Since 6 {new Date().getHours() < 6 ? 'yesterday' : 'this'} morning</p><ErrorText>{error}</ErrorText>
      {!me ? <p className="text-[15px] text-[var(--ink-text-muted)]">No sales yet.</p> : <>
        <dl className="ticket bg-white rounded-t-[10px] px-5 pt-2 pb-7"><Line strong label={`${me.bills} bill${me.bills === 1 ? '' : 's'}`} value={naira(me.sales)} /><Line label="Paid and confirmed" value={naira(me.confirmed)} />{Object.entries(me.ways).map(([m, v]) => <div key={m} className="flex justify-between py-1.5 pl-4 text-[14px] text-[var(--ink-text-muted)]"><dt>{methodName(m)}</dt><dd>{naira(v)}</dd></div>)}<Line label="Waiting to be confirmed" value={naira(me.waiting)} /><Line label="Not paid yet" value={naira(me.unpaid)} />{Number(me.tips) > 0 && <Line label="Tips for you" value={naira(me.tips)} />}</dl>
        {Number(me.cash) > 0 && <p className="mt-4 p-4 rounded-[var(--radius)] bg-[var(--danger-bg)] text-[16px]">Hand {naira(me.cash)} cash to the cashier.</p>}
        {me.open.length > 0 && <p className="mt-4 text-[14px] text-[var(--ink-text-muted)]">Still open: {me.open.map((o) => `${o.label} ${naira(o.left)}`).join(', ')}</p>}
      </>}
    </div>
  )
}
