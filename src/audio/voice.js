/**
 * Voice assistant: pre-recorded German studio clips with random non-repeating
 * selection, sequential composite announcements, Web Audio ducking, and
 * automatic device TTS fallback (English, rounds > 10, exercise names, errors).
 */
import { state } from '../core/state.js';
import { EmomI18n, VOICE_DISABLED, t } from '../data/defaults.js';
import { isNativePlatform, speakNative, stopSpeechNative } from '../platform/capacitor.js';
import {
  getAudioContext,
  unlockAudio,
  getVoiceOutput,
  setVoiceDucking
} from './audio-manager.js';

const VOICE_MANIFEST_URL = './assets/voice/manifest.json';

let manifestCache = null;
let manifestPromise = null;
const bufferCache = new Map();
const bufferInFlight = new Map();
const lastClipByKey = new Map();

let speechGen = 0;
let activeStepCleanup = null;
let activeUtterance = null;

export const isLocaleVoice = (v, locale = EmomI18n.getLocale()) => {
  const lang = String((v && v.lang) || '').toLowerCase().replace('_', '-');
  const target = String(locale || 'de').toLowerCase().split(/[-_]/)[0];
  return Boolean(lang && (lang === target || lang.startsWith(target + '-')));
};

export const isDe = (v) => isLocaleVoice(v, 'de');

export const vid = (v) => v.voiceURI || v.name;

export const allVoices = () => {
  try {
    return Array.from(speechSynthesis.getVoices() || []);
  } catch (_) {
    return [];
  }
};

export const normalizeVoiceGender = (g) => (g === 'm' ? 'm' : 'w');

export function buildVoiceClipUrl(gender, filename) {
  return `./assets/voice/${normalizeVoiceGender(gender)}/${filename}`;
}

export function pickClipFilename(manifest, key, gender) {
  if (!manifest || !key) return null;
  const list = manifest[key];
  if (!Array.isArray(list) || !list.length) return null;
  const g = normalizeVoiceGender(gender);
  const memKey = `${g}:${key}`;
  if (list.length === 1) {
    lastClipByKey.set(memKey, list[0]);
    return list[0];
  }
  const prev = lastClipByKey.get(memKey);
  const candidates = prev ? list.filter((f) => f !== prev) : list;
  const pool = candidates.length ? candidates : list;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  lastClipByKey.set(memKey, picked);
  return picked;
}

export async function ensureVoiceManifest() {
  if (manifestCache) return manifestCache;
  if (manifestPromise) return manifestPromise;
  if (typeof fetch !== 'function') return null;
  manifestPromise = fetch(VOICE_MANIFEST_URL)
    .then((res) => {
      if (!res.ok) throw new Error('Manifest HTTP ' + res.status);
      return res.json();
    })
    .then((data) => {
      if (data && typeof data === 'object') {
        manifestCache = data;
        return manifestCache;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      manifestPromise = null;
    });
  return manifestPromise;
}

export function loadVoices(cb) {
  if (VOICE_DISABLED) {
    if (cb) cb();
    return;
  }
  ensureVoiceManifest();
  if (allVoices().length) {
    if (cb) cb();
    return;
  }
  let n = 0;
  const timer = setInterval(() => {
    n++;
    if (allVoices().length || n > 24) {
      clearInterval(timer);
      if (cb) cb();
    }
  }, 250);
}

export function vlist() {
  const rank = (name) =>
    /\(Premium\)|Premium|Natural|Neural/i.test(name)
      ? 2
      : /\(Enhanced\)|Enhanced|Erweitert/i.test(name)
      ? 1
      : 0;
  const clean = (name) =>
    name.replace(/\s*\((Enhanced|Premium|Compact|Erweitert)\)\s*/gi, '').trim();
  const locale = EmomI18n.getLocale();
  const baseList = allVoices().filter((v) => isLocaleVoice(v, locale));
  const byBase = {};
  const out = baseList.map((v) => {
    const o = { k: vid(v), v, base: clean(v.name), q: rank(v.name), dup: false };
    (byBase[o.base] = byBase[o.base] || []).push(o);
    return o;
  });
  Object.values(byBase).forEach((a) => {
    if (a.length > 1) {
      a.forEach((o) => {
        o.dup = true;
      });
      if (a.every((o) => o.q === 0)) {
        a[a.length - 1].q = 2;
        if (a.length > 2) a[1].q = 1;
      }
    }
  });
  return out.sort((a, b) => b.q - a.q || a.base.localeCompare(b.base));
}

function getBaseVolume() {
  const raw = Number(state.cfg?.vol);
  if (state.cfg?.vol == null || state.cfg?.vol === '' || !Number.isFinite(raw)) return 1;
  return Math.max(0, Math.min(1, raw));
}

async function fetchAndDecodeBuffer(url, ac) {
  const hit = bufferCache.get(url);
  if (hit) return hit;
  if (typeof fetch !== 'function' || !ac || typeof ac.decodeAudioData !== 'function') return null;

  let pending = bufferInFlight.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('Audio HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then((arrBuf) => ac.decodeAudioData(arrBuf))
      .then((decoded) => {
        if (decoded) bufferCache.set(url, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        bufferInFlight.delete(url);
      });
    bufferInFlight.set(url, pending);
  }
  return pending;
}

async function playAudioElementFallback(url, gen) {
  if (typeof Audio === 'undefined' || gen !== speechGen) return 'failed';
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const el = new Audio(url);
    el.preload = 'auto';
    el.volume = getBaseVolume();

    const finish = (status) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      el.onended = null;
      el.onerror = null;
      if (activeStepCleanup === stopCurrent) activeStepCleanup = null;
      resolve(status);
    };

    const stopCurrent = () => {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch (_) {}
      finish('cancelled');
    };

    activeStepCleanup = stopCurrent;
    el.onended = () => finish('played');
    el.onerror = () => finish('failed');
    timer = setTimeout(() => finish('played'), 12000);

    try {
      setVoiceDucking(true);
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.catch(() => finish('failed'));
      }
    } catch (_) {
      finish('failed');
    }
  });
}

async function playClipUrl(url, gen) {
  if (!url || gen !== speechGen) return gen !== speechGen ? 'cancelled' : 'failed';

  let ac = getAudioContext();
  if (!ac || ac.state !== 'running') {
    await unlockAudio();
    if (gen !== speechGen) return 'cancelled';
    ac = getAudioContext();
  }

  if (ac && ac.state === 'running') {
    let buf = await fetchAndDecodeBuffer(url, ac);
    if (gen !== speechGen) return 'cancelled';

    if (buf) {
      const voiceGain = getVoiceOutput();
      if (voiceGain && ac.state === 'running') {
        const res = await new Promise((resolve) => {
          let settled = false;
          let timer = null;
          let src = null;

          const finish = (status) => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            if (src) {
              src.onended = null;
              try { src.disconnect(); } catch (_) {}
            }
            if (activeStepCleanup === stopCurrent) activeStepCleanup = null;
            resolve(status);
          };

          const stopCurrent = () => {
            if (src) {
              try { src.stop(0); } catch (_) {}
            }
            finish('cancelled');
          };

          try {
            src = ac.createBufferSource();
            src.buffer = buf;
            src.connect(voiceGain);
            activeStepCleanup = stopCurrent;
            src.onended = () => finish('played');
            const safetyMs = Math.max(800, Math.ceil((buf.duration || 3) * 1000) + 450);
            timer = setTimeout(() => finish('played'), safetyMs);
            setVoiceDucking(true);
            src.start(0);
          } catch (_) {
            bufferCache.delete(url);
            finish('failed');
          }
        });
        if (res === 'played' || res === 'cancelled') return res;
      }
    }
  }

  if (gen !== speechGen) return 'cancelled';
  return playAudioElementFallback(url, gen);
}

async function playDeviceSpeech(text, gen) {
  const cleanText = String(text || '').trim();
  if (!cleanText || gen !== speechGen) return gen !== speechGen ? 'cancelled' : 'played';

  const cfg = state.cfg;
  const vol = getBaseVolume();

  if (isNativePlatform()) {
    let cancelled = false;
    const stopNative = () => {
      cancelled = true;
      stopSpeechNative();
    };
    activeStepCleanup = stopNative;
    setVoiceDucking(true);
    try {
      await speakNative({
        text: cleanText,
        lang: EmomI18n.getSpeechLocale(),
        rate: cfg?.rate || 1.05,
        volume: vol
      });
    } catch (_) {}
    if (activeStepCleanup === stopNative) activeStepCleanup = null;
    return cancelled || gen !== speechGen ? 'cancelled' : 'played';
  }

  if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
    return 'played';
  }

  return new Promise((resolve) => {
    let settled = false;
    let timer = null;

    const finish = (status) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (activeUtterance) {
        activeUtterance.onend = null;
        activeUtterance.onerror = null;
        activeUtterance = null;
      }
      if (activeStepCleanup === stopSynth) activeStepCleanup = null;
      resolve(status);
    };

    const stopSynth = () => {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
      finish('cancelled');
    };

    try {
      const u = new SpeechSynthesisUtterance(cleanText);
      const l = vlist();
      const o = l.find((x) => x.k === cfg?.voiceName) || l[0];
      u.lang = o && o.v?.lang ? o.v.lang : EmomI18n.getSpeechLocale();
      u.rate = cfg?.rate || 1.05;
      u.volume = vol;
      if (o) u.voice = o.v;

      activeUtterance = u;
      activeStepCleanup = stopSynth;
      setVoiceDucking(true);

      u.onend = () => finish('played');
      u.onerror = () => finish('played');

      const safetyMs = Math.max(2400, cleanText.length * 160 + 1000);
      timer = setTimeout(() => finish('played'), safetyMs);

      window.speechSynthesis.speak(u);
    } catch (_) {
      finish('played');
    }
  });
}

async function runCueQueue(segments, fallbackFull, gen) {
  try {
    const isGerman = EmomI18n.getLocale() === 'de';
    if (!isGerman) {
      await playDeviceSpeech(fallbackFull, gen);
      return;
    }

    const gender = normalizeVoiceGender(state.cfg?.voiceGender);
    const manifest = await ensureVoiceManifest();
    if (gen !== speechGen) return;

    for (const seg of segments) {
      if (gen !== speechGen) return;
      if (!seg) continue;

      if (seg.key) {
        const filename = pickClipFilename(manifest, seg.key, gender);
        if (filename) {
          const url = buildVoiceClipUrl(gender, filename);
          const status = await playClipUrl(url, gen);
          if (status === 'cancelled' || gen !== speechGen) return;
          if (status === 'played') {
            if (seg.exText) {
              const exRes = await playDeviceSpeech(seg.exText, gen);
              if (exRes === 'cancelled' || gen !== speechGen) return;
            }
            continue;
          }
        }
        // Missing manifest entry or missing/unloadable file -> fallback to device voice
        const fbText = seg.fallbackFull || seg.fallback || seg.exText || '';
        const fbRes = await playDeviceSpeech(fbText, gen);
        if (fbRes === 'cancelled' || gen !== speechGen) return;
      } else if (seg.text) {
        const txtRes = await playDeviceSpeech(seg.text, gen);
        if (txtRes === 'cancelled' || gen !== speechGen) return;
      }
    }
  } finally {
    if (gen === speechGen) {
      setVoiceDucking(false);
    }
  }
}

export function cancelSpeech() {
  speechGen += 1;
  if (typeof activeStepCleanup === 'function') {
    const stopFn = activeStepCleanup;
    activeStepCleanup = null;
    try { stopFn(); } catch (_) {}
  }
  activeUtterance = null;
  if (isNativePlatform()) stopSpeechNative();
  try {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  } catch (_) {}
  setVoiceDucking(false);
}

export function speakCue(segments, fallbackFull, force = false) {
  const cfg = state.cfg;
  if (VOICE_DISABLED || (!cfg?.voice && !force)) return Promise.resolve();
  cancelSpeech();
  const gen = speechGen;
  const list = Array.isArray(segments) ? segments : [];
  return runCueQueue(list, fallbackFull || '', gen);
}

export function say(text, force = false) {
  const cfg = state.cfg;
  if (VOICE_DISABLED || (!cfg?.voice && !force)) return Promise.resolve();
  const str = String(text || '').trim();
  if (!str) return Promise.resolve();
  cancelSpeech();
  const gen = speechGen;
  return (async () => {
    try {
      await playDeviceSpeech(str, gen);
    } finally {
      if (gen === speechGen) setVoiceDucking(false);
    }
  })();
}

export function previewVoiceClip(gender) {
  if (VOICE_DISABLED) return Promise.resolve();
  const g = normalizeVoiceGender(gender || state.cfg?.voiceGender);
  cancelSpeech();
  const gen = speechGen;
  const url = buildVoiceClipUrl(g, 'go_1.mp3');
  return (async () => {
    try {
      const status = await playClipUrl(url, gen);
      if (status === 'failed' && gen === speechGen) {
        await playDeviceSpeech(t('voice.go'), gen);
      }
    } finally {
      if (gen === speechGen) setVoiceDucking(false);
    }
  })();
}

export function warmVoiceClips(gender) {
  if (VOICE_DISABLED) return;
  ensureVoiceManifest().then((m) => {
    if (!m || EmomI18n.getLocale() !== 'de') return;
    const ac = getAudioContext();
    if (!ac || ac.state !== 'running') return;
    const g = normalizeVoiceGender(gender || state.cfg?.voiceGender);
    ['go_1.mp3', 'prep_1.mp3'].forEach((file) => {
      fetchAndDecodeBuffer(buildVoiceClipUrl(g, file), ac).catch(() => {});
    });
  }).catch(() => {});
}
