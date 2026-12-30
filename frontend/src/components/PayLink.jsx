import { useEffect, useState } from 'react'
import { shopPay } from '@/lib/billing'
import { naira, whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { ErrorText, GoodText, Muted } from '@/components/ui/Kit'
import { QrCode } from '@/components/QrCode'

// Shows a code the customer scans to pay on their own phone, and notices when they have.
export function PayLink({ kind, id, amount, phone, business, onPaid, onClose }) {
  const [link, setLink] = useState(null)
  const [error, setError] = useState(null)
  const [paid, setPaid] = useState(false)
  const [checking, setChecking] = useState(false)
  useEffect(() => { let live = true; shopPay({ action: 'link', kind, id, amount }).then((l) => live && setLink(l)).catch((e) => live && setError(e.message)); return () => { live = false } }, [kind, id, amount])
  async function check(quiet) {
    if (!quiet) setChecking(true)
    try { const r = await shopPay({ action: 'check', reference: link.reference }); if (r.paid) { setPaid(true); onPaid?.() } else if (!quiet) setError('Not paid yet. Ask the customer to finish on their phone.') } catch (e) { if (!quiet) setError(e.message) } finally { if (!quiet) setChecking(false) }
  }
  useEffect(() => {
    if (!link || paid) return
    const t = setInterval(() => check(true), 6000)
    return () => clearInterval(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link, paid])
  if (paid) return <div><GoodText>{naira(link.amount)} paid.</GoodText><Button onClick={onClose}>Done</Button></div>
  return (
    <div className="mt-3 p-4 bg-[var(--surface-2)] rounded-[var(--radius)] text-center">
      <ErrorText>{error}</ErrorText>
      {!link ? !error && <Muted>Making the payment code…</Muted> : (
        <>
          <p className="text-[15px] font-medium mb-3">Scan to pay {naira(link.amount)}</p>
          <div className="flex justify-center mb-3"><QrCode text={link.url} label="Code to scan and pay" /></div>
          <Muted className="block mb-4">This checks by itself every few seconds.</Muted>
          <div className="flex flex-wrap justify-center gap-2">
            <a className="inline-flex items-center h-10 md:h-8 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px] font-medium" target="_blank" rel="noreferrer" href={whatsappLink(phone, `Pay ${naira(link.amount)} to ${business} here: ${link.url}`)}>Send on WhatsApp</a>
            <Button size="sm" disabled={checking} onClick={() => { setError(null); check(false) }}>{checking ? 'Checking…' : 'Check now'}</Button>
          </div>
        </>
      )}
      <button type="button" className="text-[14px] text-[var(--ink-text-muted)] mt-4" onClick={onClose}>Close</button>
    </div>
  )
}
