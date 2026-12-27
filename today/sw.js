/* 오늘 서비스 워커
   앱 파일은 저장해 둔 버전으로 바로 열고, 새 버전은 뒤에서 통째로 받아 둬요.
   날씨·뉴스 같은 외부 요청은 건드리지 않아요. */
var CACHE = 'today-v234';
var SHELL = ['./', './index.html', './styles.css', './i18n.js', './data.js', './season-info.js', './travel-kw.js', './i18n-data.js', './phrases.js', './app.js', './manifest.webmanifest', './icons/icon-192.png', './icons/source.png', './icons/source-dark.png'];

self.addEventListener('install', function (e) {
  // 새 버전 파일은 HTTP 캐시를 건너뛰고 서버에서 직접 받아 저장해요
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return fetch(new Request(u, { cache: 'reload' })).then(function (r) { if (r.ok) return c.put(u, r); }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// 앱 파일은 저장해 둔 버전으로 바로 열어요(네트워크를 기다리지 않아서 빨라요).
// 새 버전은 sw.js가 바뀌면 위 install에서 통째로 받아 두고, 받아지면 앱이 한 번 새로 고쳐요(app.js).
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (/\/audio\/[^/]+\.mp3$/.test(new URL(req.url).pathname)) return; // 음성 파일은 브라우저가 직접 받게 (부분 요청 때문에)
  var cached = caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) { return hit || (req.mode === 'navigate' ? c.match('./index.html') || c.match('./') : null); });
  });
  e.respondWith(cached.then(function (hit) {
    if (hit) return hit;
    return fetch(req).catch(function () { return Response.error(); });
  }));
});

// 알림 서버에서 온 푸시 → 알림 표시
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: '오늘', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '오늘', {
    body: d.body || '', tag: d.tag || 'today', icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: './' }
  }));
});

// 알림을 누르면 앱을 열어요
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if ('focus' in list[i]) return list[i].focus(); }
    return self.clients.openWindow('./');
  }));
});
