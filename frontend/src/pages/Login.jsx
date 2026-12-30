import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { isNetworkError } from '@/lib/errors'
import { approveTablet, deviceMode, isFloorOnly, setDeviceMode } from '@/lib/floor'
import { AuthShell, PasswordInput } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/ui/Kit'
import { NewPin, PinPad } from '@/components/ui/PinPad'
import { listPinProfiles, tryPin, savePinProfile, hasPinProfile, removePinProfile } from '@/lib/pinAuth'

export default function Login() {
  const { session, staff, loading, switchedOff, signOut, signIn, switchToStaffSession, locked, pinSaved } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const [pinProfiles, setPinProfiles] = useState(null) // null = still loading
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [activeProfile, setActiveProfile] = useState(null) // staff profile currently entering a PIN
  const [pinError, setPinError] = useState(null)
  const [pinBusy, setPinBusy] = useState(false)

  const [newPin, setNewPin] = useState(false) // forgot it: the password lets them choose another

  // After an email sign-in: ask how this device is used, then everyone chooses a PIN.
  const [step, setStep] = useState('check') // check | device | pin | done
  const [setupError, setSetupError] = useState(null)

  useEffect(() => {
    listPinProfiles().then((profiles) => {
      setPinProfiles(profiles)
      if (profiles.length === 0) setShowEmailForm(true)
    })
  }, [])

  useEffect(() => {
    if (!staff || locked) return
    hasPinProfile(staff.id, session?.user.id).then((has) => {
      const mode = deviceMode(); const f = staff.floor
      if (has) return setStep('done')
      if (!mode && f.shared === false) { setDeviceMode('own'); return setStep('pin') }
      if (!mode && isFloorOnly(staff) && f.own_phone === false) { setDeviceMode('shared'); return setStep('pin') }
      setStep(mode ? 'pin' : 'device')
    }).catch(() => setStep('done')) // this browser cannot keep a PIN
  }, [staff, locked, session?.user.id])
  useEffect(() => { if (staff && !locked && step === 'done') navigate('/', { replace: true }) }, [staff, locked, step, navigate])

  async function chooseDevice(mode) {
    setSetupError(null)
    if (mode === 'shared' && staff.enabledModules.includes('bar_flow') && (can(staff, 'settings') || can(staff, 'finance'))) {
      try { await approveTablet(staff) } catch (e) { setSetupError(e.message); return }
    }
    setDeviceMode(mode)
    setStep('pin')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const { error } = await signIn(email, password, { newPin })
    setBusy(false)
    if (error) setError(error.message)
  }

  async function handlePinComplete(pin) {
    setPinError(null)

    setPinBusy(true)
    const r = await tryPin(activeProfile.staffId, pin)
    if (!r.ok) { setPinBusy(false); setPinError(r.error); return }
    const { error } = await switchToStaffSession(activeProfile, r.token)
    setPinBusy(false)
    if (error && isNetworkError(error)) setPinError(`There is no internet. Until it is back, only ${staff?.name || 'the last person'} can open this device.`)
    else if (error) {
      setPinError(null)
      setError(`${activeProfile.name}, sign in with your email and password once more on this device.`)
      setShowEmailForm(true)
      await removePinProfile(activeProfile.staffId)
      setPinProfiles((p) => p.filter((x) => x.staffId !== activeProfile.staffId))
      setActiveProfile(null)
    }
  }

  async function saveNewPin(pin) {
    setSetupError(null)
    const { data: { session: current } } = await supabase.auth.getSession()
    if (!current?.refresh_token) { setSetupError('Your PIN was not saved. Try again.'); return }
    await savePinProfile({ staffId: staff.id, userId: current.user.id, name: staff.name, businessName: staff.businessName, pin, refreshToken: current.refresh_token })
    pinSaved()
    setStep('done')
  }

  if (staff && !locked && step === 'device') {
    return (
      <AuthShell title="Who uses this device?" intro="You can change this later by logging out.">
        {setupError && <p role="alert" className="text-[14px] text-[var(--danger)] mb-4">{setupError}</p>}
        <div className="grid gap-3">
          {[['own', 'Only me', 'You stay signed in, and your PIN opens it.'], ['shared', 'We share it', 'Each person taps their name and enters a PIN.']].map(([mode, title, text]) => (
            <button key={mode} type="button" onClick={() => chooseDevice(mode)} className="text-left p-5 rounded-[var(--radius)] border border-[var(--line-strong)] hover:border-[var(--brand)] hover:bg-[var(--surface-2)]">
              <span className="block text-[16px] font-semibold">{title}</span><span className="block text-[14px] text-[var(--ink-text-muted)]">{text}</span>
            </button>
          ))}
        </div>
      </AuthShell>
    )
  }
  if (staff && !locked && step === 'pin') {
    return (
      <AuthShell title={`${staff.name}, choose a PIN`} intro={deviceMode() === 'shared' ? 'Next time on this device, tap your name and enter these four numbers. Do not share them.' : 'You stay signed in until you log out. Sellaris asks for this PIN each time your screen goes off, so nobody else can use your account.'}>
        <NewPin onSave={saveNewPin} error={setupError} />
        <button type="button" onClick={signOut} className="block mx-auto h-11 px-3 text-[14px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] mt-5">Log out</button>
      </AuthShell>
    )
  }

  // --- Logged in, staff loaded, no PIN setup needed: ProtectedRoute takes over ---
  if (staff && !locked) return null

  if (loading) return null

  if (session && switchedOff) {
    return (
      <AuthShell title="This login is switched off" intro="The owner of the business has switched off your access. Speak to them if this is a mistake.">
        <Button className="w-full" onClick={signOut}>Log out</Button>
      </AuthShell>
    )
  }

  // Signed in with no business yet: go and set one up (admins are sent to admin there).
  if (session && !locked) return <Navigate to="/signup" replace />

  // --- PIN entry for a specific cached staff member ---
  if (activeProfile) {
    return (
      <AuthShell>
        <button
          onClick={() => { setActiveProfile(null); setPinError(null) }}
          className="text-[14px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] mb-5"
        >
          Back
        </button>
        <h1 className="font-display text-[28px] font-semibold mb-1.5 text-center">
          {activeProfile.name}
        </h1>
        <p className="text-[14px] text-[var(--ink-text-muted)] mb-6 text-center">Enter your PIN</p>
        <PinPad onComplete={handlePinComplete} error={pinError} busy={pinBusy} />
        <button type="button" onClick={() => { setNewPin(true); setActiveProfile(null); setPinError(null); setShowEmailForm(true) }} className="block mx-auto h-11 px-3 mt-4 text-[14.5px] font-medium text-[var(--brand)]">Forgot your PIN?</button>
      </AuthShell>
    )
  }

  const places = [...new Set((pinProfiles || []).map((p) => p.businessName))]
  // --- Quick-switch tiles for staff who've logged in on this device before ---
  if (pinProfiles && pinProfiles.length > 0 && !showEmailForm) {
    return (
      <AuthShell wide>
        <h1 className="font-display text-[28px] font-semibold mb-1.5">Who is using this device?</h1>
        <p className="text-[14px] text-[var(--ink-text-muted)] mb-6">{places.length === 1 && places[0]}</p>
        <div className="flex flex-wrap gap-3 mb-6">
          {pinProfiles.map((p) => (
            <button
              key={p.staffId}
              onClick={() => setActiveProfile(p)}
              className="flex flex-col items-center gap-2 p-3 rounded-[var(--radius)] hover:bg-[var(--surface-2)] transition-colors w-24"
            >
              <span className="w-16 h-16 rounded-full bg-[var(--fill)] text-[var(--on-fill)] flex items-center justify-center text-[24px] font-semibold font-display">
                {p.name.charAt(0).toUpperCase()}
              </span>
              <span className="text-[14px] font-medium text-center truncate w-full">{p.name}{places.length > 1 && <span className="block text-[12.5px] font-normal text-[var(--ink-text-muted)] truncate">{p.businessName}</span>}</span>
            </button>
          ))}
        </div>
        <button onClick={() => setShowEmailForm(true)} className="text-[14px] text-[var(--brand)] hover:underline">
          Someone else, sign in with email
        </button>
      </AuthShell>
    )
  }

  // --- Full email/password sign-in ---
  return (
    <AuthShell title="Welcome back" intro="Sign in to see how your business is doing right now."
      story={['You did the work today. Now see what it earned you.', 'Every sale, every transfer and every naira in the drawer, counted and waiting for you.']}>
      <form onSubmit={handleSubmit} className="grid gap-5">
        {newPin && <p className="text-[14.5px]">Sign in with your password, then choose a new PIN.</p>}
        <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourbusiness.com" required className="h-12" /></Field>
        <div>
          <Field label="Password"><PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></Field>
          <Link to="/forgot-password" className="inline-block text-[14.5px] font-medium text-[var(--brand)] mt-2.5">Forgot your password?</Link>
        </div>
        {(error || params.get('problem')) && <p role="alert" className="text-[14px] text-[var(--danger)] bg-[var(--danger-bg)] rounded-[var(--radius-sm)] px-3.5 py-3">{error || `${params.get('problem')}. Ask for a new link.`}</p>}
        <Button variant="primary" size="lg" className="w-full" disabled={busy} type="submit">{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      {pinProfiles?.length > 0 && <Button size="lg" className="w-full mt-3" onClick={() => { setShowEmailForm(false); setNewPin(false) }}>Use a name and PIN</Button>}
      <p className="text-[14px] text-[var(--ink-text-muted)] mt-7 pt-6 border-t border-[var(--line)]">New to Sellaris? <Link to="/signup" className="font-semibold text-[var(--brand)]">Start free</Link></p>
    </AuthShell>
  )
}
