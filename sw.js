/* Homebase service worker: shows push alerts, opens the app when one is tapped,
   and keeps a copy of the app's files so it opens with no signal. */
// Named hbf-… so it never touches the other Homebase on this same github.io address.
const CACHE = 'hbf-app-v55';
const SHELL = ['./', './index.html', './platform.js', './config.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/apple-touch-icon.png', './vendor/supabase.js', './quickparse.js', './schedread.js', './kitchen/', './kitchen-scene.js', './kitchen/manifest.webmanifest', './icons/kitchen-180.png'];
// The co-parent app's files. Only phones that have opened a co-parent home keep them: platform.js asks for them ('save-coparent'),
// and after that every new version saves them too. Each on its own, so one missing file never stops the rest.
const COPARENT = ['./coparent.css', './coparent-core.js', './coparent.js', './coparent-ui.js', './coparent-events.js', './coparent-kids.js', './coparent-schedule.js',
  './coparent-mine.js', './coparent-money.js', './coparent-messages.js', './coparent-setup.js',
  ...['morning', 'day', 'evening', 'night'].flatMap(t => ['here', 'here-car', 'there', 'there-car'].map(k => `./coparent-art/${t}-${k}.webp`))];
const saveCoparent = async fresh => { const c = await caches.open(CACHE);
  await Promise.all(COPARENT.map(async u => { if (fresh || !(await c.match(u))) await c.add(fresh ? new Request(u, { cache: 'reload' }) : u).catch(() => {}); })); };
self.addEventListener('message', e => { if (e.data === 'save-coparent') e.waitUntil(saveCoparent(false)); });

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const co = await caches.match('./coparent.js').catch(() => null);
    // cache: 'reload' skips the browser's own 10-minute copy, so a new version saves the new files
    await caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).catch(() => {});
    if (co) await saveCoparent(true).catch(() => {});
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('hbf-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// Network first, so updates show up right away; the saved copy is only used when offline.
const CACHEABLE = u => u.origin === self.location.origin || u.hostname === 'cdn.jsdelivr.net' ||
  u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  // Videos stream in pieces (range requests), which can't be saved; let the browser fetch them directly.
  if (req.method !== 'GET' || !CACHEABLE(u) || req.headers.has('range') || /\.mp4$/i.test(u.pathname)) return;
  e.respondWith((async () => {
    try {
      // Our own files are checked with the server every time (GitHub Pages lets the browser keep a copy
      // for 10 minutes, which made updates take that long to show up). Unchanged files cost almost nothing.
      let res = await (u.origin === self.location.origin ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req));
      // a page that came through a redirect can't be handed back as-is (Safari refuses it), so copy it
      if (res.redirected) res = new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
      if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    } catch (err) {
      const hit = await (await caches.open(CACHE)).match(req, { ignoreSearch: u.origin === self.location.origin });
      if (hit) return hit;
      if (req.mode === 'navigate') { const shell = await (await caches.open(CACHE)).match('./index.html'); if (shell) return shell; }
      throw err;
    }
  })());
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  // The number on the app icon (late items plus new notes), when the alert carries it.
  if (typeof d.badge === 'number' && self.navigator && self.navigator.setAppBadge) {
    try { (d.badge ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {}); } catch (err) { /* not supported */ }
  }
  // Every alert gets its own tag. iPhones silently replace a notification that reuses the tag
  // of one still in Notification Center (no banner, no sound), which hid repeat alerts.
  e.waitUntil(self.registration.showNotification(d.title || 'Homebase', {
    body: d.body || '',
    tag: (d.tag || 'homebase') + '-' + Date.now(),
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    data: { url: d.url || './' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if ('focus' in w) { try { await w.navigate(url); } catch (err) { /* keep the open page */ } return w.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
