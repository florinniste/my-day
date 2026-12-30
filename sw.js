importScripts('config.js');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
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
