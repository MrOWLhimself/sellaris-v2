import { setPwa } from '@/lib/pwa'

// Kept apart from pwa.js because only the app, not the public website, has a saved copy to update.
// A new version waits until the person says yes, so it never interrupts a sale. Right after opening nothing is lost, so it goes in at once.
export async function startUpdates() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  const { registerSW } = await import('virtual:pwa-register')
  // The page itself must be opened again to use the new files.
  const go = () => { navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true }); swap(true) }
  const swap = registerSW({
    onNeedRefresh() { if (performance.now() < 8000 && !navigator.userActivation?.hasBeenActive) go(); else setPwa({ update: go }) },
    onRegisteredSW(url, reg) {
      const look = () => { if (navigator.onLine && document.visibilityState === 'visible') reg?.update().catch(() => {}) }
      setInterval(look, 30 * 60000); document.addEventListener('visibilitychange', look)
    },
  })
  navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.open === 'string' && e.data.open.startsWith('/')) window.location.hash = e.data.open })
}
