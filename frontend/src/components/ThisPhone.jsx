import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { inStoreApp } from '@/lib/app'
import { deviceMode } from '@/lib/floor'
import { canPush, install, installed, isIOS, pushBlocked, pushKeep, pushOff, pushOn, pushWanted, usePwa } from '@/lib/pwa'
import { savePinProfile, tryPin } from '@/lib/pinAuth'
import { supabase } from '@/lib/supabase'
import { NewPin, PinPad } from '@/components/ui/PinPad'
import { Button } from '@/components/ui/Button'
import { ErrorText, GoodText, Heading, Modal, Muted, Panel, Toggle, useSave } from '@/components/ui/Kit'

const LATER = 'sellaris-phone-later'
const later = () => { try { return JSON.parse(localStorage.getItem(LATER)) || {} } catch { return {} } }

function HowOnIphone({ onClose }) {
  return (
    <Modal title="Put Sellaris on your home screen" onClose={onClose}>
      <ol className="list-decimal pl-5 grid gap-3 text-[16px]"><li>Open Sellaris in Safari.</li><li>Tap the Share button, the square with an arrow pointing up.</li><li>Scroll down and tap Add to Home Screen, then Add.</li><li>Open Sellaris from your home screen and sign in.</li></ol>
      <p className="text-[14.5px] text-[var(--ink-text-muted)] mt-4">Alerts on a locked iPhone work only from the home screen.</p>
      <Button variant="primary" className="w-full h-12 mt-5" onClick={onClose}>OK</Button>
    </Modal>
  )
}

// One quiet line above the page: a new version, then installing, then alerts. Each can be put off.
export function PhoneBanner() {
  const { staff } = useAuth()
  const { canInstall, update } = usePwa()
  const [off, setOff] = useState(later)
  const [how, setHow] = useState(false)
  const [on, setOn] = useState(pushWanted())
  const { busy, error, setError, save } = useSave()
  useEffect(() => { pushKeep(staff.tenant_id).catch(() => {}) }, [staff.tenant_id, staff.id])
  const put = (k) => { const next = { ...off, [k]: Date.now() }; localStorage.setItem(LATER, JSON.stringify(next)); setOff(next); setError(null) }
  const wait = (k) => off[k] && Date.now() - off[k] < 30 * 86400000
  const alone = installed() || inStoreApp(); const phone = window.matchMedia('(pointer: coarse)').matches
  const what = update ? 'update' : !alone && phone && !wait('install') && (canInstall || isIOS) ? 'install'
    : canPush() && !on && !pushBlocked() && !wait('push') && (alone || phone) && !(isIOS && !alone) && deviceMode() === 'own' ? 'push' : null
  if (!what) return how ? <HowOnIphone onClose={() => setHow(false)} /> : null
  const say = {
    update: ['A new version of Sellaris is ready.', 'Update now', () => update()],
    install: ['Install Sellaris on this phone. It opens faster and keeps working without internet.', canInstall ? 'Install' : 'Show me how', () => (canInstall ? install() : setHow(true))],
    push: ['Get an alert on this phone even when it is locked.', busy ? 'Switching on…' : 'Switch on', async () => { if (await save(() => pushOn(staff.tenant_id))) setOn(true) }],
  }[what]
  return (
    <div role="status" className="no-print shrink-0 bg-[var(--brand-soft,#E7F8F1)] text-[#0B3B2C] px-4 md:px-8 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5"><p className="text-[14.5px] flex-1 min-w-[190px]">{say[0]}</p>
        <span className="flex gap-1"><Button variant="primary" className="h-11" disabled={busy} onClick={say[2]}>{say[1]}</Button>{what !== 'update' && <button type="button" className="h-11 px-3 text-[14.5px] font-medium" onClick={() => put(what)}>Not now</button>}</span></div>
      {error && <p role="alert" className="text-[14px] text-[var(--danger)] mt-1.5">{error}</p>}
      {how && <HowOnIphone onClose={() => setHow(false)} />}
    </div>
  )
}

function ChangePin({ onClose, onDone }) {
  const { staff, session: mine } = useAuth()
  const [old, setOld] = useState(false)
  const [error, setError] = useState(null)
  async function check(pin) { setError(null); const r = await tryPin(staff.id, pin, mine.user.id); if (r.ok) setOld(true); else setError(r.error) }
  async function put(pin) {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.refresh_token) { setError('Your PIN was not saved. Try again.'); return }
    await savePinProfile({ staffId: staff.id, userId: session.user.id, name: staff.name, businessName: staff.businessName, pin, refreshToken: session.refresh_token }); onDone()
  }
  return <Modal title="Change your PIN" onClose={onClose}>{old ? <NewPin onSave={put} error={error} /> : <><p className="text-[15px] font-medium text-center mb-4">Enter the PIN you use now</p><PinPad onComplete={check} error={error} /></>}</Modal>
}

export function ThisPhone() {
  const { staff } = useAuth()
  const { canInstall } = usePwa()
  const [on, setOn] = useState(pushWanted() && !pushBlocked())
  const [how, setHow] = useState(false)
  const [said, setSaid] = useState(null)
  const [change, setChange] = useState(false)
  const { busy, error, save } = useSave()
  const alone = installed() || inStoreApp(); const needsHome = isIOS && !alone
  async function flip(v) {
    setSaid(null)
    if (await save(() => (v ? pushOn(staff.tenant_id) : pushOff()))) { setOn(v); if (v) setSaid('Alerts are on.') }
  }
  const test = async () => { if (await save(async () => { if (!(await rpc('push_test', { p_tenant_id: staff.tenant_id }))) { await pushKeep(staff.tenant_id); if (!(await rpc('push_test', { p_tenant_id: staff.tenant_id }))) throw new Error('This phone is not connected yet. Switch alerts off and on again.') } })) setSaid('Sent. Lock your phone and wait up to a minute.') }
  return (
    <section className="mb-7"><Heading>This phone</Heading>
      <Panel className="p-5 grid gap-4">
        <div className="flex items-center justify-between gap-4"><div><div className="text-[15px] font-semibold">Alerts when the phone is locked</div><Muted>{deviceMode() === 'shared' ? 'Not on a shared device, because alerts belong to one person.' : needsHome ? 'Put Sellaris on your home screen first.' : pushBlocked() ? 'Blocked in your phone settings. Allow notifications for Sellaris there.' : canPush() ? 'Orders, payments and messages meant for you.' : 'This browser cannot do it. Try Chrome.'}</Muted></div>
          <Toggle label="Alerts when the phone is locked" checked={on} disabled={busy || !canPush() || needsHome || pushBlocked()} onChange={flip} /></div>
        {!alone && (canInstall || isIOS) && <div className="flex items-center justify-between gap-4"><div><div className="text-[15px] font-semibold">Install Sellaris</div><Muted>It opens faster and keeps working without internet.</Muted></div><Button className="shrink-0" onClick={() => (canInstall ? install() : setHow(true))}>{canInstall ? 'Install' : 'Show me how'}</Button></div>}
        <div className="flex items-center justify-between gap-4"><div><div className="text-[15px] font-semibold">Your PIN</div><Muted>Asked each time the screen goes off.</Muted></div><Button className="shrink-0" onClick={() => { setSaid(null); setChange(true) }}>Change</Button></div>
        {(on || error || said) && <div><ErrorText>{error}</ErrorText><GoodText>{said}</GoodText>{on && <Button size="sm" disabled={busy} onClick={test}>Send a test alert</Button>}</div>}
      </Panel>
      {how && <HowOnIphone onClose={() => setHow(false)} />}
      {change && <ChangePin onClose={() => setChange(false)} onDone={() => { setChange(false); setSaid('Your PIN is changed.') }} />}
    </section>
  )
}
