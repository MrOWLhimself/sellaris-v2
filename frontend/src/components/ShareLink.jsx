import { useState } from 'react'
import { whatsappLink } from '@/lib/format'
import { Button } from '@/components/ui/Button'

export const linkButton = 'inline-flex items-center justify-center h-10 md:h-9 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] bg-[var(--surface)] text-[14px] font-semibold hover:bg-[var(--surface-2)]'
// Copy a link or send it on WhatsApp.
export function ShareLink({ url, phone, text, whatsapp = 'Send on WhatsApp', onUse }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-wrap gap-2">
      <a className={linkButton} target="_blank" rel="noreferrer" href={whatsappLink(phone, `${text} ${url}`)} onClick={onUse}>{whatsapp}</a>
      <Button size="sm" type="button" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); onUse?.() }}>{copied ? 'Copied' : 'Copy link'}</Button>
    </div>
  )
}
