const CACHE_NAME = 'emom-pro-static-v0.9.6-mod19';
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
  './assets/badges/eiserne_serie_gold.webp',
  './assets/fonts/space-grotesk-300.woff2',
  './assets/fonts/space-grotesk-400.woff2',
  './assets/fonts/space-grotesk-500.woff2',
  './assets/fonts/space-grotesk-600.woff2',
  './assets/fonts/space-grotesk-700.woff2',
  './assets/fonts/chakra-petch-300.woff2',
  './assets/fonts/chakra-petch-400.woff2',
  './assets/fonts/chakra-petch-600.woff2',
  './assets/fonts/chakra-petch-700.woff2',
  './assets/fonts/orbitron-400.woff2',
  './assets/fonts/orbitron-500.woff2',
  './assets/fonts/orbitron-700.woff2',
  './assets/fonts/orbitron-900.woff2',
  './assets/fonts/oxanium-400.woff2',
  './assets/fonts/oxanium-500.woff2',
  './assets/fonts/oxanium-600.woff2',
  './assets/fonts/oxanium-700.woff2',
  './assets/fonts/sora-300.woff2',
  './assets/fonts/sora-400.woff2',
  './assets/fonts/sora-500.woff2',
  './assets/fonts/sora-600.woff2',
  './assets/fonts/sora-700.woff2',
  './assets/fonts/sora-800.woff2',
  './assets/fonts/exo-2-300.woff2',
  './assets/fonts/exo-2-400.woff2',
  './assets/fonts/exo-2-500.woff2',
  './assets/fonts/exo-2-600.woff2',
  './assets/fonts/exo-2-700.woff2',
  './assets/fonts/exo-2-800.woff2',
  './assets/fonts/audiowide-400.woff2',
  './assets/fonts/oswald-300.woff2',
  './assets/fonts/oswald-400.woff2',
  './assets/fonts/oswald-500.woff2',
  './assets/fonts/oswald-700.woff2',
  './assets/voice/manifest.json',
  './assets/voice/w/almostNext_1.mp3',
  './assets/voice/w/almostNext_2.mp3',
  './assets/voice/w/doneShort_1.mp3',
  './assets/voice/w/done_1.mp3',
  './assets/voice/w/done_2.mp3',
  './assets/voice/w/done_3.mp3',
  './assets/voice/w/firstEx_1.mp3',
  './assets/voice/w/firstEx_2.mp3',
  './assets/voice/w/go_1.mp3',
  './assets/voice/w/go_2.mp3',
  './assets/voice/w/go_3.mp3',
  './assets/voice/w/halfway_1.mp3',
  './assets/voice/w/halfway_2.mp3',
  './assets/voice/w/last10_1.mp3',
  './assets/voice/w/last10_2.mp3',
  './assets/voice/w/last30_1.mp3',
  './assets/voice/w/last30_2.mp3',
  './assets/voice/w/last60_1.mp3',
  './assets/voice/w/last60_2.mp3',
  './assets/voice/w/lastEx_1.mp3',
  './assets/voice/w/lastEx_2.mp3',
  './assets/voice/w/lastEx_3.mp3',
  './assets/voice/w/next_1.mp3',
  './assets/voice/w/next_2.mp3',
  './assets/voice/w/prep_1.mp3',
  './assets/voice/w/prep_2.mp3',
  './assets/voice/w/prep_3.mp3',
  './assets/voice/w/r10_1.mp3',
  './assets/voice/w/r1_1.mp3',
  './assets/voice/w/r2_1.mp3',
  './assets/voice/w/r3_1.mp3',
  './assets/voice/w/r4_1.mp3',
  './assets/voice/w/r5_1.mp3',
  './assets/voice/w/r6_1.mp3',
  './assets/voice/w/r7_1.mp3',
  './assets/voice/w/r8_1.mp3',
  './assets/voice/w/r9_1.mp3',
  './assets/voice/w/rest_1.mp3',
  './assets/voice/w/rest_2.mp3',
  './assets/voice/w/rest_3.mp3',
  './assets/voice/w/setRest_1.mp3',
  './assets/voice/w/setRest_2.mp3',
  './assets/voice/m/almostNext_1.mp3',
  './assets/voice/m/almostNext_2.mp3',
  './assets/voice/m/doneShort_1.mp3',
  './assets/voice/m/done_1.mp3',
  './assets/voice/m/done_2.mp3',
  './assets/voice/m/done_3.mp3',
  './assets/voice/m/firstEx_1.mp3',
  './assets/voice/m/firstEx_2.mp3',
  './assets/voice/m/go_1.mp3',
  './assets/voice/m/go_2.mp3',
  './assets/voice/m/go_3.mp3',
  './assets/voice/m/halfway_1.mp3',
  './assets/voice/m/halfway_2.mp3',
  './assets/voice/m/last10_1.mp3',
  './assets/voice/m/last10_2.mp3',
  './assets/voice/m/last30_1.mp3',
  './assets/voice/m/last30_2.mp3',
  './assets/voice/m/last60_1.mp3',
  './assets/voice/m/last60_2.mp3',
  './assets/voice/m/lastEx_1.mp3',
  './assets/voice/m/lastEx_2.mp3',
  './assets/voice/m/lastEx_3.mp3',
  './assets/voice/m/next_1.mp3',
  './assets/voice/m/next_2.mp3',
  './assets/voice/m/prep_1.mp3',
  './assets/voice/m/prep_2.mp3',
  './assets/voice/m/prep_3.mp3',
  './assets/voice/m/r10_1.mp3',
  './assets/voice/m/r1_1.mp3',
  './assets/voice/m/r2_1.mp3',
  './assets/voice/m/r3_1.mp3',
  './assets/voice/m/r4_1.mp3',
  './assets/voice/m/r5_1.mp3',
  './assets/voice/m/r6_1.mp3',
  './assets/voice/m/r7_1.mp3',
  './assets/voice/m/r8_1.mp3',
  './assets/voice/m/r9_1.mp3',
  './assets/voice/m/rest_1.mp3',
  './assets/voice/m/rest_2.mp3',
  './assets/voice/m/rest_3.mp3',
  './assets/voice/m/setRest_1.mp3',
  './assets/voice/m/setRest_2.mp3'
];

const EXERCISE_VOICE_CLIPS = [
  'ex_active_hang.mp3',
  'ex_archer_pullups.mp3',
  'ex_archer_pushups.mp3',
  'ex_australian_pullups.mp3',
  'ex_back_extensions.mp3',
  'ex_bar_knee_tucks.mp3',
  'ex_bench_dips.mp3',
  'ex_bicycle_crunches.mp3',
  'ex_bird_dog.mp3',
  'ex_box_jumps.mp3',
  'ex_bulgarian_split_squats.mp3',
  'ex_burpees.mp3',
  'ex_butt_kicks.mp3',
  'ex_calf_raises.mp3',
  'ex_chinups.mp3',
  'ex_db_curls.mp3',
  'ex_db_deadlift.mp3',
  'ex_db_lateral_raise.mp3',
  'ex_db_lunges.mp3',
  'ex_db_rows.mp3',
  'ex_db_russian_twist.mp3',
  'ex_db_shoulder_press.mp3',
  'ex_db_thrusters.mp3',
  'ex_dead_bug.mp3',
  'ex_dead_hang.mp3',
  'ex_decline_pushups.mp3',
  'ex_diamond_pushups.mp3',
  'ex_dips.mp3',
  'ex_double_unders.mp3',
  'ex_fast_feet.mp3',
  'ex_flutter_kicks.mp3',
  'ex_glute_bridge.mp3',
  'ex_goblet_squats.mp3',
  'ex_hand_release_pushups.mp3',
  'ex_handstand_pushups.mp3',
  'ex_hanging_leg_raises.mp3',
  'ex_high_knees.mp3',
  'ex_hollow_hold.mp3',
  'ex_incline_bar_pushups.mp3',
  'ex_incline_pushups.mp3',
  'ex_jumping_jacks.mp3',
  'ex_jump_rope.mp3',
  'ex_jump_squats.mp3',
  'ex_kb_clean_press.mp3',
  'ex_kb_deadlift.mp3',
  'ex_kb_floor_press.mp3',
  'ex_kb_halo.mp3',
  'ex_kb_rows.mp3',
  'ex_kb_swings.mp3',
  'ex_kb_thrusters.mp3',
  'ex_knee_pushups.mp3',
  'ex_knee_raises.mp3',
  'ex_leg_raises.mp3',
  'ex_lsit.mp3',
  'ex_lunges.mp3',
  'ex_mountain_climbers.mp3',
  'ex_muscle_ups.mp3',
  'ex_negative_pullups.mp3',
  'ex_pike_pushups.mp3',
  'ex_pistol_squats.mp3',
  'ex_plank.mp3',
  'ex_prone_swimmers.mp3',
  'ex_prone_ytw.mp3',
  'ex_pullups.mp3',
  'ex_pushups.mp3',
  'ex_reverse_lunges.mp3',
  'ex_reverse_plank.mp3',
  'ex_reverse_snow_angels.mp3',
  'ex_russian_twists.mp3',
  'ex_scapula_pulls.mp3',
  'ex_seal_jacks.mp3',
  'ex_shadow_boxing.mp3',
  'ex_side_plank.mp3',
  'ex_single_leg_glute_bridge.mp3',
  'ex_skater_jumps.mp3',
  'ex_squats.mp3',
  'ex_sumo_squats.mp3',
  'ex_superman_hold.mp3',
  'ex_superman_pulls.mp3',
  'ex_tucked_front_lever.mp3',
  'ex_wall_handstand_hold.mp3',
  'ex_wall_pushups.mp3',
  'ex_wall_sit.mp3',
  'ex_wide_pushups.mp3'
];

const OPTIONAL_VOICE_ASSETS = [
  ...EXERCISE_VOICE_CLIPS.map((file) => './assets/voice/m/' + file),
  ...EXERCISE_VOICE_CLIPS.map((file) => './assets/voice/w/' + file)
];

const cacheOptionalAsset = (cache, url) =>
  fetch(new Request(url, { cache: 'reload' }))
    .then((res) => {
      if (!res || !res.ok || res.status === 206) return;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.startsWith('text/html')) return;
      return cache.put(url, res);
    })
    .catch(() => {});

const cacheOptionalAssetsChunked = async (cache, urls, chunkSize = 16) => {
  for (let i = 0; i < urls.length; i += chunkSize) {
    await Promise.allSettled(urls.slice(i, i + chunkSize).map((url) => cacheOptionalAsset(cache, url)));
  }
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(
          STATIC_ASSETS.map((url) =>
            fetch(new Request(url, { cache: 'reload' })).then((res) => {
              if (!res.ok) throw new Error('SW precache failed: ' + url + ' (' + res.status + ')');
              return cache.put(url, res);
            })
          )
        );
        await cacheOptionalAssetsChunked(cache, OPTIONAL_VOICE_ASSETS);
      })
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

  // Navigation requests: network-first (revalidating HTTP cache) with offline fallback to cached shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache' })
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
  const isStaticListed = STATIC_ASSETS.includes('./' + relPath) || OPTIONAL_VOICE_ASSETS.includes('./' + relPath);

  // /src/* JS/CSS/JSON modules: network-first (revalidating HTTP cache) with offline fallback so code updates take effect immediately
  if (isSrcModule) {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache' })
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

  // Same-origin static assets & /assets/* images/fonts: cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((res) => {
        if (res && res.ok && res.status !== 206) {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          const canCacheAsset = isAssetPath && (
            ct.startsWith('image/') ||
            ct.startsWith('font/') ||
            ct.startsWith('audio/') ||
            ct.startsWith('application/json') ||
            ct === 'application/font-woff2' ||
            (isStaticListed && !ct.startsWith('text/html'))
          );
          const canCacheStatic = !isAssetPath && isStaticListed;
          if (canCacheAsset || canCacheStatic) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
        }
        return res;
      }).catch(() => cached || (relPath.startsWith('assets/voice/') ? new Response('', { status: 404, statusText: 'Not Found' }) : cached));
      return cached || netFetch;
    })
  );
});
