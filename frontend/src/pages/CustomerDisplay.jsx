import { useEffect, useState } from 'react'
import { naira } from '@/lib/format'
import { Logo } from '@/components/ui/Logo'

// Second screen for the customer. Opened from the till on the same computer.
export default function CustomerDisplay() {
  const [s, setS] = useState(null)
  useEffect(() => {
    const ch = new BroadcastChannel('sellaris-display')
    ch.onmessage = (e) => { if (e.data !== 'hello') setS(e.data) }
    ch.postMessage('hello')
    return () => ch.close()
  }, [])
  const lines = s?.lines || []
  return (
    <div className="min-h-screen bg-[var(--violet)] text-white flex flex-col p-8 md:p-12">
      <div className="flex justify-between items-center mb-8"><span className="text-[24px] font-medium">{s?.business || 'Welcome'}</span><Logo white className="h-8" /></div>
      {lines.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[36px] md:text-[56px] text-center">{s?.thanks ? 'Thank you!' : 'Welcome'}</div>
      ) : (
        <>
          <ul className="flex-1 overflow-auto text-[20px] md:text-[26px] divide-y divide-white/20">
            {lines.map((l) => <li key={l.key} className="py-3 flex justify-between gap-6"><span>{l.qty} × {l.name}</span><span className="tabular-nums">{naira(l.qty * l.price)}</span></li>)}
          </ul>
          {s.discount > 0 && <div className="flex justify-between text-[20px] pt-4"><span>Discount</span><span>-{naira(s.discount)}</span></div>}
          <div className="flex justify-between text-[20px] pt-2 text-white/80"><span>VAT</span><span>{naira(s.vat)}</span></div>
          <div className="flex justify-between items-baseline text-[36px] md:text-[60px] font-medium pt-2"><span>Total</span><span className="tabular-nums">{naira(s.total)}</span></div>
        </>
      )}
    </div>
  )
}
