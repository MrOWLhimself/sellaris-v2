// The last thing each screen showed, so it opens at once and still shows something without internet.
const KEY = 'sellaris-keep:'
export function kept(key) { try { return JSON.parse(localStorage.getItem(KEY + key)) } catch { return null } }
export function keep(key, value) {
  try { const text = JSON.stringify(value); if (text.length < 400000) localStorage.setItem(KEY + key, text) } catch { /* storage full: only the head start is lost */ }
}
export function unkeep(key) { try { localStorage.removeItem(KEY + key) } catch { /* no storage */ } }
export function forgetKept() { try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k) } catch { /* no storage */ } }
