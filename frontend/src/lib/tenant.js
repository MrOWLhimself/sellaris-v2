import { supabase } from '@/lib/supabase'

// Saves business settings. Returns an error message, or null on success.
// Selecting the row back matters: a save the database refuses changes
// nothing and raises no error, which used to show as "Saved".
export async function saveTenantSettings(tenantId, changes) {
  const { data, error } = await supabase.from('tenants').update(changes).eq('id', tenantId).select('id')
  if (error) return error.message
  if (!data?.length) return "Not saved: you don't have permission to change settings."
  return null
}
