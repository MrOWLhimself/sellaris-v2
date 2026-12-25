import { supabase } from '@/lib/supabase'

// Asks our payment function on the server, and turns its answer into a plain error.
export async function billing(body) {
  const { data, error } = await supabase.functions.invoke('billing-checkout', { body })
  if (!error) return data
  const answer = await error.context?.json?.().catch(() => null)
  throw new Error(answer?.error || 'Could not reach the payment service. Check your internet and try again.')
}
