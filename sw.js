/* Il Banco by Salute! — service worker : garde l'interface en cache, jamais les données. */
const VERSION = 'ilbanco-v1.20';
const FICHIERS = ['./', 'index.html', 'style.css', 'app.js', 'manifest.json', 'icons/icon-192.png?v=2', 'icons/icon-512.png?v=2', 'icons/apple-touch-icon.png?v=2', 'icons/icon-maskable-192.png?v=2', 'icons/icon-maskable-512.png?v=2', 'icons/favicon-48.png?v=2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // le moteur Google n'est jamais mis en cache
  // Réseau d'abord (pour recevoir les mises à jour), cache si pas de connexion
  e.respondWith(fetch(e.request).then((r) => { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
