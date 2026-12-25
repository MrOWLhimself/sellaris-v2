import { supabase } from '@/lib/supabase'

// Pilot/bootstrap tenant ID. Used ONLY by the first-time "claim
// ownership" flow on the login page, since that RPC needs an explicit
// tenant to target before any staff session exists. Never render this
// business's name as hardcoded UI text anywhere in the app — Sellaris
// is a multi-tenant platform for any business, not built around this
// one. All on-screen business/branch names must come from the database
// (staff.businessName / staff.branchName via AuthContext), never a
// string literal in a component.
export const CURRENT_TENANT_ID = 'a59ac3ab-1b0c-449d-a1fd-60371d3aa500'

// Saves business settings. Returns an error message, or null on success.
// Selecting the row back matters: a save the database refuses changes
// nothing and raises no error, which used to show as "Saved".
export async function saveTenantSettings(tenantId, changes) {
  const { data, error } = await supabase.from('tenants').update(changes).eq('id', tenantId).select('id')
  if (error) return error.message
  if (!data?.length) return "Not saved: you don't have permission to change settings."
  return null
}
