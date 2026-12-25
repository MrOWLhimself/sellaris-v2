import Papa from 'papaparse'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
// Nigerian banks write the day first: 05/12/2026, 05-Dec-2026 or 2026-12-05.
export function readDate(s) {
  const t = String(s || '').trim()
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  let y, mo, d
  if (m) [, y, mo, d] = m.map(Number)
  else if ((m = t.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{2,4})/))) [, d, mo, y] = m.map(Number)
  else if ((m = t.match(/^(\d{1,2})[/.\- ]([A-Za-z]{3})[A-Za-z]*[/.\- ,]+(\d{2,4})/))) { d = Number(m[1]); mo = MONTHS.indexOf(m[2].toLowerCase()) + 1; y = Number(m[3]) } else return null
  if (y < 100) y += 2000
  const x = new Date(Date.UTC(y, mo - 1, d))
  return x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null
}
export function readAmount(s) {
  const t = String(s ?? '').trim()
  if (!t) return 0
  const minus = /^\(.*\)$/.test(t) || /-/.test(t) || /\bDR\b/i.test(t)
  const n = Number(t.replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? (minus ? -n : n) : 0
}

// Banks put their address above the table, so look for the heading row.
export async function readStatement(file) {
  const rows = await new Promise((ok, no) => Papa.parse(file, { skipEmptyLines: true, complete: (r) => ok(r.data), error: no }))
  const at = rows.slice(0, 40).findIndex((r) => r.some((c) => /date/i.test(c)) && r.some((c) => /debit|credit|amount|withdraw|deposit|money/i.test(c)))
  if (at < 0) throw new Error('No heading row with a date and an amount was found. Save the statement as a CSV file and try again.')
  const heads = rows[at].map((h) => String(h).trim())
  const find = (re) => heads.findIndex((h) => re.test(h))
  const col = { date: find(/date/i), text: find(/desc|narrat|detail|remark|particular/i), out: find(/debit|withdraw|money out|paid out/i), in: find(/credit|deposit|money in|paid in/i), amount: find(/amount/i) }
  if (col.text < 0) throw new Error('No description column was found in this file.')
  let skipped = 0
  const lines = []
  for (const r of rows.slice(at + 1)) {
    const day = readDate(r[col.date])
    const amount = col.in >= 0 && col.out >= 0 ? Math.abs(readAmount(r[col.in])) - Math.abs(readAmount(r[col.out])) : readAmount(r[col.amount])
    if (day && amount) lines.push({ day, description: String(r[col.text] || 'No description').trim() || 'No description', amount: Math.round(amount * 100) / 100 })
    else if (r.some((c) => String(c).trim())) skipped++
  }
  if (!lines.length) throw new Error('No transactions were found in this file.')
  return { lines, skipped }
}

// Pairs each statement line with a record of the same amount within a week.
export function suggest(bank, books) {
  const free = [...books]
  const pairs = {}
  for (const b of [...bank].sort((x, y) => x.day.localeCompare(y.day))) {
    let best = -1; let gap = 8
    free.forEach((k, i) => {
      const days = Math.abs(new Date(k.day) - new Date(b.day)) / 86400000
      if (Number(k.amount) === Number(b.amount) && days < gap) { best = i; gap = days }
    })
    if (best >= 0) pairs[b.id] = free.splice(best, 1)[0]
  }
  return pairs
}
