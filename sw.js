// BedoMaxBuono - service worker: tiene l'app nel telefono per lavorare SENZA CAMPO
// e (dalla 0.2.0) riceve la NOTIFICA quando l'ufficio manda un buono nuovo.
// Cambiare VERSIONE a ogni pubblicazione: i telefoni scaricano la nuova app al primo collegamento.
const VERSIONE = 'bmbuono-0.4.0';
const FILE = ['./', './index.html', './manifest.json', './zxing-reader.js', './zxing_reader.wasm',
              './icona-192.png', './icona-512.png', './icona-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bmbuono-') && k !== VERSIONE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;   // cloud: mai in cache
  // pagina: prima la rete (per prendere gli aggiornamenti), se non c'e' campo quella salvata
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request, {cache: 'no-store'}).then(r => { const c = r.clone(); caches.open(VERSIONE).then(k => k.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});

// notifica dall'ufficio: {t: titolo, b: testo, id: id del buono}
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {b: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.t || 'Nuovo buono', {
    body: d.b || 'L\'ufficio ti ha mandato un buono.', icon: './icona-192.png',
    tag: 'buono-' + (d.id || ''), renotify: true, data: {id: d.id || ''}}));
});
// toccando la notifica si apre l'app sul buono
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = (e.notification.data || {}).id || '';
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) { c.postMessage({apri: id}); return c.focus(); }
    return self.clients.openWindow('./' + (id ? '?buono=' + encodeURIComponent(id) : ''));
  }));
});
