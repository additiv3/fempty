/* fempty – Offline-Speicher. Vorlage: vite.config.ts trägt Name und Dateiliste ein und schreibt dist/sw.js. */
const CACHE = "fempty-f0cabbd887ca";
const FILES = ["./","apple-touch-icon.png","assets/firebaseStore-Bdn_1gr4.js","assets/index-CRZZfH_F.js","assets/index-D0KRZkHa.css","assets/oxanium-latin-600-normal-DNQhW0y0.woff","assets/oxanium-latin-600-normal-DW9ldEDP.woff2","assets/oxanium-latin-700-normal-b_KP-pae.woff","assets/oxanium-latin-700-normal-l0hKEjh4.woff2","icon-192.png","icon-512.png","index.html","manifest.webmanifest"];
const PREFIX = 'fempty-'; // additiv3.github.io teilt sich den Speicher mit anderen Apps: nur eigene Einträge anfassen

// Erst wenn wirklich alle Dateien da sind, gilt die neue Version als eingerichtet.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Alte Versionen erst löschen, wenn die Seite meldet, dass sie fertig geladen ist und zu DIESEM Speicher gehört.
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'loaded') return;
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      const ownScript = await cache.match(event.data.script, { ignoreVary: true });
      if (!ownScript || self.registration.installing || self.registration.waiting) return;
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
    }),
  );
});

// ignoreVary: Manche Server schicken „Vary“ mit. Ohne das fände die App offline ihre eigenen Dateien nicht wieder.
const MATCH = { ignoreSearch: true, ignoreVary: true };
const fromCache = async (request) =>
  (await (await caches.open(CACHE)).match(request, MATCH)) || caches.match(request, MATCH);

// Startseite: Netz zuerst (höchstens 3 s), damit neue Versionen sofort da sind. Ohne Netz aus dem Speicher.
async function page(request) {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000));
  try {
    const response = await Promise.race([fetch(request.url, { cache: 'no-cache' }), timeout]);
    if (response.ok) return response;
  } catch {
    /* offline oder zu langsam */
  }
  return (await fromCache('./')) || fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else event.respondWith(fromCache(request).then((hit) => hit || fetch(request)));
});
