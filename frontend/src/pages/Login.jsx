import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { isNetworkError } from '@/lib/errors'
import { approveTablet, deviceMode, isFloorOnly, setDeviceMode } from '@/lib/floor'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Input, Label } from '@/components/ui/Input'
import { PinPad } from '@/components/ui/PinPad'
import { listPinProfiles, verifyPin, savePinProfile, hasPinProfile, removePinProfile, checkLockout, recordFailedAttempt, clearAttempts } from '@/lib/pinAuth'

export default function Login() {
  const { session, staff, loading, switchedOff, signOut, signIn, switchToStaffSession, locked } = useAuth()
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

  // After an email sign-in: ask how this device is used, then set a PIN if people share it.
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
    hasPinProfile(staff.id).then((has) => {
      const mode = deviceMode(); const f = staff.floor
      if (has) return setStep('done')
      if (!mode && f.shared === false) { setDeviceMode('own'); return setStep('done') }
      if (!mode && isFloorOnly(staff) && f.own_phone === false) { setDeviceMode('shared'); return setStep('pin') }
      setStep(mode === 'shared' ? 'pin' : mode ? 'done' : 'device')
    })
  }, [staff, locked])
  useEffect(() => { if (staff && !locked && step === 'done') navigate('/', { replace: true }) }, [staff, locked, step, navigate])

  async function chooseDevice(mode) {
    setSetupError(null)
    if (mode === 'shared' && staff.enabledModules.includes('bar_flow') && (can(staff, 'settings') || can(staff, 'finance'))) {
      try { await approveTablet(staff) } catch (e) { setSetupError(e.message); return }
    }
    setDeviceMode(mode)
    setStep(mode === 'shared' ? 'pin' : 'done')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const { error } = await signIn(email, password)
    setBusy(false)
    if (error) setError(error.message)
  }

  async function handlePinComplete(pin) {
    setPinError(null)

    const lockout = await checkLockout(activeProfile.staffId)
    if (lockout.locked) {
      const seconds = Math.ceil(lockout.retryInMs / 1000)
      setPinError(`Too many wrong attempts. Try again in ${seconds}s.`)
      return
    }

    setPinBusy(true)
    const refreshToken = await verifyPin(activeProfile.staffId, pin)
    if (!refreshToken) {
      const attemptCount = await recordFailedAttempt(activeProfile.staffId)
      setPinBusy(false)
      const remaining = 5 - attemptCount
      setPinError(remaining > 0 ? `Wrong PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} left.` : 'Too many wrong attempts. Try again in 60s.')
      return
    }

    await clearAttempts(activeProfile.staffId)
    const { error } = await switchToStaffSession(activeProfile.staffId, refreshToken)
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
    setStep('done')
  }

  if (staff && !locked && step === 'device') {
    return (
      <AuthShell title="Who uses this device?" intro="You can change this later by signing out.">
        {setupError && <p role="alert" className="text-[13px] text-[var(--danger)] mb-4">{setupError}</p>}
        <div className="grid gap-3">
          {[['own', 'Only me', 'You stay signed in.'], ['shared', 'We share it', 'Each person taps their name and enters a PIN.']].map(([mode, title, text]) => (
            <button key={mode} type="button" onClick={() => chooseDevice(mode)} className="text-left p-4 rounded-[var(--radius)] border border-[var(--line-strong)] hover:border-[var(--violet)]">
              <span className="block text-[15px] font-medium">{title}</span><span className="block text-[13px] text-[var(--ink-text-muted)]">{text}</span>
            </button>
          ))}
        </div>
      </AuthShell>
    )
  }
  if (staff && !locked && step === 'pin') {
    return (
      <AuthShell title={`${staff.name}, choose a PIN`} intro="Next time on this device, tap your name and enter these four numbers. Do not share them.">
        {setupError && <p role="alert" className="text-[13px] text-[var(--danger)] mb-4">{setupError}</p>}
        <PinPad onComplete={saveNewPin} />
        {!isFloorOnly(staff) && <button onClick={() => setStep('done')} className="text-[13px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] mt-6">Skip for now</button>}
      </AuthShell>
    )
  }

  // --- Logged in, staff loaded, no PIN setup needed: ProtectedRoute takes over ---
  if (staff && !locked) return null

  if (loading) return null

  if (session && switchedOff) {
    return (
      <AuthShell title="This login is switched off" intro="The owner of the business has switched off your access. Speak to them if this is a mistake.">
        <Button className="w-full" onClick={signOut}>Sign out</Button>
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
          className="text-[13px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] mb-5"
        >
          &larr; Back
        </button>
        <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1.5 text-center">
          {activeProfile.name}
        </h1>
        <p className="text-[13px] text-[var(--ink-text-muted)] mb-6 text-center">Enter your PIN</p>
        <PinPad onComplete={handlePinComplete} error={pinError} busy={pinBusy} />
      </AuthShell>
    )
  }

  // --- Quick-switch tiles for staff who've logged in on this device before ---
  if (pinProfiles && pinProfiles.length > 0 && !showEmailForm) {
    return (
      <AuthShell wide>
        <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1.5">Who is using this device?</h1>
        <p className="text-[13px] text-[var(--ink-text-muted)] mb-6">{pinProfiles[0]?.businessName}</p>
        <div className="flex flex-wrap gap-3 mb-6">
          {pinProfiles.map((p) => (
            <button
              key={p.staffId}
              onClick={() => setActiveProfile(p)}
              className="flex flex-col items-center gap-2 p-3 rounded-[var(--radius)] hover:bg-[var(--surface-2)] transition-colors w-24"
            >
              <span className="w-14 h-14 rounded-full bg-[var(--violet)] text-[#F5F3FA] flex items-center justify-center text-[18px] font-[var(--font-display)]">
                {p.name.charAt(0).toUpperCase()}
              </span>
              <span className="text-[12.5px] text-center truncate w-full">{p.name}</span>
            </button>
          ))}
        </div>
        <button onClick={() => setShowEmailForm(true)} className="text-[13px] text-[var(--violet)] hover:underline">
          Someone else, sign in with email
        </button>
      </AuthShell>
    )
  }

  // --- Full email/password sign-in ---
  return (
    <AuthShell>
      {pinProfiles && pinProfiles.length > 0 && (
        <button
          onClick={() => setShowEmailForm(false)}
          className="text-[13px] text-[var(--ink-text-muted)] hover:text-[var(--ink-text)] mb-5"
        >
          &larr; Back to names
        </button>
      )}
      <h1 className="font-[var(--font-display)] text-[20px] font-medium mb-1.5">
        Sign in to Sellaris
      </h1>
      <p className="text-[13px] text-[var(--ink-text-muted)] mb-6">Staff login</p>

      <form onSubmit={handleSubmit}>
        <Label>Email</Label>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@yourbusiness.com"
          required
          className="mb-4"
        />
        <Label>Password</Label>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
          minLength={6}
          className="mb-4"
        />

        {(error || params.get('problem')) && <p role="alert" className="text-[13px] text-[var(--danger)] mb-4">{error || `${params.get('problem')}. Ask for a new link.`}</p>}

        <Button variant="primary" size="lg" className="w-full" disabled={busy} type="submit">
          {busy ? 'Please wait…' : 'Sign in'}
        </Button>
      </form>

      <p className="text-[13px] mt-4 text-center"><Link to="/forgot-password" className="text-[var(--violet)]">Forgot your password?</Link></p>
      <p className="text-[13px] text-[var(--ink-text-muted)] mt-2 text-center">
        New business? <Link to="/signup" className="text-[var(--violet-bright)]">Start your free trial</Link>
      </p>
    </AuthShell>
  )
}
