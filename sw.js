// 반올림! 서비스 워커 — 앱 화면 파일만 담아 두고, 기록은 늘 서버에서 받아요.
const CACHE = 'besharp-0.5.0';
const SHELL = ['./', 'index.html', 'config.js', 'css/style.css', 'js/app.js', 'js/util.js', 'js/teacher.js', 'js/student.js', 'js/econ.js', 'js/bank.js', 'js/record.js', 'js/store-firebase.js', 'vendor/qrcode.js', 'vendor/jsQR.js', 'img/logo.svg', 'img/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('besharp-') && k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
