import { useState } from 'react'
import { rpc } from '@/lib/api'
import { callServer } from '@/lib/billing'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, GoodText, SaveBar, useSave } from '@/components/ui/Kit'

// Sends a receipt or an invoice to a customer's email address.
export function EmailButton({ kind, id, email = '' }) {
  const [to, setTo] = useState(null)
  const [sent, setSent] = useState(null)
  const [off, setOff] = useState(false)
  const { busy, error, save } = useSave()
  async function start() {
    const s = await callServer('notify', { action: 'status' }).catch(() => null)
    if (s && !s.email) setOff(true); else setTo(email || '')
  }
  if (off) return <p role="status" className="w-full text-[14px] text-[var(--ink-text-muted)]">Email is not connected yet. You can print it or send it by WhatsApp.</p>
  if (sent) return <GoodText>On its way to {sent}.</GoodText>
  if (to === null) return <Button size="sm" onClick={start}>Send by email</Button>
  return (
    <form className="w-full p-4 rounded-[var(--radius)] bg-[var(--surface-2)]" onSubmit={async (e) => { e.preventDefault(); if (await save(() => rpc('email_customer', { p_kind: kind, p_id: id, p_email: to }))) setSent(to.trim()) }}>
      <label className="block text-[14px] font-semibold mb-3">Customer’s email<Input type="email" className="mt-1.5" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" required /></label>
      <ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Send" onCancel={() => setTo(null)} />
    </form>
  )
}
