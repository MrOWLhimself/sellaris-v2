import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { can } from '@/lib/permissions'
import { keep, kept } from '@/lib/keep'

// A staff member's `branch_id` on the staff table is their DEFAULT/home
// branch. Back-office roles (owner, administrator, manager) can switch
// which branch they're actively viewing/operating in for the current
// session — a cashier stays pinned to their assigned till. This is a
// session-level UI concern, not a DB write: switching branches doesn't
// change who you are, just what you're currently looking at.
const BranchContext = createContext(null)

export function BranchProvider({ children }) {
  const { staff } = useAuth()
  const staffId = staff?.id
  const tenantId = staff?.tenant_id
  const homeBranchId = staff?.branch_id ?? null
  // Owners can exist without a role row; the owner check covers them.
  const backOffice = staff?.backOfficeAccess ?? can(staff, 'settings')
  const [activeBranchId, setActiveBranchId] = useState(null)
  const [availableBranches, setAvailableBranches] = useState([])
  const [canSwitch, setCanSwitch] = useState(false)

  useEffect(() => {
    if (!staffId) {
      setActiveBranchId(null)
      setAvailableBranches([])
      setCanSwitch(false)
      return
    }

    setActiveBranchId(homeBranchId)

    let live = true
    const show = (branches) => { setAvailableBranches(branches || []); setCanSwitch(backOffice && (branches?.length || 0) > 1) }
    show(kept(`branches-${tenantId}`))
    async function loadBranches() {
      const { data: branches, error } = await supabase
        .from('branches')
        .select('id, name, is_warehouse')
        .eq('tenant_id', tenantId)
        .eq('is_warehouse', false)
        .is('archived_at', null)
        .order('name')
      if (!live || error) return // offline: keep the list we had
      keep(`branches-${tenantId}`, branches); show(branches)
    }
    loadBranches()
    return () => { live = false }
  // Individual fields, not the staff object: it is rebuilt on every token
  // refresh, which would silently switch the till back to the home branch.
  }, [staffId, tenantId, homeBranchId, backOffice])

  return (
    <BranchContext.Provider value={{ activeBranchId, setActiveBranchId, availableBranches, canSwitch }}>
      {children}
    </BranchContext.Provider>
  )
}

export function useBranch() {
  const ctx = useContext(BranchContext)
  if (!ctx) throw new Error('useBranch must be used inside BranchProvider')
  return ctx
}
