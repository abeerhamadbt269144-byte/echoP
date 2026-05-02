/* ══════════════════════════════════
   ECHO ALARM — sw.js
   Service Worker: offline cache +
   background alarm notifications
══════════════════════════════════ */
'use strict';

const CACHE = 'echo-v2';
const ASSETS = ['./', './index.html', './style.css', './app.js', './sounds.js'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => {
      self.clients.claim();
      scheduleNextWakeup(); // resume after SW restart
    })
  );
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).catch(() => r))
  );
});

/* ══ Ring storage inside SW cache ══ */
async function getRings() {
  try {
    const c = await caches.open('echo-rings-v1');
    const r = await c.match('rings');
    return r ? await r.json() : [];
  } catch { return []; }
}

async function setRings(rings) {
  try {
    const c = await caches.open('echo-rings-v1');
    await c.put('rings', new Response(JSON.stringify(rings)));
  } catch {}
}

/* ══ Fire notification for a due ring ══ */
async function fireNotification(ring) {
  const label = ring.ampm === 'AM' ? 'ص' : 'م';
  const mm    = String(ring.minute).padStart(2, '0');
  await self.registration.showNotification('Echo — المنبه يرن', {
    body:             `الساعة ${ring.hour}:${mm} ${label}`,
    icon:             './icon_192.png',
    badge:            './icon_96.png',
    tag:              `alarm-${ring.id}-${ring.fireAt}`,
    renotify:         true,
    requireInteraction: true,
    vibrate:          [400, 100, 400, 100, 400],
    silent:           false,
    data:             ring,
    actions:          [{ action: 'dismiss', title: 'إغلاق' }]
  });
}

/* ══ Check & fire all due rings ══ */
async function checkAndFire() {
  const now   = Date.now();
  const rings  = await getRings();
  const keep   = [];
  let   fired  = false;

  for (const ring of rings) {
    if (ring.fireAt <= now && ring.fireAt > now - 90000) {
      await fireNotification(ring);
      fired = true;
    } else if (ring.fireAt > now) {
      keep.push(ring);
    }
  }

  if (fired) await setRings(keep);
}

/* ══ Self-scheduling timer ══ */
let _timer = null;

async function scheduleNextWakeup() {
  if (_timer) { clearTimeout(_timer); _timer = null; }
  const rings = await getRings();
  if (!rings.length) return;

  const now  = Date.now();
  const next = rings.reduce((a, b) => a.fireAt < b.fireAt ? a : b);
  const diff = next.fireAt - now;

  if (diff <= 0) {
    await checkAndFire();
    await scheduleNextWakeup();
    return;
  }

  // Wake up slightly early to avoid drift; cap at 20min to stay alive
  const delay = Math.min(diff - 2000, 20 * 60 * 1000);
  _timer = setTimeout(async () => {
    await checkAndFire();
    await scheduleNextWakeup();
  }, Math.max(delay, 1000));
}

/* ══ Notification click ══ */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'dismiss') return;

  const data = e.notification.data || {};
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(wins => {
      for (const w of wins) {
        if (w.url.includes('index.html') || w.url.endsWith('/')) {
          w.focus();
          w.postMessage({ type: 'RING_NOW', data });
          return;
        }
      }
      return clients.openWindow('./index.html?ring=' + encodeURIComponent(JSON.stringify(data)));
    })
  );
});

/* ══ Messages from app ══ */
self.addEventListener('message', async e => {
  const { type, rings } = e.data || {};

  if (type === 'SCHEDULE_RINGS') {
    await setRings(rings);
    await scheduleNextWakeup();
    e.source && e.source.postMessage({ type: 'RINGS_SCHEDULED', count: rings.length });
  }

  if (type === 'CANCEL_ALL') {
    await setRings([]);
    if (_timer) { clearTimeout(_timer); _timer = null; }
  }
});

/* ══ Periodic background sync (Chrome Android) ══ */
self.addEventListener('periodicsync', e => {
  if (e.tag === 'echo-alarm-check') e.waitUntil(checkAndFire());
});
