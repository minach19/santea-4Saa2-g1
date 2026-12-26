// Notifications Firebase quand le site est en arrière-plan ou fermé. Le texte reçu est neutre : aucun résultat médical n'y figure.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data.json().data ?? {}; } catch { /* message vide */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(data.titre || 'SANTÉA', { body: data.message || '', icon: '/favicon.svg', tag: data.lien || 'santea', data: { lien: data.lien } }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => l.forEach((c) => c.postMessage({ type: 'santea-push' }))),
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.lien || '/patient', self.location.origin);
  if (url.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (l) => {
    if (!l.length) return self.clients.openWindow(url.href);
    await l[0].focus();
    return l[0].navigate(url.href);
  }));
});
