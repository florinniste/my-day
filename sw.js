importScripts('config.js');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
/* iOS cere ca fiecare push să arate o notificare; textul e fix, deci nu trece nimic personal prin rețea */
self.addEventListener('push', e => {
  e.waitUntil(self.registration.showNotification('My Day', { body: 'Ai un mesaj nou în Chat', icon: 'icon-192.png', tag: 'chat', renotify: true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(self.MYDAY.url));
});
