// The app-store versions open the same Sellaris. Stores do not allow paying for a plan inside them, so those buttons hide.
const KEY = 'sellaris-app'
try {
  const from = new URLSearchParams(window.location.search).get('app')
  if (['android', 'ios'].includes(from) || document.referrer.startsWith('android-app://')) sessionStorage.setItem(KEY, from || 'android')
} catch { /* no storage: treated as the website */ }
export const inStoreApp = () => { try { return !!sessionStorage.getItem(KEY) } catch { return false } }
