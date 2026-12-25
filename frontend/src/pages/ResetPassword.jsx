import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field } from '@/components/ui/Kit'

export default function ResetPassword() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function submit(e) {
    e.preventDefault()
    if (password !== again) { setError('The two passwords are not the same.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(error.message); else navigate('/', { replace: true })
  }
  if (loading) return null
  if (!session) {
    return <AuthShell title="This link has expired" intro="Reset links work once and only for a short time."><Link to="/forgot-password" className="text-[14px] text-[var(--violet)]">Send a new link</Link></AuthShell>
  }
  return (
    <AuthShell title="Choose a new password" intro={`For ${session.user.email}`}>
      <form onSubmit={submit}>
        <Field label="New password" className="mb-4" hint="At least 8 characters"><Input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <Field label="Type it again" className="mb-4"><Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required /></Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
      </form>
    </AuthShell>
  )
}
