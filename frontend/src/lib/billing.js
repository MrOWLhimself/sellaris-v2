import { supabase } from '@/lib/supabase'

// Calls one of our functions on the server, and turns its answer into a plain error.
export async function callServer(name, body, unreachable = 'Could not reach the server. Check your internet and try again.') {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (!error) return data
  const answer = await error.context?.json?.().catch(() => null)
  throw new Error(answer?.error || unreachable)
}
const payProblem = 'Could not reach the payment service. Check your internet and try again.'
export const billing = (body) => callServer('billing-checkout', body, payProblem)
export const shopPay = (body) => callServer('shop-pay', body, payProblem)
