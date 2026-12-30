// Shows an alert when Sellaris is closed or the phone is locked. Loaded by the app's service worker.
self.addEventListener('push', (e) => {
  let m = {}
  try { m = e.data.json() } catch { /* an empty alert still has to show something */ }
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const looking = pages.some((c) => c.visibilityState === 'visible' && c.focused)
    // The open app rings by itself. iPhones still insist on showing it, so there it comes without a sound.
    // An alert about another of their businesses is always shown.
    if (looking && m.tag !== 'test' && !m.link?.startsWith('/open/') && !/iPhone|iPad|Macintosh/.test(self.navigator.userAgent)) return
    await self.registration.showNotification(m.title || 'Sellaris', { body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: 'pwa-192.png', badge: 'badge.png', silent: looking && m.tag !== 'test', vibrate: looking ? undefined : [300, 120, 300], data: { link: m.link } })
    if (!looking) self.navigator.setAppBadge?.().catch(() => {})
  })())
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const link = typeof e.notification.data?.link === 'string' && /^\/(?!\/)/.test(e.notification.data.link) ? e.notification.data.link : '/'
  e.waitUntil((async () => {
    const [page] = await self.clients.matchAll({ type: 'window' })
    if (page) { page.postMessage({ open: link }); return page.focus() }
    return self.clients.openWindow(`./#${link}`)
  })())
})
