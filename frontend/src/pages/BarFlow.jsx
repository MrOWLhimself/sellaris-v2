import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { get } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useBranch } from '@/context/BranchContext'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ErrorText, Loading, Muted } from '@/components/ui/Kit'

const COLUMNS = [
  { status: 'sent_to_bar', label: 'New orders', next: 'preparing', nextLabel: 'Start preparing' },
  { status: 'preparing', label: 'Preparing', next: 'ready', nextLabel: 'Mark ready' },
  { status: 'ready', label: 'Ready to serve', next: 'served', nextLabel: 'Mark served' },
]
const STATIONS = [['all', 'Everything'], ['bar', 'Bar'], ['kitchen', 'Kitchen']]
const STATION_KEY = 'sellaris-station'

export default function BarFlow() {
  const { staff } = useAuth()
  const { activeBranchId } = useBranch()
  const [lines, setLines] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [now, setNow] = useState(Date.now())
  // Each screen remembers whether it stands at the bar or in the kitchen.
  const [station, setStation] = useState(() => localStorage.getItem(STATION_KEY) || 'all')

  const load = useCallback(async () => {
    try {
      const data = await get(supabase
        .from('order_items')
        .select('id, qty, status, created_at, modifiers, note, items(name, categories(station)), orders!inner(id, table_label, tenant_id, branch_id, receipt_no)')
        .eq('orders.tenant_id', staff.tenant_id).eq('orders.branch_id', activeBranchId)
        .in('status', ['sent_to_bar', 'preparing', 'ready']).order('created_at'))
      setLines(data); setError(null)
    } catch (e) { setError(e.message) }
    setNow(Date.now())
    setLoading(false)
  }, [staff.tenant_id, activeBranchId])

  useEffect(() => {
    if (!activeBranchId) return
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [load, activeBranchId])

  async function advance(id, status) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)))
    const { error } = await supabase.from('order_items').update({ status }).eq('id', id)
    if (error) { setError(error.message); load() }
  }

  if (loading) return <Loading />
  const shown = lines.filter((l) => station === 'all' || (l.items?.categories?.station || 'bar') === station)

  return (
    <div>
      <div className="flex flex-wrap justify-between items-end gap-3 mb-5">
        <div>
          <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1">Orders to make</h1>
          <p className="text-[13px] text-[var(--ink-text-muted)]">Updates by itself every 5 seconds.</p>
        </div>
        <div className="flex gap-1 p-1 rounded-[var(--radius)] bg-[var(--surface-2)]">
          {STATIONS.map(([k, name]) => (
            <button key={k} aria-pressed={station === k} onClick={() => { setStation(k); localStorage.setItem(STATION_KEY, k) }}
              className={`px-3.5 h-9 rounded-[var(--radius-sm)] text-[13px] ${station === k ? 'bg-[var(--violet)] text-white' : 'text-[var(--ink-text-muted)]'}`}>{name}</button>
          ))}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {COLUMNS.map((col) => {
          const rows = shown.filter((l) => l.status === col.status)
          return (
            <section key={col.status}>
              <div className="flex items-center justify-between mb-3"><h2 className="text-[14px] font-medium">{col.label}</h2><Badge>{rows.length}</Badge></div>
              <div className="flex flex-col gap-2">
                {rows.length === 0 && <p className="text-[13px] text-[var(--ink-text-muted)] bg-[var(--surface-2)] rounded-[var(--radius)] p-4 text-center">Nothing here</p>}
                {rows.map((l) => {
                  const mins = Math.max(0, Math.floor((now - new Date(l.created_at)) / 60000))
                  return (
                    <div key={l.id} className="bg-[var(--surface-2)] border border-[var(--line)] rounded-[var(--radius)] p-3.5">
                      <div className="flex justify-between items-start gap-2 text-[15px] font-medium"><span>{Number(l.qty)} × {l.items?.name}</span>
                        <Badge tone={mins >= 15 ? 'danger' : mins >= 8 ? 'warning' : 'neutral'}>{mins} min</Badge></div>
                      {l.modifiers?.length > 0 && <div className="text-[13px]">{l.modifiers.map((m) => m.name).join(', ')}</div>}
                      {l.note && <div className="text-[13px] text-[var(--danger)]">{l.note}</div>}
                      <Muted className="block mb-3">{l.orders?.table_label || `Receipt ${l.orders?.receipt_no}`}</Muted>
                      <Button variant="primary" className="w-full" onClick={() => advance(l.id, col.next)}>{col.nextLabel}</Button>
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
