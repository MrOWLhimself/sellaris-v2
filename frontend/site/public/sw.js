// The first upload to sellarisapp.com was the business app, and it stored a
// copy of itself in each visitor's browser. This removes that copy and
// reloads the page. The app itself now lives on v.sellarisapp.com.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) await caches.delete(key)
  await self.registration.unregister()
  for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate(page.url).catch(() => {})
})()))
