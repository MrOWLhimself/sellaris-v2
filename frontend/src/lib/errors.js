// Browsers word a dropped connection differently: Chrome "Failed to fetch",
// Safari "Load failed", Firefox "NetworkError when attempting to fetch".
export function isNetworkError(e) {
  // A code means the server answered, whatever the phone says about its connection. 57014 is the server running out of time.
  if (typeof e?.code === 'string' && e.code && e.code !== '57014') return false
  return !navigator.onLine || /fetch|load failed|networkerror|network request|timed? ?out/i.test(e?.message || '')
}
// What a person reads when something fails.
export const NO_NET = 'You need the internet for this. It will try again by itself when the internet is back.'
export const sayError = (e) => (isNetworkError(e) ? NO_NET : e.message)
