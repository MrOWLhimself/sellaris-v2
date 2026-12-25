// Same sums as app_private.order_amounts in the database: discount to the
// kobo, then one total in whole naira. Worked in whole kobo to avoid drift.
export function saleTotals(lines, vatRate, discount) {
  const sub = lines.reduce((s, l) => s + Math.round(l.qty * l.price * 100), 0)
  const v = Number(discount?.value) || 0
  const off = Math.min(sub, discount?.type === 'percent' ? Math.round((sub * v) / 100) : Math.round(v * 100))
  const net = sub - off
  const total = Math.round((net * (10000 + Math.round(vatRate * 10000))) / 1000000)
  return { subtotal: sub / 100, discount: off / 100, net: net / 100, vat: total - net / 100, total }
}

// Scale labels: 2X, then a 5-digit item code, then grams, then a check digit.
export function readWeightBarcode(code) {
  if (!/^2\d{12}$/.test(code)) return null
  const d = [...code].map(Number)
  const sum = d.slice(0, 12).reduce((s, n, i) => s + n * (i % 2 ? 3 : 1), 0)
  if ((10 - (sum % 10)) % 10 !== d[12]) return null
  const qty = Math.round(Number(code.slice(7, 12)) / 10) / 100
  return qty > 0 ? { itemCode: code.slice(2, 7), qty } : null
}
