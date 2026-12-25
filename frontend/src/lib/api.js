import { supabase } from '@/lib/supabase'

// Supabase returns errors instead of throwing them; these throw, so no
// failed save can pass for a success.
export async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data
}
export async function get(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}
// Updates one row and makes sure the database really changed it.
export async function updateRow(table, id, changes) {
  const rows = await get(supabase.from(table).update(changes).eq('id', id).select('id'))
  if (!rows.length) throw new Error("Not saved: you don't have permission to change this.")
}

// Items that can hold stock: not removed, and not the parent of sizes or colours.
export function stockable(items) {
  const parents = new Set((items || []).map((i) => i.parent_item_id).filter(Boolean))
  return (items || []).filter((i) => !i.archived_at && !parents.has(i.id))
}

export async function getSettings(tenantId) {
  const t = await get(supabase.from('tenants').select('settings, payment_types, vat_rate, receipt_header, receipt_footer').eq('id', tenantId).maybeSingle())
  return { ...t, settings: t?.settings || {}, payment_types: t?.payment_types || ['cash', 'transfer', 'card'] }
}
// Changes only the given settings, leaving the others as they are now.
export async function patchSettings(tenantId, patch) {
  const { settings } = await getSettings(tenantId)
  await updateRow('tenants', tenantId, { settings: { ...settings, ...patch } })
}

// The database returns at most 1,000 rows at a time. This keeps asking until
// it has them all. build() must return a fresh query with a fixed order.
export async function getAll(build) {
  const rows = []
  for (;;) {
    const page = await get(build().range(rows.length, rows.length + 999))
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}
