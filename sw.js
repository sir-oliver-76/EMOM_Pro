const CACHE_NAME = 'emom-pro-static-v0.9.5-mod4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './src/styles.css',
  './src/app/main.js',
  './src/app/app.js',
  './src/i18n/index.js',
  './src/i18n/de.json',
  './src/i18n/en.json',
  './assets/bg/gym_carbon_bg.jpeg',
  './assets/ranks/rank_0_einsteiger.webp?v=2',
  './assets/ranks/rank_1_taktgeber.webp',
  './assets/ranks/rank_2_maschine.webp',
  './assets/ranks/rank_3_unaufhaltsam.webp',
  './assets/ranks/rank_4_eisenlunge.webp',
  './assets/ranks/rank_5_emom_legende.webp',
  './assets/badges/erster_start_bronze.webp',
  './assets/badges/im_rhythmus_silber.webp',
  './assets/badges/dauerbrenner_gold.webp',
  './assets/badges/zenturio_platin.webp',
  './assets/badges/dreier_serie_bronze.webp',
  './assets/badges/7_tage_serie_silber.webp',
  './assets/badges/monats_serie_gold.webp',
  './assets/badges/erste_stunde_bronze.webp',
  './assets/badges/ausdauer_motor_silber.webp',
  './assets/badges/volumen_meister_gold.webp',
  './assets/badges/abwechslung_bronze.webp',
  './assets/badges/allrounder_silber.webp',
  './assets/badges/fruehaufsteher_gold.webp',
  './assets/badges/doppelschicht_platin.webp',
  './assets/badges/abbruch_bronze.webp',
  './assets/badges/federgewicht_bronze.webp',
  './assets/badges/schwergewicht_gold.webp',
  './assets/badges/stangendienst_silber.webp',
  './assets/badges/seil_takt_silber.webp',
  './assets/badges/kurzhantel_pendler_silber.webp',
  './assets/badges/gemischte_tuete_bronze.webp',
  './assets/badges/eiserne_serie_gold.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const scopeUrl = new URL(self.registration.scope);
  const scopePath = scopeUrl.pathname.endsWith('/') ? scopeUrl.pathname : scopeUrl.pathname + '/';
  const relPath = url.pathname.startsWith(scopePath) ? url.pathname.slice(scopePath.length) : null;
  if (relPath === null) return;

  // Navigation requests: network-first with offline fallback to cached shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  const isAssetPath = relPath.startsWith('assets/');
  const isSrcModule = relPath.startsWith('src/') && /\.(?:js|css|json)$/i.test(relPath);
  const isStaticListed = STATIC_ASSETS.includes('./' + relPath);

  // /src/* JS/CSS/JSON modules: network-first with offline cache fallback so code updates always take effect immediately
  if (isSrcModule) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Same-origin static assets & /assets/* images: cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((res) => {
        if (res && res.ok) {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          const canCacheImage = isAssetPath && ct.startsWith('image/');
          const canCacheStatic = !isAssetPath && isStaticListed;
          if (canCacheImage || canCacheStatic) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
        }
        return res;
      }).catch(() => cached);
      return cached || netFetch;
    })
  );
});
