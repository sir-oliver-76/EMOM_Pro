/**
 * Pure DOM, formatting, date, color, and math utility helpers.
 */

export const $ = (s) => document.querySelector(s);

export const $$ = (s) => Array.from(document.querySelectorAll(s));

export const pad = (n) => String(n).padStart(2, '0');

export const fmt = (s) => Math.floor(s / 60) + ':' + pad(s % 60);

export const fmtPad = (s) => {
  const v = Math.max(0, Math.floor(Number(s) || 0));
  return pad(Math.floor(v / 60)) + ':' + pad(v % 60);
};

export const fmtRunTot = (s) => {
  const v = Math.max(0, Math.round(Number(s) || 0));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const sec = v % 60;
  return h > 0 ? h + ':' + pad(m) + ':' + pad(sec) : m + ':' + pad(sec);
};

export const esc = (s) =>
  String(s).replace(/[&"<]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;' }[c]));

export const toLocalDayKey = (v = Date.now()) => {
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};

export const diffLocalDays = (dayA, dayB) => {
  const p = (k) => {
    const m = String(k || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  };
  const a = p(dayA);
  const b = p(dayB);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  return Math.round((a - b) / 86400000);
};

export const dayKey = (d = new Date()) => toLocalDayKey(d);

export const normHex6 = (h) => {
  if (typeof h !== 'string') return '';
  const m = h.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return '';
  const x = m[1];
  return (
    '#' +
    (x.length === 3
      ? x[0] + x[0] + x[1] + x[1] + x[2] + x[2]
      : x
    ).toUpperCase()
  );
};

export const cleanHexColor = (v, fb) => {
  if (typeof v !== 'string') return fb;
  const s = v.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return (
      '#' +
      s[1] + s[1] +
      s[2] + s[2] +
      s[3] + s[3]
    ).toUpperCase();
  }
  return fb;
};

export const lum = (h) => {
  const c6 = normHex6(h) || '#9B7BFF';
  const n = parseInt(c6.slice(1), 16);
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * f((n >> 16) & 255) +
    0.7152 * f((n >> 8) & 255) +
    0.0722 * f(n & 255)
  );
};

export const onc = (h) => (lum(h) > 0.25 ? '#111' : '#fff');

export function fisherYatesShuffle(arr) {
  const a = Array.isArray(arr) ? arr.slice() : [];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

export function fitSingleLine(el) {
  if (!el) return;
  el.style.fontSize = '';
  const maxW = el.clientWidth;
  if (!maxW) return;
  let fs = parseFloat(getComputedStyle(el).fontSize);
  const minFs = Math.max(12, Math.floor(fs * 0.45));
  let guard = 0;
  while (el.scrollWidth > maxW + 1 && fs > minFs && guard < 24) {
    const ratio = maxW / el.scrollWidth;
    const next = Math.max(minFs, Math.floor(fs * Math.min(0.92, ratio * 0.98) * 10) / 10);
    if (next >= fs) break;
    fs = next;
    el.style.fontSize = fs + 'px';
    guard++;
  }
}

export function localWeekStartKey(now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toLocalDayKey(d);
}

export const isAppStorageKey = (k) =>
  typeof k === 'string' &&
  k !== '__proto__' &&
  k !== 'constructor' &&
  k !== 'prototype' &&
  (k.startsWith('emom') || k.startsWith('cal-'));
