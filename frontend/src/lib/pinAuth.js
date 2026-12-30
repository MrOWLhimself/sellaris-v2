import { openDB } from 'idb'

// PIN-based quick switching for a SHARED DEVICE (e.g. a till behind
// the bar). The PIN never touches the server and isn't a real
// authentication factor on its own — it's a local convenience lock
// on top of a session this exact device already has, from a real
// email/password login that happened at least once.
//
// How it works:
// 1. Staff signs in with email/password (once, ever, per device).
// 2. They set a 4-digit PIN. We hash it (SHA-256 + device-local salt,
//    Web Crypto, never plaintext) and cache it alongside their
//    Supabase refresh token, IndexedDB, scoped to this browser/device.
// 3. Next time, tapping their name + entering the right PIN uses the
//    cached refresh token to restore THEIR session — no email/password
//    typing, no network password check, just a local unlock.
// 4. Refresh tokens rotate on use (Supabase default) — every time we
//    use one, we must overwrite the cache with the new one, or the
//    next unlock will fail.

const DB_NAME = 'sellaris-pin-auth'
const STORE_NAME = 'pin_profiles'
const ATTEMPTS_STORE = 'pin_attempts'
const DB_VERSION = 2
const MAX_ATTEMPTS = 5
const PASSWORD_AFTER = 10 // wrong PINs in a row, then only the password opens it
const LOCKOUT_MS = 60 * 1000 // 1 minute

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'staffId' })
      }
      if (!db.objectStoreNames.contains(ATTEMPTS_STORE)) {
        db.createObjectStore(ATTEMPTS_STORE, { keyPath: 'staffId' })
      }
    },
  })
}

// PIN attempt throttling: after 5 wrong PINs for one staff profile on
// this device, lock that profile out for a minute. Purely local (no
// server round-trip needed to enforce it) — this isn't stopping a
// determined attacker with device access, it's stopping "someone
// mashing random 4-digit codes" from ever succeeding by chance.
export async function checkLockout(staffId) {
  const db = await getDb()
  const record = await db.get(ATTEMPTS_STORE, staffId)
  if (!record) return { locked: false }

  if (record.count >= PASSWORD_AFTER) return { locked: true, usePassword: true }
  if (record.count % MAX_ATTEMPTS === 0) {
    const elapsed = Date.now() - record.lastAttempt
    if (elapsed < LOCKOUT_MS) {
      return { locked: true, retryInMs: LOCKOUT_MS - elapsed }
    }
    return { locked: false } // waited long enough; the count goes on until the right PIN
  }
  return { locked: false }
}

export async function recordFailedAttempt(staffId) {
  const db = await getDb()
  const existing = await db.get(ATTEMPTS_STORE, staffId)
  const count = (existing?.count || 0) + 1
  await db.put(ATTEMPTS_STORE, { staffId, count, lastAttempt: Date.now() })
  return count
}

export async function clearAttempts(staffId) {
  const db = await getDb()
  await db.delete(ATTEMPTS_STORE, staffId)
}

async function hashPin(pin, staffId) {
  // staffId as salt: same PIN, different staff on the same device,
  // different hash — prevents trivially comparing hashes across profiles.
  const enc = new TextEncoder().encode(`${staffId}:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', enc)
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function savePinProfile({ staffId, userId, name, businessName, pin, refreshToken }) {
  const db = await getDb()
  const pinHash = await hashPin(pin, staffId)
  // One login has one PIN on this device, whichever business it opens.
  if (userId) for (const p of await db.getAll(STORE_NAME)) if (p.userId === userId && p.staffId !== staffId) await db.delete(STORE_NAME, p.staffId)
  await db.put(STORE_NAME, { staffId, userId, name, businessName, pinHash, refreshToken, updatedAt: new Date().toISOString() })
}

// Matched by the login the token belongs to, never by who was last on screen:
// on a shared tablet those can differ for a moment while people switch.
export async function updateCachedToken(userId, refreshToken) {
  const db = await getDb()
  for (const profile of await db.getAll(STORE_NAME)) {
    if (profile.userId === userId) await db.put(STORE_NAME, { ...profile, refreshToken, updatedAt: new Date().toISOString() })
  }
}

export async function listPinProfiles() {
  const db = await getDb()
  return db.getAll(STORE_NAME)
}

// The PIN of this staff record, or of the same login in another business.
async function findProfile(staffId, userId) {
  const db = await getDb()
  return (await db.get(STORE_NAME, staffId)) || (userId ? (await db.getAll(STORE_NAME)).find((p) => p.userId === userId) : undefined)
}
export const hasPinProfile = async (staffId, userId) => !!(await findProfile(staffId, userId))
// The name tile on a shared device says which business it opens.
export async function renamePinProfile(userId, name, businessName) {
  const db = await getDb()
  for (const p of await db.getAll(STORE_NAME)) if (p.userId === userId) await db.put(STORE_NAME, { ...p, name, businessName })
}

// Returns the cached refresh token if the PIN matches this staff
// member's profile on this device, otherwise null.
export async function verifyPin(staffId, pin) {
  const db = await getDb()
  const profile = await db.get(STORE_NAME, staffId)
  if (!profile) return null
  const candidateHash = await hashPin(pin, staffId)
  return candidateHash === profile.pinHash ? profile.refreshToken : null
}

// One try at a PIN: { ok, token } or what to tell the person.
export async function tryPin(askedId, pin, userId) {
  const staffId = (await findProfile(askedId, userId))?.staffId || askedId
  const FULL = { error: 'Too many wrong PINs. Use your password instead.', usePassword: true }
  const wait = await checkLockout(staffId)
  if (wait.usePassword) return FULL
  if (wait.locked) return { error: `Too many wrong PINs. Try again in ${Math.ceil(wait.retryInMs / 1000)} seconds.` }
  const token = await verifyPin(staffId, pin)
  if (token) { await clearAttempts(staffId); return { ok: true, token } }
  const count = await recordFailedAttempt(staffId)
  if (count >= PASSWORD_AFTER) return FULL
  const left = MAX_ATTEMPTS - (count % MAX_ATTEMPTS)
  return { error: count % MAX_ATTEMPTS === 0 ? 'Too many wrong PINs. Try again in 60 seconds.' : `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.` }
}

export async function removePinProfile(staffId) {
  const db = await getDb()
  await db.delete(STORE_NAME, staffId)
}
