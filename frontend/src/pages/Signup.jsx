import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { AuthShell, PasswordInput } from '@/components/layout/AuthShell'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Field } from '@/components/ui/Kit'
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

  const account = step === 'account' && !session
  const alert = error && <p role="alert" className="text-[14px] text-[var(--danger)] bg-[var(--danger-bg)] rounded-[var(--radius-sm)] px-3.5 py-3">{error}</p>
  if (account) return (
    <AuthShell title={invited ? 'Join your team' : 'Start your free trial'}
      intro={invited ? 'Choose a password to create your Sellaris login. Keep the email your manager invited.' : 'First your login, then your business. Two short steps.'}
      story={invited ? ['Your work counts here. So does your name on it.', 'Every order you take and every payment you collect is recorded under your name.'] : ['Tonight could be the last night you wonder where the money went.', 'Sellaris counts with you, from the first sale to the last naira in the drawer.']}>
      <form onSubmit={handleCreateAccount} className="grid gap-5">
        <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourbusiness.com" required className="h-12" /></Field>
        <Field label="Password" hint="At least 8 characters"><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" /></Field>
        {alert}{info && <p role="status" className="text-[14px] text-[var(--success)] bg-[var(--success-bg)] rounded-[var(--radius-sm)] px-3.5 py-3">{info}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? 'Creating…' : 'Continue'}</Button>
        <p className="text-[12.5px] text-[var(--ink-text-muted)] mt-3">By continuing you agree to the <a className="underline" href="https://sellarisapp.com/terms/" target="_blank" rel="noreferrer">terms</a> and the <a className="underline" href="https://sellarisapp.com/privacy/" target="_blank" rel="noreferrer">privacy page</a>.</p>
      </form>
      <p className="text-[14px] text-[var(--ink-text-muted)] mt-7 pt-6 border-t border-[var(--line)]">Already have a login? <Link to="/login" className="font-semibold text-[var(--violet)]">Sign in</Link></p>
    </AuthShell>
  )
  return (
    <AuthShell title="Tell us about your business" intro="We set up your main store and store room for you. You can change everything later."
      story={['You built this. Let’s look after it properly.', 'Next you add what you sell, invite your staff, and make your first sale.']}>
      <form onSubmit={handleCreateBusiness} className="grid gap-5">
        <Field label="Your name"><Input autoComplete="name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required className="h-12" /></Field>
        <Field label="Business name"><Input autoComplete="organization" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required className="h-12" /></Field>
        <Field label="Business type" hint="So you only see the tools you need"><Select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="h-12">{BUSINESS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select></Field>
        {alert}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? 'Setting up…' : 'Create my business'}</Button>
      </form>
      <p className="text-[14px] text-[var(--ink-text-muted)] mt-7 pt-6 border-t border-[var(--line)]">Signed in as {session?.user.email}. Joining an existing business? Ask the owner to invite this email. <button onClick={signOut} className="font-semibold text-[var(--violet)]">Sign out</button></p>
    </AuthShell>
  )
}
