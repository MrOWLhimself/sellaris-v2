import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input, Label } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import Console from './Console'

// Deciding what to show only. Every platform function checks the admin
// list again in the database.
export default function AdminApp() {
  const { session, loading, signOut } = useAuth()
  const userId = session?.user?.id
  const [access, setAccess] = useState(null) // { userId, result: 'yes' | 'no' | 'error' }
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase.rpc('is_platform_admin').then(({ data, error }) => {
      if (!cancelled) setAccess({ userId, result: error ? 'error' : data ? 'yes' : 'no' })
    })
    return () => { cancelled = true }
  }, [userId, attempt])

  if (loading) return <Panel><p className="text-[14px]">Loading…</p></Panel>
  if (!session) return <SignIn />
  if (access?.userId !== userId) return <Panel><p className="text-[14px]">Checking your access…</p></Panel>
  if (access.result === 'yes') return <Console />

  return (
    <Panel>
      <h1 className="font-display text-[20px] font-semibold mb-2">
        {access.result === 'no' ? 'This account is not an admin' : 'Could not check your access'}
      </h1>
      <p className="text-[14px] text-[var(--ink-text-muted)] mb-6">
        {access.result === 'no'
          ? `You are signed in as ${session.user.email}. To run your business, use the Sellaris app instead.`
          : 'Check your internet connection, then try again.'}
      </p>
      <div className="flex gap-2">
        {access.result === 'no'
          ? <Button variant="primary" onClick={() => { window.location.href = 'https://v.sellarisapp.com' }}>Open the app</Button>
          : <Button variant="primary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}
        <Button onClick={signOut}>Sign out</Button>
      </div>
    </Panel>
  )
}

function SignIn() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await signIn(email, password)
    setBusy(false)
    if (error) setError(error.message)
  }

  return (
    <Panel>
      <h1 className="font-display text-[20px] font-semibold mb-6">Admin sign in</h1>
      <form onSubmit={submit}>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="mb-4" />
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mb-4" />
        {error && <p role="alert" className="text-[14px] text-[var(--danger)] mb-4">{error}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="text-[14px] mt-4 text-center"><a href="https://v.sellarisapp.com/#/forgot-password" className="text-[var(--violet)]">Forgot your password?</a></p>
    </Panel>
  )
}

function Panel({ children }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[var(--night)]">
      <Logo white className="h-11 mb-8" />
      <div className="w-full max-w-[400px] bg-[var(--surface)] rounded-[var(--radius-lg)] p-7">{children}</div>
    </div>
  )
}
