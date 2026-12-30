import { useAuth } from '@/context/AuthContext'
import { rpc } from '@/lib/api'
import { isOwner } from '@/lib/permissions'
import { Button } from '@/components/ui/Button'
import { ErrorText, useSave } from '@/components/ui/Kit'

// The free trial starts the day the owner presses this, once for each business.
export function TrialStart({ variant = 'primary', className = '', onDone }) {
  const { staff, refreshStaff } = useAuth()
  const { busy, error, save } = useSave()
  if (!staff.trialDays) return null
  if (!isOwner(staff)) return <p className={`text-[14.5px] text-[var(--ink-text-muted)] ${className}`}>The owner can try everything free for {staff.trialDays} days.</p>
  const start = async () => { if (await save(async () => { await rpc('start_trial', { p_tenant_id: staff.tenant_id }); await refreshStaff() })) onDone?.() }
  return <div className={className}><ErrorText>{error}</ErrorText><Button variant={variant} disabled={busy} onClick={start}>{busy ? 'Starting…' : `Try everything free for ${staff.trialDays} days`}</Button></div>
}
