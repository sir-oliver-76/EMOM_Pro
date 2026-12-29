/**
 * Speech synthesis voice selection and coaching cue output.
 * Supports Web Speech API and Capacitor Speech Synthesis fallback.
 */
import { state } from '../core/state.js';
import { EmomI18n, VOICE_DISABLED } from '../data/defaults.js';
import { isNativePlatform, speakNative, stopSpeechNative } from '../platform/capacitor.js';

export const isDe = (v) =>
  !!v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('de');

export const vid = (v) => v.voiceURI || v.name;

export const allVoices = () => {
  try {
    return Array.from(speechSynthesis.getVoices() || []);
  } catch (_) {
    return [];
  }
};

export function loadVoices(cb) {
  if (VOICE_DISABLED) {
    if (cb) cb();
    return;
  }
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
  const baseList = allVoices().filter(isDe);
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

export function say(text, force) {
  const cfg = state.cfg;
  if (VOICE_DISABLED || (!cfg?.voice && !force)) return;
  if (isNativePlatform()) {
    speakNative({
      text: String(text || ''),
      lang: EmomI18n.getSpeechLocale(),
      rate: cfg?.rate || 1.05,
      volume: cfg?.vol == null ? 1 : cfg.vol
    });
    return;
  }
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const l = vlist();
    const o = l.find((x) => x.k === cfg.voiceName) || l[0];
    u.lang = o && o.v.lang ? o.v.lang : EmomI18n.getSpeechLocale();
    u.rate = cfg.rate || 1.05;
    u.volume = cfg.vol == null ? 1 : cfg.vol;
    if (o) u.voice = o.v;
    u.onend = () => {
      try {
        speechSynthesis.cancel();
      } catch (_) {}
    };
    u.onerror = () => {
      try {
        speechSynthesis.cancel();
      } catch (_) {}
    };
    speechSynthesis.speak(u);
  } catch (_) {}
}

export function cancelSpeech() {
  if (isNativePlatform()) stopSpeechNative();
  try {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  } catch (_) {}
}
