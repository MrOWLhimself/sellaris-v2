import { canBarcode, code128 } from '@/lib/code128'

export function Barcode({ text, className = '', style }) {
  if (!canBarcode(text)) return null
  const { bars, width } = code128(text)
  return <svg role="img" aria-label={`Barcode ${text}`} viewBox={`-10 0 ${width + 20} 40`} preserveAspectRatio="none" shapeRendering="crispEdges" className={className} style={style}>{bars.map(([x, w]) => <rect key={x} x={x} y="0" width={w} height="40" fill="#000" />)}</svg>
}
