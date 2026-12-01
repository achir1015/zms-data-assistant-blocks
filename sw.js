/**
 * Service Worker：讓工具可以「建立捷徑」並離線使用（只有線上版用，電腦版不註冊）
 * 比喻：像便利商店的倉庫，第一次來先把常用的東西搬進倉庫，之後沒網路也拿得到。
 * 策略：網路優先（拿到新版就更新倉庫），沒網路時才用倉庫裡的舊版。
 * 改版時把 CACHE 版本號加 1（和 js/version.js 一起改），舊倉庫會被清掉。
 */
const CACHE = 'dab-1.0.0-r3';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'favicon.ico', 'version.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
  'vendor/blockly/blockly_compressed.js', 'vendor/blockly/blocks_compressed.js',
  'vendor/blockly/javascript_compressed.js', 'vendor/blockly/python_compressed.js', 'vendor/blockly/msg/zh-hant.js',
  'vendor/blockly-plugins/field-multilineinput.js', 'vendor/alasql/alasql.min.js',
  'js/version.js', 'js/ui/ui.js', 'js/domain/DataTable.js', 'js/domain/Invoice.js', 'js/domain/Stage.js', 'js/domain/Chart.js', 'js/domain/Quadruped.js', 'js/domain/Biped.js',
  'js/adapters/Platform.js', 'js/adapters/DatabaseGateway.js', 'js/adapters/SerialDevice.js', 'js/adapters/GazeTracker.js', 'js/adapters/Oled.js', 'js/adapters/PiDevice.js',
  'js/runtime/Runtime.js', 'js/blocks/BlockKit.js', 'js/blocks/coreBlocks.js', 'js/blocks/tableBlocks.js',
  'js/blocks/chartBlocks.js', 'js/blocks/databaseBlocks.js', 'js/blocks/invoiceBlocks.js', 'js/blocks/stageBlocks.js',
  'js/blocks/esp32Blocks.js', 'js/blocks/stageExtraBlocks.js', 'js/blocks/piBlocks.js', 'js/blocks/robotBlocks.js', 'js/blocks/micropython.js',
  'js/ui/preview.js', 'js/ui/device.js', 'js/ui/examples.js', 'js/ui/esp32Templates.js', 'js/ui/lessons.js', 'js/ui/guide.js', 'js/ui/desktop.js', 'js/ui/app.js',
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
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // 只處理自己網站的檔案
  if (url.pathname.endsWith('version.json')) return;                          // 檢查更新一定要問網路
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp.ok) { const copy = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return resp;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
