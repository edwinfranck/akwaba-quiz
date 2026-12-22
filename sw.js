/* Généré par tools/build-sw.mjs : ne pas modifier à la main. */
const CACHE = 'akwaba-143d843e45';
const FILES = [
  './',
  'css/style.css',
  'emoji/1f307.json',
  'emoji/1f308.json',
  'emoji/1f30a.json',
  'emoji/1f30d.json',
  'emoji/1f31e.json',
  'emoji/1f31f.json',
  'emoji/1f327.json',
  'emoji/1f332.json',
  'emoji/1f33f.json',
  'emoji/1f357.json',
  'emoji/1f381.json',
  'emoji/1f389.json',
  'emoji/1f393.json',
  'emoji/1f3ac.json',
  'emoji/1f3ad.json',
  'emoji/1f3af.json',
  'emoji/1f3b2.json',
  'emoji/1f3b6.json',
  'emoji/1f3b8.json',
  'emoji/1f3c1.json',
  'emoji/1f3c6.json',
  'emoji/1f40a.json',
  'emoji/1f412.json',
  'emoji/1f41f.json',
  'emoji/1f44b.json',
  'emoji/1f451.json',
  'emoji/1f460.json',
  'emoji/1f483.json',
  'emoji/1f48e.json',
  'emoji/1f4a1.json',
  'emoji/1f4a7.json',
  'emoji/1f4af.json',
  'emoji/1f4b8.json',
  'emoji/1f4c8.json',
  'emoji/1f4da.json',
  'emoji/1f4e6.json',
  'emoji/1f4fa.json',
  'emoji/1f514.json',
  'emoji/1f525.json',
  'emoji/1f5e3.json',
  'emoji/1f60e.json',
  'emoji/1f62c.json',
  'emoji/1f64f.json',
  'emoji/1f68c.json',
  'emoji/1f695.json',
  'emoji/1f697.json',
  'emoji/1f6a9.json',
  'emoji/1f6d2.json',
  'emoji/1f6f6.json',
  'emoji/1f918.json',
  'emoji/1f941.json',
  'emoji/1f947.json',
  'emoji/1f973.json',
  'emoji/1f97a.json',
  'emoji/23f3.json',
  'emoji/26a1.json',
  'emoji/26bd.json',
  'emoji/2728.json',
  'emoji/2744.json',
  'emoji/2b50.json',
  'fonts/LilitaOne.woff2',
  'fonts/Nunito.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'index.html',
  'js/app.js',
  'js/art.js',
  'js/audio.js',
  'js/data.js',
  'js/feedback.js',
  'js/flame.js',
  'js/fx.js',
  'js/news.js',
  'js/vendor/lottie_light.min.js',
  'manifest.webmanifest',
  'snd/bong_001.mp3',
  'snd/confirmation_001.mp3',
  'snd/confirmation_002.mp3',
  'snd/confirmation_003.mp3',
  'snd/confirmation_004.mp3',
  'snd/drop_002.mp3',
  'snd/error_006.mp3',
  'snd/error_008.mp3',
  'snd/glass_001.mp3',
  'snd/glass_002.mp3',
  'snd/glass_005.mp3',
  'snd/k_break.mp3',
  'snd/k_coin.mp3',
  'snd/k_impact.mp3',
  'snd/k_land.mp3',
  'snd/maximize_006.mp3',
  'snd/minimize_006.mp3',
  'snd/open_002.mp3',
  'snd/pluck_001.mp3',
  'snd/pluck_002.mp3',
  'snd/scratch_002.mp3',
  'snd/select_002.mp3',
  'snd/select_005.mp3',
  'snd/switch_002.mp3',
  'snd/tick_001.mp3',
  'snd/tick_002.mp3',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('akwaba-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord : en ligne on a toujours la dernière version (et on met le cache à jour),
// hors ligne on sert la copie en cache.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit ||
      (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
