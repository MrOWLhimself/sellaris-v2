export const naira = (n) => `${Number(n) < 0 ? '-' : ''}₦${Math.abs(Number(n || 0)).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`

// Currencies a quotation can be in besides naira.
export const CURRENCIES = { USD: 'US dollars', GBP: 'British pounds', EUR: 'Euros', GHS: 'Ghana cedis', XOF: 'CFA francs', KES: 'Kenyan shillings', ZAR: 'South African rand' }
const SIGN = { USD: '$', GBP: '£', EUR: '€' }
export const money = (n, currency) => (currency ? `${Number(n) < 0 ? '-' : ''}${SIGN[currency] || `${currency} `}${Math.abs(Number(n || 0)).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : naira(n))

// Today's date where the business is, not in UTC (they differ after 11pm).
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
export const fmtDate = (d) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
export const fmtTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
export const fmtMonth = (d) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

export function downloadCsv(filename, headers, rows) {
  // A leading = + - @ would run as a formula when opened in Excel.
  const cell = (v) => {
    // Digits that must keep their leading zeros in Excel, such as account numbers.
    if (v?.digits !== undefined) return v.digits ? `"=""${v.digits.replace(/\D/g, '')}"""` : ''
    let s = v == null ? '' : String(v)
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const text = [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: filename }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// 0803… becomes 234803…, which is what WhatsApp links need.
export function whatsappLink(phone, text) {
  let p = (phone || '').replace(/\D/g, '')
  if (p.startsWith('0')) p = `234${p.slice(1)}`
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}

// The customer's page for a business. A table's code opens it with that table filled in.
export const menuLink = (slug, table) => `${window.location.origin}${window.location.pathname}#/menu/${slug}${table ? `?table=${encodeURIComponent(table)}` : ''}`

export const addDays = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86400000)
// The time of day in Nigeria, whatever the device is set to.
export const clock12 = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(/ ?([ap])m/i, (_, x) => ` ${x.toLowerCase()}m`)
export const longDay = (day) => new Date(`${day.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
export const dayIn = (at) => new Date(at).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
// "today at 5:00 pm", "Friday 2 January at 5:00 pm"
export const whenText = (at) => `${dayIn(at) === today() ? 'today' : dayIn(at) === addDays(today(), 1) ? 'tomorrow' : longDay(dayIn(at))} at ${clock12(at)}`
