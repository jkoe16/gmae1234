'use strict';
// 한반도 월드박스 서비스 워커: 게임 파일을 기기에 넣어 두어 인터넷이 없어도 켜지게 한다.
// 인터넷이 될 때는 늘 새 파일을 먼저 받아(새 버전 반영) 기기 사본도 바꿔 두고, 안 될 때만 기기 사본을 쓴다.
const VERSION = 'kwb-3.7.0';
const CORE = ['./', 'index.html', 'style.css', 'save.js', 'save-worker.js', 'ui.js', 'ota-boot.js', 'ota.js', 'manifest.webmanifest',
  'sim/01-map.js', 'sim/02-world.js', 'sim/03-economy.js', 'sim/04-factions.js', 'sim/05-war.js', 'sim/06-ops.js',
  'sim/07-trade.js', 'sim/08-path.js', 'sim/09-walls.js', 'sim/10-navy.js', 'sim/11-beasts.js', 'sim/12-main.js', 'sim/13-trial.js', 'sim/14-crisis.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const FONT_CACHE = 'kwb-fonts';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== FONT_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 글꼴: 한 번 받으면 기기 사본을 쓴다
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(async c => { const hit = await c.match(req); if (hit) return hit; try { const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; } catch (er) { return hit || Response.error(); } }));
    return;
  }
  if (url.origin !== location.origin) return;
  // 게임 파일: 인터넷 먼저(4초 넘으면 기기 사본), 실패하면 기기 사본
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
    const timeout = new Promise(res => setTimeout(res, 4000));
    try { const r = await Promise.race([net, timeout]); if (r) return r; } catch (er) {}
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('index.html') : null);
    if (hit) return hit;
    return net.catch(() => Response.error());
  })());
});
