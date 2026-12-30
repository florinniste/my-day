importScripts('config.js');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  /* o versiune nouă se vede imediat, nu la a doua deschidere */
  for (const c of await self.clients.matchAll({ type: 'window' })) if (!c.url.includes('claude.ai')) c.navigate(c.url).catch(() => {});
})()));
/* pagina vine mereu proaspătă, nu din memoria de 10 minute a găzduirii */
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request.url, { cache: 'no-store' }));
});
/* iOS cere ca fiecare push să arate o notificare; textul e fix, deci nu trece nimic personal prin rețea */
self.addEventListener('push', e => {
  e.waitUntil(self.registration.showNotification('My Day', { body: 'Ai un mesaj nou în Chat', icon: 'icon-192.png', tag: 'chat', renotify: true }));
});
/* iOS deschide aplicația, nu un link de pe alt site: lasă un semn, iar pagina merge singură mai departe în Chat */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    await (await caches.open('semn')).put('deschide', new Response('1'));
    const c = (await self.clients.matchAll({ type: 'window' }))[0];
    if (!c) return self.clients.openWindow('./');
    c.postMessage('deschide');
    return c.focus();
  })());
});
