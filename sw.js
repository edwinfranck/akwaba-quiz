/* Ancienne adresse : ce service worker ne sert plus qu'à se supprimer lui-même.
   Les navigateurs revérifient sw.js à chaque navigation : les appareils qui avaient
   installé le quiz depuis GitHub Pages récupèrent ce fichier, vident leur cache
   et se désenregistrent, puis la page les renvoie vers la nouvelle adresse. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((c) => c.navigate(c.url));
  })());
});
