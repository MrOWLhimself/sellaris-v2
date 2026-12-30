import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { AuthShell, PasswordInput } from '@/components/layout/AuthShell'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, ToggleRow, useSave } from '@/components/ui/Kit'
import { SetupPage } from '@/components/layout/SetupPage'
import { patchSettings, rpc } from '@/lib/api'
import { shrinkPicture, uploadItemPicture } from '@/lib/image'
import { TradeArt, TRADES } from '@/lib/trades'

export default function Signup() {
  const { session, staff, signUp, signOut, refreshStaff } = useAuth()
  const navigate = useNavigate()
  // Someone opening an invite link joins a business instead of starting one.
  const [params] = useSearchParams()
  const invited = params.get('join')

  const [email, setEmail] = useState(invited || '')
  const [password, setPassword] = useState('')
  const made = useRef(false)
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
    if (session && staff && !made.current) {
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

  if (session && isAdmin === null) return null
  if (session && isAdmin) {
    return (
      <AuthShell title="This is an admin login" intro={`${session.user.email} runs the Sellaris platform, so it does not have a business of its own. Open admin, or sign out to use a business login.`}>
        <Button variant="primary" className="w-full mb-2" onClick={() => { window.location.href = 'https://sellarisapp.com/admin/' }}>Open admin</Button>
        <Button className="w-full" onClick={signOut}>Log out</Button>
      </AuthShell>
    )
  }
  if (!open && !invited) {
    return (
      <AuthShell title="New sign-ups are closed for now" intro="We are not taking new businesses at the moment. Please check back soon.">
        {session ? <Button className="w-full" onClick={signOut}>Log out</Button> : <Link to="/login" className="text-[14px] text-[var(--brand)]">Sign in to an existing business</Link>}
      </AuthShell>
    )
  }

  const account = !session
  const alert = error && <p role="alert" className="text-[14px] text-[var(--danger)] bg-[var(--danger-bg)] rounded-[var(--radius-sm)] px-3.5 py-3">{error}</p>
  if (account) return (
    <AuthShell title={invited ? 'Join your team' : 'Start free'}
      intro={invited ? 'Choose a password to create your Sellaris login. Keep the email your manager invited.' : 'The Free plan has no end date and needs no card. When you are ready, press one button to try everything free for 14 days.'}
      story={invited ? ['Your work counts here. So does your name on it.', 'Every order you take and every payment you collect is recorded under your name.'] : ['Tonight could be the last night you wonder where the money went.', 'Sellaris counts with you, from the first sale to the last naira in the drawer.']}>
      <form onSubmit={handleCreateAccount} className="grid gap-5">
        <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourbusiness.com" required className="h-12" /></Field>
        <Field label="Password" hint="At least 8 characters"><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" /></Field>
        {alert}{info && <p role="status" className="text-[14px] text-[var(--success)] bg-[var(--success-bg)] rounded-[var(--radius-sm)] px-3.5 py-3">{info}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? 'Creating…' : 'Continue'}</Button>
        <p className="text-[13.5px] text-[var(--ink-text-muted)] mt-3">By continuing you agree to the <a className="underline" href="https://sellarisapp.com/terms/" target="_blank" rel="noreferrer">terms</a> and the <a className="underline" href="https://sellarisapp.com/privacy/" target="_blank" rel="noreferrer">privacy page</a>.</p>
      </form>
      <p className="text-[14px] text-[var(--ink-text-muted)] mt-7 pt-6 border-t border-[var(--line)]">Already have a login? <Link to="/login" className="font-semibold text-[var(--brand)]">Sign in</Link></p>
    </AuthShell>
  )
  return <NewBusiness email={session?.user.email} onSignOut={signOut} onMade={async (type) => { made.current = true; await refreshStaff(); navigate(type === 'hotel' ? '/hotel-setup' : '/welcome') }} />
}

const STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara']
// Two short pages: what you do, then who you are. The next one, Welcome, adds what you sell.
// The same pages add another business to a login that already has one (from = the one on screen).
export function NewBusiness({ email, onSignOut, onMade, owner = '', from, onLeave }) {
  const { busy, error, save } = useSave()
  const [step, setStep] = useState(1)
  const [f, setF] = useState({ type: '', owner, name: '', phone: '', address: '', city: '', state: 'Lagos', vat: false })
  const [logo, setLogo] = useState(null)
  const seen = useMemo(() => logo && URL.createObjectURL(logo), [logo])
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })
  useEffect(() => { window.scrollTo(0, 0) }, [step])
  const pickLogo = (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) save(async () => setLogo(await shrinkPicture(file))) }
  const submit = async (e) => {
    e.preventDefault()
    let id
    if (await save(async (key) => {
      const t = await (from ? rpc('add_business', { p: f, p_key: key }) : rpc('setup_business', { p: f })); id = t.id
      // The business exists now. A logo that will not upload must not stop anyone: it can be added on the Website page.
      if (logo) try { const logo_url = await uploadItemPicture(t.id, logo); await patchSettings(t.id, { shop: { ...t.settings?.shop, logo_url } }) } catch { /* added later */ }
    })) try { await onMade(f.type, id) } catch { window.location.reload() } // it is made; only opening it failed
  }
  const foot = from ? <p className="text-[14px] text-[var(--ink-text-muted)] mt-9 pt-6 border-t border-[var(--line)]">It starts on the Free plan with its own items, staff and money. {from} stays as it is. <button type="button" onClick={onLeave} className="font-semibold text-[var(--brand)]">Go back</button></p> : <p className="text-[14px] text-[var(--ink-text-muted)] mt-9 pt-6 border-t border-[var(--line)]">Signed in as {email}. Joining an existing business? Ask the owner to invite this email. <button type="button" onClick={onSignOut} className="font-semibold text-[var(--brand)]">Log out</button></p>
  if (step === 1) return (
    <SetupPage at={1} title={from ? 'What does the new business do?' : 'What do you do?'} intro="Pick the closest one. We set up the right tools for it, and you can change them later.">
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">{TRADES.map(([k, name, text]) => (
        <li key={k}><button type="button" aria-pressed={f.type === k} onClick={() => { setF({ ...f, type: k }); setStep(2) }} style={{ '--tile': 'var(--surface-3)' }} className={`group w-full h-full text-left rounded-[22px] overflow-hidden border-2 bg-[var(--surface)] transition-[border-color,transform] active:scale-[0.98] ${f.type === k ? 'border-[var(--brand)]' : 'border-[var(--line)] hover:border-[var(--brand)]'}`}>
          <span className="block bg-[var(--tile)]"><TradeArt type={k} className="h-[104px] md:h-[128px] mx-auto py-3 transition-transform duration-300 group-hover:-translate-y-1" /></span>
          <span className="block px-3.5 py-3 md:px-4"><span className="block font-semibold text-[15.5px] md:text-[17px]">{name}</span><span className="block text-[13.5px] text-[var(--ink-text-muted)] leading-snug mt-0.5">{text}</span></span></button></li>))}</ul>{foot}
    </SetupPage>)
  const trade = TRADES.find(([k]) => k === f.type)
  return (
    <SetupPage at={2} of={f.type === 'hotel' ? 4 : 3} narrow title={from ? 'The new business' : 'Your business'} intro="This goes on your receipts and your website.">
      <div className="flex items-center gap-3.5 mb-7" style={{ '--tile': 'var(--surface-3)' }}><TradeArt type={f.type} className="w-14 h-14 p-1.5 rounded-[14px] bg-[var(--tile)]" /><span className="text-[15px] font-semibold">{trade[1]}</span><button type="button" className="text-[14.5px] font-semibold text-[var(--brand)]" onClick={() => setStep(1)}>Change</button></div>
      <form onSubmit={submit} className="grid gap-5">
        <div className="grid sm:grid-cols-2 gap-5"><Field label="Business name"><Input autoComplete="organization" value={f.name} onChange={on('name')} minLength={2} maxLength={80} required className="h-12" /></Field><Field label="Your name"><Input autoComplete="name" value={f.owner} onChange={on('owner')} minLength={2} maxLength={80} required className="h-12" /></Field></div>
        <Field label="Phone number customers can call"><Input type="tel" autoComplete="tel" value={f.phone} onChange={on('phone')} maxLength={20} required placeholder="0803 000 0000" className="h-12" /></Field>
        <Field label="Address"><Input autoComplete="street-address" value={f.address} onChange={on('address')} maxLength={200} placeholder="Leave empty if you work from home" className="h-12" /></Field>
        <div className="grid grid-cols-2 gap-5"><Field label="Town or area"><Input value={f.city} onChange={on('city')} maxLength={60} placeholder="e.g. Ikeja" className="h-12" /></Field><Field label="State"><Select value={f.state} onChange={on('state')} className="h-12">{STATES.map((x) => <option key={x}>{x}</option>)}</Select></Field></div>
        <div className="flex items-center gap-4"><label className="w-[72px] h-[72px] shrink-0 rounded-full grid place-items-center overflow-hidden cursor-pointer border-2 border-dashed border-[var(--line-strong)] bg-[var(--surface-2)] hover:border-[var(--brand)] focus-within:ring-4 focus-within:ring-[var(--brand)]/25">{seen ? <img src={seen} alt="Your logo" className="w-full h-full object-cover" /> : <ImagePlus size={22} className="text-[var(--brand)]" />}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Logo" className="sr-only" onChange={pickLogo} /></label><div className="text-[14.5px]"><span className="block font-semibold">Logo</span><span className="text-[var(--ink-text-muted)]">{seen ? 'Looks good. Tap it to change.' : 'If you have one. You can add it later.'}</span></div></div>
        <ToggleRow title="I charge VAT" desc="Adds 7.5% to each sale. Leave it off if you are not registered for VAT." checked={f.vat} onChange={(vat) => setF({ ...f, vat })} />
        <div><ErrorText>{error}</ErrorText><Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? 'Setting up…' : 'Continue'}</Button></div>
      </form>{foot}
    </SetupPage>)
}
