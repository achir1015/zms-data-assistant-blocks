/**
 * Service Worker：讓工具可以「建立捷徑」並離線使用
 * 比喻：像便利商店的倉庫，第一次來先把常用的東西搬進倉庫，之後沒網路也拿得到。
 * 策略：網路優先（拿到新版就更新倉庫），沒網路時才用倉庫裡的舊版。
 * 改版時把 CACHE 版本號加 1，舊倉庫會被清掉。
 */
const CACHE = 'dab-v1';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/blockly/blockly_compressed.js', 'vendor/blockly/blocks_compressed.js',
  'vendor/blockly/javascript_compressed.js', 'vendor/blockly/msg/zh-hant.js',
  'vendor/alasql/alasql.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // 只處理自己網站的檔案
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        const copy = resp.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return resp;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
