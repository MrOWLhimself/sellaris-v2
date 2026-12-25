import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { AuthShell } from '@/components/layout/AuthShell'
import { Logo } from '@/components/ui/Logo'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input, Label, Select } from '@/components/ui/Input'
import { BUSINESS_TYPES } from '@/lib/modules'

export default function Signup() {
  const { session, staff, signUp, signOut, refreshStaff } = useAuth()
  const navigate = useNavigate()
  // Someone opening an invite link joins a business instead of starting one.
  const [params] = useSearchParams()
  const invited = params.get('join')

  const [step, setStep] = useState(session ? 'business' : 'account')
  const [email, setEmail] = useState(invited || '')
  const [password, setPassword] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [businessType, setBusinessType] = useState('bar_lounge')
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)
  const [busy, setBusy] = useState(false)

  // Admin logins run the platform and never own a business.
  const userId = session?.user.id
  const [isAdmin, setIsAdmin] = useState(null) // null = still checking
  const [open, setOpen] = useState(true)
  useEffect(() => {
    let live = true
    supabase.rpc('signups_open').then(({ data }) => { if (live) setOpen(data !== false) })
    if (userId) supabase.rpc('is_platform_admin').then(({ data }) => { if (live) setIsAdmin(!!data) })
    return () => { live = false }
  }, [userId])

  // If this person was already attached to a business via a staff
  // invitation (the auth.users trigger runs on signup), skip the
  // "create a business" step entirely — they're joining one, not
  // starting one.
  useEffect(() => {
    if (session && staff) {
      navigate('/')
    }
  }, [session, staff, navigate])

  async function handleCreateAccount(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const { error } = await signUp(email.trim(), password)
    setBusy(false)
    if (error) { setError(error.message); return }
    setInfo(`Almost there. If we ask you to confirm your email, open the link we sent to ${email.trim()}, then sign in to continue.`)
  }

  async function handleCreateBusiness(e) {
    e.preventDefault()
    setError(null)
    if (!businessName.trim() || !ownerName.trim()) {
      setError('Enter your business name and your name.')
      return
    }
    setBusy(true)
    const { error } = await supabase.rpc('create_business', {
      p_business_name: businessName,
      p_business_type: businessType,
      p_owner_name: ownerName,
    })
    setBusy(false)
    if (error) { setError(error.message); return }
    await refreshStaff()
    navigate('/')
  }

  if (session && isAdmin === null) return null
  if (session && isAdmin) {
    return (
      <AuthShell title="This is an admin login" intro={`${session.user.email} runs the Sellaris platform, so it does not have a business of its own. Open admin, or sign out to use a business login.`}>
        <Button variant="primary" className="w-full mb-2" onClick={() => { window.location.href = 'https://sellarisapp.com/admin/' }}>Open admin</Button>
        <Button className="w-full" onClick={signOut}>Sign out</Button>
      </AuthShell>
    )
  }
  if (!open && !invited) {
    return (
      <AuthShell title="New sign-ups are closed for now" intro="We are not taking new businesses at the moment. Please check back soon.">
        {session ? <Button className="w-full" onClick={signOut}>Sign out</Button> : <Link to="/login" className="text-[13px] text-[var(--violet)]">Sign in to an existing business</Link>}
      </AuthShell>
    )
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[var(--violet)]">
      <Logo white className="h-11 mb-8" />
      <div className="w-full max-w-[420px] bg-[var(--surface)] border border-[var(--line)] rounded-[var(--radius-lg)] p-7">
        {step === 'account' && !session ? (
          <>
            <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1.5">
              {invited ? 'Join your team' : 'Start your free trial'}
            </h1>
            <p className="text-[13px] text-[var(--ink-text-muted)] mb-6">
              {invited ? 'Choose a password to create your Sellaris login. Keep the email your manager invited.' : 'Create your login first, then set up your business.'}
            </p>
            <form onSubmit={handleCreateAccount}>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mb-4" />
              <Label>Password</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" className="mb-4" />
              {error && <p className="text-[13px] text-[var(--danger)] mb-4">{error}</p>}
              {info && <p className="text-[13px] text-[var(--success)] mb-4">{info}</p>}
              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
                {busy ? 'Creating…' : 'Continue'}
              </Button>
            </form>
            <p className="text-[13px] text-[var(--ink-text-muted)] mt-4 text-center">
              Already have an account? <Link to="/login" className="text-[var(--violet-bright)]">Sign in</Link>
            </p>
          </>
        ) : (
          <>
            <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1.5">
              Tell us about your business
            </h1>
            <p className="text-[13px] text-[var(--ink-text-muted)] mb-6">
              We'll set up your warehouse and main store automatically.
            </p>
            <form onSubmit={handleCreateBusiness}>
              <Label>Your name</Label>
              <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required className="mb-4" />
              <Label>Business name</Label>
              <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} required className="mb-4" />
              <Label>Business type</Label>
              <Select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="mb-4">
                {BUSINESS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
              {error && <p className="text-[13px] text-[var(--danger)] mb-4">{error}</p>}
              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
                {busy ? 'Setting up…' : 'Create my business'}
              </Button>
            </form>
            <p className="text-[13px] text-[var(--ink-text-muted)] mt-4 text-center">
              Signed in as {session?.user.email}. Joining an existing business? Ask the owner to invite this email. <button onClick={signOut} className="text-[var(--violet)]">Sign out</button>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
