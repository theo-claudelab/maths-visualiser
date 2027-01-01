/*
 * Makes the site work with no internet. The build fills in the version and the list of files.
 * - The page itself always comes from the internet when there is any, so a new version shows straight away.
 * - Files with a hash in their name never change, so they come from here first.
 * - Everything on other sites (weather, exchange rates…) and /api is left alone.
 */
const VERSION = '__VERSION__';
const CACHE = `asyou-${VERSION}`;
const FILES = __FILES__;
// Some servers say a file varies with who asks, though these never do; without this, scripts wouldn't be found here
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        FILES.map(async (file) => {
          // Unchanged since the last version? Then there's no need to download it again
          const old = file.startsWith('/assets/') && (await caches.match(file, ANY));
          if (old) return cache.put(file, old);
          const res = await fetch(file, { cache: 'reload' });
          if (!res.ok) throw new Error(`${file}: ${res.status}`);
          return cache.put(file, res);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Keep one older version: a tab that's still open on it may yet need its files
      const old = (await caches.keys()).filter((k) => k.startsWith('asyou-') && k !== CACHE);
      await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

const SLOW = 4000; // ms to wait for the page before using the copy kept here

async function page(request) {
  const kept = async () => (await caches.open(CACHE)).match('/', ANY);
  const fresh = fetch(request);
  fresh.catch(() => {});
  try {
    return await Promise.race([fresh, new Promise((_, no) => setTimeout(() => no(new Error('slow')), SLOW))]);
  } catch {
    return (await kept()) ?? fresh;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    // Only starting again (core/region.ts): what's here already is what was on screen a moment ago
    const again = url.searchParams.has('again');
    if (url.pathname === '/') event.respondWith(again ? caches.open(CACHE).then((c) => c.match('/', ANY)).then((kept) => kept ?? fetch(request)) : page(request));
    return;
  }
  event.respondWith(caches.match(request, ANY).then((hit) => (hit && url.pathname.startsWith('/assets/') ? hit : fetch(request).catch(() => hit ?? Response.error()))));
});

/** What a reminder says is kept on the device (topics/reminders/logic/device.ts); only its id comes from the server. */
async function reminder(id) {
  const kept = await caches.open('reminders').then((c) => c.match('/reminders.json', ANY)).then((r) => r?.json()).catch(() => null);
  return kept?.[id] ?? { title: 'Something’s coming up', body: 'Open Asyou to see your day.', q: 'my day' };
}
// Alerts. What to say is worked out by the server (api/alerts.ts)
self.addEventListener('push', (event) => {
  let m = {};
  try {
    m = event.data.json();
  } catch {
    /* say something anyway: browsers insist on it */
  }
  const show = (n) => self.registration.showNotification(n.title || 'Asyou', { body: n.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: n.tag, data: { q: n.q || 'my alerts' } });
  event.waitUntil(m.r ? reminder(m.r).then((n) => show({ ...n, tag: m.r })) : show(m));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = `/?q=${encodeURIComponent(event.notification.data.q)}`;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async ([open]) => {
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url);
    }),
  );
});
