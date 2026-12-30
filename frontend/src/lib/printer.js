// Receipt printing over ESC/POS thermal printers.
// - Mobile: Web Bluetooth (Chrome/Edge on Android; NOT supported on
//   iOS Safari — a real hardware constraint, not a bug, worth knowing
//   before buying printers for iPhone-carrying staff).
// - Desktop: Web Serial (Chrome/Edge desktop, USB/cable connection).
//
// Both are real browser APIs requiring a user gesture (a button click)
// to open the device picker — can't be triggered automatically.

const ESC = 0x1b
const GS = 0x1d

function textEncoder() {
  return new TextEncoder()
}

// Thermal printers have no ₦ sign and print other symbols as junk.
const plain = (s) => String(s ?? '').replace(/₦/g, 'N').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').normalize('NFD').replace(/[^\x20-\x7e\n]/g, '')
const money = (n) => Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })
const WIDTH = 32
const pair = (l, r) => {
  const left = plain(l).slice(0, WIDTH - r.length - 1)
  return `${left}${' '.repeat(WIDTH - left.length - r.length)}${r}\n`
}

// Opens the cash drawer plugged into the printer.
const DRAWER = [ESC, 0x70, 0x00, 0x19, 0xfa]
export const drawerBytes = () => new Uint8Array(DRAWER)

// r is what till_receipt returns (or the same shape built offline).
export function buildReceiptBytes(r, { businessName, header, footer, openDrawer } = {}) {
  const enc = textEncoder()
  const out = []
  const push = (s) => out.push(...enc.encode(plain(s)))
  const raw = (...b) => out.push(...b)
  const rule = '-'.repeat(WIDTH) + '\n'

  raw(ESC, 0x40, ESC, 0x61, 0x01, ESC, 0x21, 0x10)
  push(`${businessName || ''}\n`)
  raw(ESC, 0x21, 0x00)
  if (r.branch) push(`${r.branch}\n`)
  if (header) push(`${header}\n`)
  raw(ESC, 0x61, 0x00)
  push(rule)
  if (r.receipt_no) push(`Receipt ${r.receipt_no}\n`)
  push(`${new Date(r.opened_at || Date.now()).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}\n`)
  if (r.table_label) push(`${r.table_label}\n`)
  if (r.staff) push(`Served by ${r.staff}\n`)
  if (r.wanted_at) push(`For ${new Date(r.wanted_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' })}\n`)
  push(rule)
  for (const l of r.lines) {
    push(pair(`${Number(l.qty)} x ${l.name}`, money(l.qty * l.unit_price)))
    for (const m of l.modifiers || []) push(`   ${m.name}\n`)
    if (l.note) push(`   ${l.note}\n`)
    for (const s of l.serials || []) push(`   S/N ${s.serial}\n${s.warranty_until ? `   Warranty to ${s.warranty_until}\n` : ''}`)
  }
  push(rule)
  push(pair('Subtotal', money(r.subtotal)))
  if (r.discount > 0) push(pair('Discount', `-${money(r.discount)}`))
  push(pair('VAT', money(r.vat)))
  raw(ESC, 0x21, 0x10)
  push(pair('TOTAL N', money(r.total)))
  raw(ESC, 0x21, 0x00)
  for (const p of (r.payments || []).filter((x) => x.status !== 'rejected')) push(pair(`${p.method}${p.status === 'pending' ? ' (to confirm)' : ''}`, money(p.amount)))
  const tips = (r.payments || []).filter((x) => x.status !== 'rejected').reduce((s, p) => s + Number(p.tip || 0), 0)
  if (tips > 0) push(pair('Tip, thank you', money(tips)))
  for (const f of r.refunds || []) push(pair('Refund', `-${money(f.amount)}`))
  push('\n')
  raw(ESC, 0x61, 0x01)
  push(`${footer || 'Thank you!'}\nPowered by Sellaris\n\n\n`)
  if (openDrawer) raw(...DRAWER)
  raw(GS, 0x56, 0x00)
  return new Uint8Array(out)
}

// A paper order for the kitchen or bar when the internet is down. No prices.
export function buildOrderBytes({ label, by, at, lines, allergy }) {
  const enc = textEncoder(); const out = []
  const push = (s) => out.push(...enc.encode(plain(s)))
  out.push(ESC, 0x40, ESC, 0x61, 0x01, ESC, 0x21, 0x30); push(`${label}\n`)
  out.push(ESC, 0x21, 0x00, ESC, 0x61, 0x00); push(`${new Date(at || Date.now()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}, ${by}\n${'-'.repeat(WIDTH)}\n`)
  if (allergy) { out.push(ESC, 0x21, 0x10); push(`*** ALLERGY: ${allergy} ***\n${'-'.repeat(WIDTH)}\n`); out.push(ESC, 0x21, 0x00) }
  for (const l of lines) {
    out.push(ESC, 0x21, 0x10); push(`${Number(l.qty)} x ${l.name}\n`); out.push(ESC, 0x21, 0x00)
    for (const m of l.modifiers || []) push(`   ${m.name}\n`)
    if (l.note) push(`   ** ${l.note}\n`)
  }
  push('\nAlready made by hand? It will also\nshow on the screen later.\n\n\n')
  out.push(GS, 0x56, 0x00)
  return new Uint8Array(out)
}

export function receiptText(r, businessName) {
  const lines = r.lines.map((l) => `${Number(l.qty)} x ${l.name}${l.modifiers?.length ? ` (${l.modifiers.map((m) => m.name).join(', ')})` : ''}: ₦${money(l.qty * l.unit_price)}`)
  return [`*${businessName || 'Receipt'}*`, r.receipt_no ? `Receipt ${r.receipt_no}` : null, '', ...lines, '',
    r.discount > 0 ? `Discount: -₦${money(r.discount)}` : null, `VAT: ₦${money(r.vat)}`, `*Total: ₦${money(r.total)}*`, '', 'Thank you!'].filter((x) => x !== null).join('\n')
}

// Standard printer service UUIDs vary by manufacturer; this is a
// commonly used generic serial service UUID pattern for ESC/POS
// Bluetooth printers. Real hardware may need its UUID substituted here.
const PRINTER_SERVICE_UUID = '000018f0-0000-1000-8000-00805f9b34fb'
const PRINTER_CHARACTERISTIC_UUID = '00002af1-0000-1000-8000-00805f9b34fb'

export async function printViaBluetooth(bytes) {
  if (!navigator.bluetooth) {
    throw new Error('Web Bluetooth is not supported on this browser/device. Try Chrome on Android, or use a cable connection instead.')
  }
  const device = await navigator.bluetooth.requestDevice({
    filters: [{ services: [PRINTER_SERVICE_UUID] }],
  })
  const server = await device.gatt.connect()
  const service = await server.getPrimaryService(PRINTER_SERVICE_UUID)
  const characteristic = await service.getCharacteristic(PRINTER_CHARACTERISTIC_UUID)

  // Bluetooth characteristics have a small MTU — chunk the payload.
  const CHUNK_SIZE = 180
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    await characteristic.writeValue(bytes.slice(i, i + CHUNK_SIZE))
  }
}

export async function printViaSerial(bytes) {
  if (!navigator.serial) {
    throw new Error('Web Serial is not supported on this browser. Use Chrome or Edge on desktop.')
  }
  const port = await navigator.serial.requestPort()
  await port.open({ baudRate: 9600 })
  const writer = port.writable.getWriter()
  await writer.write(bytes)
  writer.releaseLock()
  await port.close()
}
