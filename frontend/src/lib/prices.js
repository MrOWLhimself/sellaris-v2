// Works out one price the same way the database does (app_private.sale_price): the customer's own price
// for the item, or the list's percent off in whole naira, or the usual price. Extras are added after.
export function listPrice(till, listId, itemId, unitId, base) {
  const list = listId && till?.priceLists?.find((l) => l.id === listId)
  if (!list) return base
  const own = till.listPrices.find((p) => p.list_id === listId && p.item_id === itemId && (p.unit_id || null) === (unitId || null))
  if (own) return Number(own.price)
  const pct = Number(list.percent_off)
  return pct > 0 ? Math.round((Math.round(base * 100) * Math.round((100 - pct) * 100)) / 1000000) : base
}
