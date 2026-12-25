import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field } from '@/components/ui/Kit'

export default function ForgotPassword() {
  const { sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await sendPasswordReset(email.trim())
    setBusy(false)
    if (error) setError(error.message); else setSent(true)
  }
  return (
    <AuthShell title={sent ? 'Check your email' : 'Reset your password'}
      intro={sent ? `If ${email} has a Sellaris login, a link to choose a new password is on its way. Check the spam folder too.` : 'Enter the email you sign in with. We will send you a link to choose a new password.'}>
      {!sent && (
        <form onSubmit={submit}>
          <Field label="Email" className="mb-4"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? 'Sending…' : 'Send the link'}</Button>
        </form>
      )}
      <p className="text-[13px] mt-4 text-center"><Link to="/login" className="text-[var(--violet)]">Back to sign in</Link></p>
    </AuthShell>
  )
}
