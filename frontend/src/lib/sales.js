import { supabase } from '@/lib/supabase'
import { getAll } from '@/lib/api'
import { saleTotals } from '@/lib/money'

// Start and end of a day in Nigeria, which has no daylight saving.
export const dayStart = (d) => new Date(`${d}T00:00:00+01:00`).toISOString()
export const dayEnd = (d) => new Date(`${d}T23:59:59.999+01:00`).toISOString()
export const lagosDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })

// Finished sales in a range. A sale on a customer's account counts on the day
// it was put there, the same as in Accounts.
export async function loadSales(tenantId, from, to, extra = '', costed = true) {
  const a = dayStart(from); const b = dayEnd(to)
  const orders = await getAll(() => supabase.from('orders')
    .select(`id, receipt_no, table_label, closed_at, on_account_at, discount_type, discount_value, discount_reason, vat_rate, order_items:${costed ? 'order_items_costed' : 'order_items'}(qty, unit_price${costed ? ', unit_cost, unit_size' : ''}, items(name, categories(name)))${extra}`)
    .eq('tenant_id', tenantId).in('status', ['settled', 'on_account'])
    .or(`and(on_account_at.is.null,closed_at.gte."${a}",closed_at.lte."${b}"),and(on_account_at.gte."${a}",on_account_at.lte."${b}")`)
    .order('id'))
  return orders.map((o) => {
    const lines = o.order_items
    const t = saleTotals(lines.map((l) => ({ qty: Number(l.qty), price: Number(l.unit_price) })), Number(o.vat_rate || 0), o.discount_type && { type: o.discount_type, value: o.discount_value })
    return { ...o, ...t, at: o.on_account_at || o.closed_at, cost: lines.reduce((s, l) => s + l.qty * (l.unit_cost || 0), 0) }
  }).sort((x, y) => (x.at < y.at ? 1 : -1))
}
export const loadRefunds = (tenantId, from, to) => getAll(() => supabase.from('refunds').select('id, amount, created_at').eq('tenant_id', tenantId).gte('created_at', dayStart(from)).lte('created_at', dayEnd(to)).order('id'))
export const loadPayments = (tenantId, from, to) => getAll(() => supabase.from('payments').select('id, amount, method, orders!inner(tenant_id)').eq('orders.tenant_id', tenantId).eq('status', 'confirmed').gte('confirmed_at', dayStart(from)).lte('confirmed_at', dayEnd(to)).order('id'))
