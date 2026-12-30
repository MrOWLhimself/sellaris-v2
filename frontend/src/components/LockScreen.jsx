import { useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { isNetworkError } from '@/lib/errors'
import { tryPin } from '@/lib/pinAuth'
import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Kit'
import { PasswordInput } from '@/components/layout/AuthShell'
import { PinPad } from '@/components/ui/PinPad'

// Covers the app without closing it, so an unfinished sale is still there after the PIN.
export function LockScreen() {
  const { staff, session, unlock, signIn, signOut } = useAuth()
  const box = useRef(null)
  const [error, setError] = useState(null)
  const [forgot, setForgot] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  useLayoutEffect(() => {
    document.body.classList.add('is-locked')
    if (!box.current.open) box.current.showModal()
    return () => document.body.classList.remove('is-locked')
  }, [])

  async function check(pin) {
    setError(null)
    const r = await tryPin(staff.id, pin, session.user.id)
    if (r.ok) return unlock()
    setError(r.error); if (r.usePassword) setForgot(true)
  }
  async function withPassword(e) {
    e.preventDefault(); setBusy(true); setError(null)
    const { error: bad } = await signIn(session.user.email, password, { newPin: true })
    setBusy(false)
    if (bad) setError(isNetworkError(bad) ? 'You need the internet to use your password.' : 'That password is not right.')
  }

  return (
    <dialog ref={box} aria-label="Sellaris is locked" onCancel={(e) => e.preventDefault()} onClose={() => box.current?.showModal()}
      className="lock auth-night fixed inset-0 m-0 p-5 w-screen h-dvh max-w-none max-h-none border-0 overflow-y-auto">
      <div className="min-h-full flex flex-col items-center justify-center">
        <Logo white className="h-9 mb-7 shrink-0" />
        <div className="w-full max-w-[390px] bg-[var(--surface)] text-[var(--ink-text)] rounded-[var(--radius-lg)] shadow-[var(--shadow-lift)] p-6 sm:p-8 text-center">
          <h1 className="font-display text-[28px] leading-tight font-semibold">{staff.name}</h1>
          {forgot ? (
            <form onSubmit={withPassword} className="grid gap-4 text-left mt-2">
              <p className="text-[14.5px] text-center text-[var(--ink-text-muted)]">Enter your password, then choose a new PIN.</p>
              <Field label="Password"><PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></Field>
              {error && <p role="alert" className="text-[14.5px] text-[var(--danger)]">{error}</p>}
              <Button variant="primary" size="lg" disabled={busy} type="submit">{busy ? 'Checking…' : 'Continue'}</Button>
              <button type="button" className="h-11 text-[14.5px] font-medium" onClick={() => { setForgot(false); setError(null) }}>Back to PIN</button>
            </form>
          ) : (
            <><p className="text-[14.5px] text-[var(--ink-text-muted)] mb-6">Enter your PIN</p><PinPad onComplete={check} error={error} />
              <div className="flex justify-between mt-5 text-[14.5px] font-medium"><button type="button" className="h-11 px-2 text-[var(--brand)]" onClick={() => { setForgot(true); setError(null) }}>Forgot your PIN?</button>
                <button type="button" className="h-11 px-2 text-[var(--ink-text-muted)]" onClick={signOut}>Log out</button></div></>
          )}
        </div>
      </div>
    </dialog>
  )
}
