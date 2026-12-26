import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, getSettings, patchSettings, rpc } from '@/lib/api'
import { can } from '@/lib/permissions'
import { fmtDate } from '@/lib/format'
import { whereAmI } from '@/lib/clock'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Loading, Modal, Muted, ToggleRow, useLoad, useSave } from '@/components/ui/Kit'

// How staff prove they are who they say, and that they are at work.
export function ClockRules({ onClose }) {
  const { staff } = useAuth()
  const boss = can(staff, 'settings')
  const { busy, error, save } = useSave()
  const { data, error: loadError, reload } = useLoad(async () => {
    const [s, people, stores] = await Promise.all([getSettings(staff.tenant_id), rpc('passkey_list', { p_tenant_id: staff.tenant_id }), get(supabase.from('branches').select('id, name, lat, lng').eq('tenant_id', staff.tenant_id).eq('is_warehouse', false).is('archived_at', null).order('created_at'))])
    return { rules: { fingerprint: false, near: false, metres: 150, ...s.settings?.clock }, people, stores }
  }, [staff.tenant_id])
  const set = async (patch) => { if (await save(() => patchSettings(staff.tenant_id, { clock: { ...data.rules, ...patch } }))) reload() }
  const place = async (b, clear) => { if (await save(async () => { const at = clear ? { lat: null, lng: null } : await whereAmI(); if (at.accuracy > 200) throw new Error('Your location is not exact enough here. Go outside, or use a phone.'); await rpc('set_store_place', { p_branch_id: b.id, p_lat: at.lat, p_lng: at.lng }) })) reload() }
  const clear = async (p) => { if (window.confirm(`Remove ${p.name}'s phone? They can then set up a new one.`) && await save(() => rpc('passkey_clear', { p_staff_id: p.id }))) reload() }
  return (
    <Modal title="Clock-in rules" onClose={onClose}>
      <ErrorText>{error || loadError}</ErrorText>
      {!data ? !loadError && <Loading /> : <>
        <ToggleRow title="Fingerprint or face to clock in" desc="Each person uses their own phone. Their fingerprint stays on the phone and is never sent to us." disabled={!boss || busy} checked={data.rules.fingerprint} onChange={(v) => set({ fingerprint: v })} />
        <ToggleRow title="Only at the store" desc="They share their location at the moment they clock in or out, and at no other time." disabled={!boss || busy} checked={data.rules.near} onChange={(v) => set({ near: v })} />
        {data.rules.near && <div className="mt-5"><Field label="How close" className="max-w-[220px] mb-4"><Select value={data.rules.metres} disabled={!boss || busy} onChange={(e) => set({ metres: Number(e.target.value) })}>{[50, 100, 150, 300, 500].map((m) => <option key={m} value={m}>{m} metres</option>)}</Select></Field>
          {!data.stores.some((b) => b.lat) && <p className="text-[13.5px] mb-2">Stand in your store and press “I am here now”. Until a place is saved, people can clock in from anywhere.</p>}
          <ul className="divide-y divide-[var(--line)]">{data.stores.map((b) => <li key={b.id} className="py-3 flex justify-between items-center gap-3 text-[14px]"><span>{b.name}<Muted className="block">{b.lat ? 'Place saved' : 'No place saved yet'}</Muted></span>{boss && <span className="flex gap-2 shrink-0"><Button size="sm" disabled={busy} onClick={() => place(b)}>{b.lat ? 'Save again' : 'I am here now'}</Button>{b.lat && <Button size="sm" variant="ghost" disabled={busy} onClick={() => place(b, true)}>Clear</Button>}</span>}</li>)}</ul></div>}
        {data.rules.fingerprint && <div className="mt-6"><Heading>Phones</Heading><ul className="divide-y divide-[var(--line)]">{data.people.map((p) => <li key={p.id} className="py-2.5 flex justify-between items-center gap-3 text-[14px]"><span>{p.name}<Muted className="block">{p.device ? `${p.device}, since ${fmtDate(p.added)}` : 'Not set up. They will be asked when they next clock in.'}</Muted></span>{p.device && can(staff, 'staff') && <Button size="sm" disabled={busy} onClick={() => clear(p)}>Remove</Button>}</li>)}</ul></div>}</>}
    </Modal>
  )
}
