import qrcode from 'qrcode-generator'

export function QrCode({ text, size = 220, label }) {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make()
  const n = qr.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`
  return <svg role="img" aria-label={label || 'QR code'} width={size} height={size} viewBox={`0 0 ${n + 6} ${n + 6}`} shapeRendering="crispEdges" className="bg-white rounded-[var(--radius)]"><path d={d} fill="#000" /></svg>
}
