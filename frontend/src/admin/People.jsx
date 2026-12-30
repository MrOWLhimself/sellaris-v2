import { useState } from 'react'
import { Link } from 'react-router-dom'
import { rpc } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/format'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { DataTable, ErrorText, Field, GoodText, Heading, Loading, Modal, PageIntro, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export default function People() {
  const { sendPasswordReset } = useAuth()
  const { data, error, loading, reload } = useLoad(() => rpc('admin_people'), [])
  const { busy, error: saveError, setError, save } = useSave()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [email, setEmail] = useState('')
  const [done, setDone] = useState('')
  if (loading) return <Loading />
  if (!data) return <ErrorText>{error}</ErrorText>
  const setAdmin = async (who, on) => { setDone(''); if (await save(() => rpc('admin_set_admin', { p_email: who, p_on: on }))) { setAdding(false); setEmail(''); setDone(on ? `${who} is now an admin.` : `${who} is no longer an admin.`); reload() } }
  const remove = (p) => window.confirm(`Remove admin access from ${p.email}?${p.business ? ` They keep their login at ${p.business}.` : ''}`) && setAdmin(p.email, false)
  const reset = async (p) => { setDone(''); if (window.confirm(`Send a password reset email to ${p.email}?`) && await save(async () => { const { error: e } = await sendPasswordReset(p.email, 'https://v.sellarisapp.com/'); if (e) throw e })) setDone(`Password reset email sent to ${p.email}.`) }
  const rows = data.map((p) => ({ ...p, id: `${p.id}${p.tenant_id || ''}` })).filter((p) => [p.email, p.business, p.role].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <PageIntro title="People" action={<Button variant="primary" onClick={() => { setError(null); setAdding(true) }}>Add an admin</Button>}>Everyone with a Sellaris login. Admins control the whole platform, so keep that list short.</PageIntro>
      {!adding && <ErrorText>{saveError}</ErrorText>}<GoodText>{done}</GoodText>
      <Heading>Admins</Heading>
      <DataTable rows={data.filter((p) => p.is_admin)} empty="No admins." columns={[{ label: 'Email', get: (p) => p.email }, { label: 'Last signed in', get: (p) => fmtTime(p.last_in) }, { label: 'Also works at', get: (p) => p.business || '—' }, { label: 'Admin access', get: (p) => (p.is_me ? 'This is you' : <Button size="sm" disabled={busy} onClick={() => remove(p)}>Remove</Button>) }]} />
      <Heading className="mt-8">Everyone</Heading>
      <Input aria-label="Search people" placeholder="Search by email or business" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-[340px] mb-4" />
      <DataTable rows={rows} empty="Nobody matches." columns={[{ label: 'Email', get: (p) => p.email }, { label: 'Business', get: (p) => (p.tenant_id ? <Link className="text-[var(--brand)]" to={`/businesses/${p.tenant_id}`}>{p.business}</Link> : '—') },
        { label: 'Role', get: (p) => (p.role ? `${p.role}${p.active ? '' : ' (switched off)'}` : p.is_admin ? 'Admin' : 'No business yet') }, { label: 'Email confirmed', get: (p) => (p.confirmed ? 'Yes' : 'No') }, { label: 'Joined', get: (p) => fmtDate(p.created_at) }, { label: 'Last signed in', get: (p) => fmtTime(p.last_in) },
        { label: 'Password', get: (p) => <Button size="sm" disabled={busy} onClick={() => reset(p)}>Send reset email</Button> }]} />
      {adding && <Modal title="Add an admin" onClose={() => setAdding(false)}>
        <form onSubmit={(e) => { e.preventDefault(); setAdmin(email.trim(), true) }}>
          <p className="text-[14px] mb-4">They need a confirmed Sellaris login that does not belong to a business. They will be able to see and change every business.</p>
          <Field label="Their email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
          <div className="mt-4"><ErrorText>{saveError}</ErrorText></div><SaveBar busy={busy} label="Make admin" onCancel={() => setAdding(false)} />
        </form></Modal>}
    </>
  )
}
