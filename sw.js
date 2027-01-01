importScripts('config.js');
const VER = '7'; /* aceeași cu VER din index.html; se schimbă la fiecare modificare a acestui fișier */
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open('pagina').then(c => Promise.allSettled(['./', 'config.js', 'app.bin', 'cheie.bin', 'inter-l.woff2', 'inter-e.woff2'].map(u => c.add(new Request(u, { cache: 'reload' })))))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  await (await caches.open('semn')).put('ver', new Response(VER)).catch(() => {});
  /* o versiune nouă se vede imediat, nu la a doua deschidere */
  for (const c of await self.clients.matchAll({ type: 'window' })) if (!c.url.includes('claude.ai')) c.navigate(c.url).catch(() => {});
})()));
/* pagina vine proaspătă; când rețeaua lipsește sau întârzie (în mașină, de exemplu), după 2 secunde vine copia păstrată */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), nav = e.request.mode === 'navigate';
  if (u.origin !== self.location.origin || !(nav || /\/(config\.js|app\.bin|cheie\.bin|inter-\w\.woff2)$/.test(u.pathname))) return;
  if (/\/inter-\w\.woff2$/.test(u.pathname)) return e.respondWith(caches.open('pagina').then(async c => await c.match(u.pathname.split('/').pop()) || fetch(e.request.url).then(r => { if (r.ok) c.put(u.pathname.split('/').pop(), r.clone()).catch(() => {}); return r; })));
  const key = nav ? './' : u.pathname.split('/').pop();
  /* app.bin are peste 300 KB: dacă versiunea publicată e cea de pe telefon, pornește copia, fără descărcare. „v” = versiunea copiei; pagina îl șterge când vede că a rămas în urmă */
  const ia = async () => {
    const r = await fetch(e.request.url, { cache: 'no-store' });
    if (r.ok) await (await caches.open('pagina')).put(key, r.clone()).catch(() => {});
    return r;
  };
  const net = key !== 'app.bin' ? ia() : (async () => {
    const c = await caches.open('pagina'), t = await fetch('versiune.txt?' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => ''), v = /^[0-9a-f]{12}$/.test(t.trim()) ? t.trim() : '';
    if (v && await c.match('v').then(r => r?.text()) === v) { const o = await c.match(key); if (o) return o; }
    const r = await ia();
    if (r.ok && v) await c.put('v', new Response(v)).catch(() => {});
    return r;
  })();
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const old = await caches.open('pagina').then(c => c.match(key)).catch(() => null);
    if (!old) return net;
    return Promise.race([net.then(r => r.ok ? r : old, () => old), new Promise(r => setTimeout(r, 2000, old))]);
  })());
});
/* iOS cere ca fiecare push să arate o notificare; textul e fix, deci nu trece nimic personal prin rețea */
self.addEventListener('push', e => {
  /* „nr total necitite”: doar numărul de pe iconiță, după o bifă. iOS cere și aici o notificare, așa că apare fără sunet și se închide imediat */
  const nr = /^nr (\d+) (\d+)$/.exec(e.data?.text() || '');
  if (nr) return e.waitUntil((async () => {
    const n = +nr[1];
    await (n ? self.navigator.setAppBadge?.(n) : self.navigator.clearAppBadge?.())?.catch?.(() => {});
    await (await caches.open('semn')).put('rest', new Response(String(n - nr[2]))).catch(() => {});
    await self.registration.showNotification('My Day', { body: n ? `Pe iconiță: ${n}` : 'Totul e bifat', icon: 'icon-192.png', tag: 'numar', silent: true });
    for (const x of await self.registration.getNotifications({ tag: 'numar' })) x.close();
  })());
  /* „chat total necitite”: mesaj de la Memo; cu „factura” la sfârșit: avertizarea automată la facturi, care nu e de la Memo */
  const fct = / factura$/.test(e.data?.text() || '');
  e.waitUntil(Promise.all([
    /* „mesaj” rămâne până se deschide Chatul: dacă iOS nu anunță atingerea, pagina o deduce din faptul că notificarea nu mai e pe ecran */
    /* iOS scrie singur „from My Day” sub titlu, deci titlul e numele asistentului, lăsat de pagină în „semn” */
    caches.open('semn').then(c => c.match('nume')).then(r => r?.text()).catch(() => '').then(n => self.registration.showNotification(fct ? 'My Day' : (n || 'Memo').slice(0, 20), { body: fct ? 'O factură cere atenție' : 'Ți-a scris un mesaj', icon: 'icon-192.png', tag: 'chat', renotify: true })).then(async () => (await caches.open('semn')).put('mesaj', new Response(String(Date.now())))),
    /* numărul de pe iconiță: mesaje necitite + azi + restanțe, numărate la trimitere („chat total necitite”); rest = fără mesaje */
    (async () => {
      const m = /^chat (\d+) (\d+)(?: factura)?$/.exec(e.data?.text() || ''), c = await caches.open('semn');
      if (m) await c.put('rest', new Response(String(m[1] - m[2])));
      await self.navigator.setAppBadge?.(m ? +m[1] : 1 + (Number(await (await c.match('rest'))?.text()) || 0));
    })().catch(() => {})
  ]));
});
/* iOS deschide aplicația, nu un link de pe alt site: lasă un semn, iar pagina merge singură mai departe în Chat */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    await (await caches.open('semn')).put('deschide', new Response(String(Date.now())));
    const c = (await self.clients.matchAll({ type: 'window' }))[0];
    if (!c) return self.clients.openWindow('./');
    c.postMessage('deschide');
    return c.focus();
  })());
});
