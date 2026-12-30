import { supabase } from '@/lib/supabase'
import { getSalesDueForSync, removeSale, markSaleFailed } from '@/lib/offlineQueue'
import { logAudit } from '@/lib/audit'
import { isNetworkError } from '@/lib/errors'
import { deviceKey } from '@/lib/floor'

// Attempts to replay every pending sale against the real database via
// the SAME atomic RPC the online POS flow uses — order + all line
// items succeed together or not at all, and the idempotency key means
// a sale that partially synced before a connection drop can be safely
// retried without ever creating a duplicate order.
//
// A lost connection leaves the sale pending. Any other refusal (e.g. stock
// ran out while this device was offline) marks it 'failed' with the real
// reason, keeps it visible, and tries again later on a growing delay.
let running = null

// One run at a time, so the timer and a manual retry can't overlap.
// places: each business where this person sells, as { id, staffId }.
export function syncPendingSales(places) {
  if (!running) running = runSync(places).finally(() => { running = null })
  return running
}

async function runSync(places) {
  if (!navigator.onLine || !places.length) return { synced: 0, failed: 0 }

  const due = await getSalesDueForSync(places)
  let synced = 0
  let failed = 0

  for (const sale of due) {
    try {
      if (sale.payload) {
        const { error } = await supabase.rpc(sale.rpc || 'till_sale', { p_tenant_id: sale.tenantId, p_branch_id: sale.branchId, p_sale: sale.payload, p_key: sale.idempotencyKey, ...(sale.rpc ? { p_device: deviceKey() } : {}) })
        if (error) throw error
        await removeSale(sale.localId)
        synced++
        continue
      }

      // Sales queued by the earlier version of the till.
      let customerId = sale.customerId || null

      // Customer lookup couldn't happen while offline — do it now.
      if (!customerId && sale.customerPhone) {
        const { data: existing, error: lookupErr } = await supabase
          .from('customers')
          .select('id')
          .eq('tenant_id', sale.tenantId)
          .eq('phone', sale.customerPhone)
          .maybeSingle()
        if (lookupErr) throw lookupErr

        if (existing) {
          customerId = existing.id
        } else {
          const { data: created } = await supabase
            .from('customers')
            .insert({ tenant_id: sale.tenantId, name: sale.customerPhone, phone: sale.customerPhone })
            .select('id')
            .single()
          customerId = created?.id || null
        }
      }

      const { error: saleErr } = await supabase.rpc('create_pos_sale', {
        p_tenant_id: sale.tenantId,
        p_branch_id: sale.branchId,
        p_table_label: sale.tableLabel,
        p_order_type: sale.orderType || 'walk_in',
        p_customer_id: customerId,
        p_items: sale.cartLines.map((l) => ({ item_id: l.id, qty: l.qty, unit_price: l.price })),
        p_idempotency_key: sale.idempotencyKey,
      })

      if (saleErr) throw saleErr

      await removeSale(sale.localId)
      synced++
    } catch (e) {
      if (isNetworkError(e)) break // still offline: leave the rest for the next run
      await markSaleFailed(sale.localId, e.message || 'Sync failed')
      // Logged centrally too — a local device's IndexedDB is invisible
      // to an owner checking on things remotely. This is what makes a
      // sync failure a MONITORABLE event instead of something only
      // visible if someone happens to be standing at that exact till.
      // First failure only, so automatic retries don't flood the log.
      if (!sale.attempts) {
        logAudit('offline_sale_sync_failed', {
          error: e.message,
          total: sale.total,
          itemCount: sale.cartLines?.length,
        }, sale.tenantId)
      }
      failed++
    }
  }

  return { synced, failed }
}

// Call once on app start, then keep retrying: on every 'online' event,
// and on a slow background interval in case the browser's online
// event doesn't fire reliably (happens on some mobile networks).
export function startSyncEngine(places, onSyncComplete) {
  const run = async () => {
    const result = await syncPendingSales(places)
    if (result.synced > 0 || result.failed > 0) onSyncComplete?.(result)
  }

  run()
  window.addEventListener('online', run)
  const interval = setInterval(run, 30000)

  return () => {
    window.removeEventListener('online', run)
    clearInterval(interval)
  }
}
