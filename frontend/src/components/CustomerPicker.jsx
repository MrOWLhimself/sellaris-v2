import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ErrorText, Field, Muted, useSave } from '@/components/ui/Kit'

// Find a customer by name or phone, or add a new one on the spot. value: { id, name, phone }.
export function CustomerPicker({ value, onChange, label = 'Customer' }) {
  const { staff } = useAuth()
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const [adding, setAdding] = useState(false)
  const [phone, setPhone] = useState('')
  const { busy, error, setError, save } = useSave()
  const text = q.trim()
  useEffect(() => {
    if (text.length < 2) { setFound([]); return }
    let live = true
    const safe = text.replace(/[,()%\\"]/g, ' ')
    const t = setTimeout(() => {
      get(supabase.from('customers').select('id, name, phone, measurements').eq('tenant_id', staff.tenant_id).is('archived_at', null).or(`name.ilike.%${safe}%,phone.ilike.%${safe}%`).order('name').limit(6))
        .then((d) => live && setFound(d)).catch((e) => live && setError(e.message))
    }, 200)
    return () => { live = false; clearTimeout(t) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, staff.tenant_id])
  if (value) return (
    <div><span className="block text-[13px] font-medium mb-1.5">{label}</span>
      <div className="flex items-center justify-between gap-3 min-h-11 px-3.5 py-1.5 rounded-[var(--radius)] bg-[var(--surface-2)] text-[14px]"><span>{value.name}{value.phone && value.phone !== value.name && <Muted className="ml-2">{value.phone}</Muted>}</span>
        <button type="button" className="text-[13px] text-[var(--violet)]" onClick={() => { onChange(null); setQ('') }}>Change</button></div></div>
  )
  const add = () => save(async () => {
    if (phone.trim()) {
      const same = await get(supabase.from('customers').select('id, name, phone, measurements').eq('tenant_id', staff.tenant_id).eq('phone', phone.trim()).is('archived_at', null).limit(1))
      if (same.length) { onChange(same[0]); return }
    }
    onChange(await get(supabase.from('customers').insert({ tenant_id: staff.tenant_id, name: text, phone: phone.trim() || null }).select('id, name, phone, measurements').single()))
  })
  return (
    <div>
      <Field label={label}><Input value={q} onChange={(e) => { setQ(e.target.value); setAdding(false) }} placeholder="Name or phone number" autoComplete="off" /></Field>
      {text.length >= 2 && !adding && (
        <ul className="mt-1.5 panel divide-y divide-[var(--line)] text-[13.5px]">
          {found.map((c) => <li key={c.id}><button type="button" className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--surface-2)]" onClick={() => onChange(c)}>{c.name}<Muted className="ml-2">{c.phone}</Muted></button></li>)}
          <li><button type="button" className="w-full text-left px-3.5 py-2.5 text-[var(--violet)] hover:bg-[var(--surface-2)]" onClick={() => { setAdding(true); if (/^[\d+ ]{6,}$/.test(text)) setPhone(text) }}>Add {text} as a new customer</button></li>
        </ul>)}
      {adding && <div className="mt-2 flex items-end gap-2"><Field label="Their phone number" className="flex-1"><Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" /></Field><Button type="button" disabled={busy} className="h-11" onClick={add}>Add customer</Button></div>}
      <div className="mt-2"><ErrorText>{error}</ErrorText></div>
    </div>
  )
}
