// Browsers word a dropped connection differently: Chrome "Failed to fetch",
// Safari "Load failed", Firefox "NetworkError when attempting to fetch".
export function isNetworkError(e) {
  return !navigator.onLine || /fetch|load failed|networkerror|network request|timed? ?out/i.test(e?.message || '')
}
