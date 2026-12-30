// Mirrors app_private.has_permission in the database. The database is what
// actually enforces access; this only decides what to show.
export function can(staff, permission) {
  if (!staff) return false
  const role = (staff.roleName || staff.role || '').toLowerCase()
  if (role === 'owner' || role === 'administrator') return true
  return roleCan(staff.permissions, permission)
}
// Roles made before these rights were split off keep what Sell used to give them.
const FROM_SELL = ['customers', 'bookings', 'jobs', 'pharmacy']
export const roleCan = (p, k) => (p?.[k] ?? (FROM_SELL.includes(k) ? p?.sales : false)) === true

export const isOwner = (staff) => ['owner', 'administrator'].includes((staff?.roleName || staff?.role || '').toLowerCase())

export const canAny = (staff, permissions) => permissions.some((p) => can(staff, p))
