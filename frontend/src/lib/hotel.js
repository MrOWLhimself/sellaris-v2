import { rpc } from '@/lib/api'

// HotelPass gives out the rooms, so a change is made there first. This phone or computer carries a signed request to it
// and brings the signed answer back, which Sellaris checks before showing it.
export async function askHotel(tenantId, action, data = {}, key = crypto.randomUUID()) {
  const { url, key: apikey, message } = await rpc('hotel_ask', { p_tenant_id: tenantId, p_action: action, p_payload: data, p_key: key })
  let reply
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey }, body: JSON.stringify(message), signal: AbortSignal.timeout(20000) })
    if (!r.ok) throw new Error(String(r.status))
    reply = await r.json()
  } catch { throw new Error('HotelPass could not be reached. Check your internet and try again.') }
  return rpc('hotel_answer', { p_tenant_id: tenantId, p_sig: message.p_sig, p_reply: reply })
}
export const HOTEL_METHOD = { cash: 'Cash', transfer: 'Transfer', pos: 'POS machine', ticketpass: 'Paid online' }
