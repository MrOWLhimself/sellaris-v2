import { openingSomething } from '@/lib/lock'
import { rpc } from '@/lib/api'
import { supabase } from '@/lib/supabase'

// Sensitive actions go through here. The database either does it now or sends it for approval.
// Returns true when it was done, false when it is waiting.
export async function submitAction(staff, kind, payload, note, key) {
  const r = await rpc('submit_action', { p_tenant_id: staff.tenant_id, p_kind: kind, p_payload: payload, p_note: note || null, p_key: key || crypto.randomUUID() })
  return !!r.done
}
export const WAITING = 'Sent for approval. You can follow it in Approvals.'

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }
// Private files: only people with the right can open them, through a link that lasts five minutes.
export async function uploadPrivate(staff, folder, file, name) {
  if (!TYPES[file.type]) throw new Error('Choose a photo or a PDF.')
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose a file smaller than 8 MB.')
  const clean = name ? `${name.replace(/[^\w -]/g, '').trim().slice(0, 60) || 'File'}~` : ''
  const path = `${staff.tenant_id}/${folder}/${clean}${crypto.randomUUID()}.${TYPES[file.type]}`
  const { error } = await supabase.storage.from('private-files').upload(path, file, { contentType: file.type })
  if (error) throw new Error('The file could not be saved. Try again.')
  return path
}
export async function privateLink(path) {
  const { data, error } = await supabase.storage.from('private-files').createSignedUrl(path, 300)
  if (error) throw new Error('That file could not be opened.')
  return data.signedUrl
}
export async function openPrivate(path) {
  openingSomething(); const tab = window.open('', '_blank') // opened first, or phones block it
  try { const url = await privateLink(path); if (tab) tab.location = url; else window.location = url } catch (e) { tab?.close(); throw e }
}
