import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { get, updateRow } from '@/lib/api'
import { openPrivate, privateLink, uploadPrivate } from '@/lib/actions'
import { lockedBy } from '@/lib/plans'
import { fmtDate, today } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { ErrorText, Field, Heading, Muted, SaveBar, useLoad, useSave } from '@/components/ui/Kit'

export const RATING = { 5: 'Excellent', 4: 'Good', 3: 'Doing the job', 2: 'Needs to improve', 1: 'Poor' }
const niceName = (n) => (n.includes('~') ? n.split('~')[0] : 'File')

// Photo, documents and reviews for one employee. Saved separately from the form below it.
export function EmployeeExtras({ employee }) {
  const { staff } = useAuth()
  const folder = `staff/${employee.id}`
  const { busy, error, save } = useSave()
  const [photo, setPhoto] = useState(null)
  const [docName, setDocName] = useState('')
  const [review, setReview] = useState(null)
  const { data, reload } = useLoad(async () => {
    const [files, reviews] = await Promise.all([
      supabase.storage.from('private-files').list(`${staff.tenant_id}/${folder}`, { sortBy: { column: 'created_at', order: 'desc' } }).then((r) => r.data || []),
      get(supabase.from('staff_reviews').select('*, by:staff!staff_reviews_reviewer_fkey(name)').eq('employee_id', employee.id).order('day', { ascending: false })),
    ])
    return { files: files.filter((f) => f.id && !f.name.startsWith('Photo~')), reviews }
  }, [employee.id])
  const [path, setPath] = useState(employee.photo_path)
  useEffect(() => { if (path) privateLink(path).then(setPhoto).catch(() => {}) }, [path])
  const pick = (then) => (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) then(f) }
  const addPhoto = pick((f) => save(async () => { if (!f.type.startsWith('image/')) throw new Error('Choose a photo.'); const p = await uploadPrivate(staff, folder, f, 'Photo'); await updateRow('employees', employee.id, { photo_path: p }); setPath(p) }))
  const addDoc = pick(async (f) => { if (await save(() => uploadPrivate(staff, folder, f, docName || 'Document'))) { setDocName(''); reload() } })
  const removeDoc = async (f) => { if (window.confirm(`Delete ${niceName(f.name)}?`) && await save(async () => { const { error: e } = await supabase.storage.from('private-files').remove([`${staff.tenant_id}/${folder}/${f.name}`]); if (e) throw new Error('Not deleted. Try again.') })) reload() }
  const chooser = 'inline-flex items-center h-10 md:h-8 px-3 rounded-[var(--radius)] border border-[var(--line-strong)] text-[14px] font-medium cursor-pointer hover:bg-[var(--surface-2)] focus-within:outline-2 focus-within:outline-[var(--brand)]'
  return (
    <div className="mb-7 pb-6 border-b border-[var(--line)]">
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-4 mb-5">
        {photo ? <img src={photo} alt={employee.name} className="w-16 h-16 rounded-full object-cover" /> : <span className="w-16 h-16 rounded-full bg-[var(--surface-3)] flex items-center justify-center text-[22px] font-medium">{employee.name[0]?.toUpperCase()}</span>}
        <label className={chooser}>{path ? 'Change photo' : 'Add photo'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={addPhoto} /></label>
      </div>
      <Heading>Documents</Heading>
      {data?.files.length > 0 && <ul className="divide-y divide-[var(--line)] text-[14px] mb-3">{data.files.map((f) => <li key={f.id} className="py-2 flex justify-between gap-3"><button className="text-[var(--brand)]" onClick={() => save(() => openPrivate(`${staff.tenant_id}/${folder}/${f.name}`))}>{niceName(f.name)}</button><span className="flex gap-3"><Muted>{fmtDate(f.created_at)}</Muted><button disabled={busy} onClick={() => removeDoc(f)} className="text-[var(--danger)]">Delete</button></span></li>)}</ul>}
      <div className="flex gap-2 items-center mb-6"><Input aria-label="Document name" value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="e.g. ID card, contract, certificate" className="max-w-[280px]" /><label className={chooser}>{busy ? 'Saving…' : 'Choose file'}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={busy} onChange={addDoc} /></label></div>
      <div className="flex justify-between items-center mb-3"><Heading className="mb-0!">Reviews</Heading>{!review && !lockedBy(staff, 'staff_work') && <Button size="sm" onClick={() => setReview({ day: today(), rating: 3, good: '', improve: '', goals: '', shared: false })}>Write a review</Button>}</div>
      {review && <ReviewForm start={review} employee={employee} onClose={() => setReview(null)} onDone={() => { setReview(null); reload() }} />}
      {data?.reviews.length === 0 && !review && <Muted>{lockedBy(staff, 'staff_work') ? `Reviews come with the ${lockedBy(staff, 'staff_work')} plan.` : 'No reviews yet.'}</Muted>}
      <ul className="divide-y divide-[var(--line)] text-[14px]">{data?.reviews.map((r) => <li key={r.id} className="py-2.5"><Review r={r} /><Muted>{r.by?.name ? `By ${r.by.name}. ` : ''}{r.shared ? 'They can see this.' : 'Only payroll can see this.'} <button className="text-[var(--brand)]" onClick={() => setReview(r)}>Change</button></Muted></li>)}</ul>
    </div>
  )
}

export const Review = ({ r }) => (
  <><div className="font-medium">{RATING[r.rating]}, {fmtDate(r.day)}</div>{r.good && <p>Went well: {r.good}</p>}{r.improve && <p>To improve: {r.improve}</p>}{r.goals && <p>Goals: {r.goals}</p>}</>
)

function ReviewForm({ start, employee, onClose, onDone }) {
  const { staff } = useAuth()
  const { busy, error, save } = useSave()
  const [f, setF] = useState(start)
  const text = (k, label) => <Field label={label} className="sm:col-span-2"><Input value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  async function submit(e) {
    e.preventDefault()
    const row = { day: f.day, rating: Number(f.rating), good: f.good || null, improve: f.improve || null, goals: f.goals || null, shared: f.shared }
    if (await save(() => (f.id ? updateRow('staff_reviews', f.id, row) : get(supabase.from('staff_reviews').insert({ ...row, tenant_id: staff.tenant_id, employee_id: employee.id }))))) onDone()
  }
  return (
    <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4 p-4 bg-[var(--surface-2)] rounded-[var(--radius)] mb-3">
      <Field label="Date"><Input type="date" max={today()} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} required /></Field>
      <Field label="How are they doing?"><Select value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{RATING[n]}</option>)}</Select></Field>
      {text('good', 'What went well')}{text('improve', 'What to improve')}{text('goals', 'Goals for next time')}
      <label className="sm:col-span-2 text-[14px] flex gap-2 items-center"><input type="checkbox" checked={f.shared} onChange={(e) => setF({ ...f, shared: e.target.checked })} className="w-4 h-4 accent-[var(--brand)]" />Let them read it in My work</label>
      <div className="sm:col-span-2 -mt-3"><ErrorText>{error}</ErrorText><SaveBar busy={busy} label="Save review" onCancel={onClose} /></div>
    </form>
  )
}
