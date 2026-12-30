/**
 * Lightweight, zero-dependency i18n helper for EMOM Pro.
 * Supports: 'system' (default), 'de', 'en'.
 * Extendable with 'es', 'pt', 'fr' by adding `/src/i18n/<code>.json`
 * and registering the code in AVAILABLE_LOCALES.
 *
 * @typedef {'system'|'de'|'en'|'es'|'pt'|'fr'} LangPref
 * @typedef {'de'|'en'|'es'|'pt'|'fr'} LocaleCode
 */
(function (root) {
  'use strict';

  /** @type {readonly LocaleCode[]} */
  const AVAILABLE_LOCALES = Object.freeze(['de', 'en']);
  /** @type {readonly LangPref[]} */
  const SUPPORTED_PREFS = Object.freeze(['system', 'de', 'en']);
  /** @type {Record<string, Record<string, any>>} */
  const DICTS = Object.create(null);

  let currentPref = 'system';
  let currentLocale = 'en';

  /** @param {unknown} code @returns {LocaleCode|null} */
  function normalizeLocale(code) {
    if (typeof code !== 'string') return null;
    const base = code.trim().toLowerCase().split(/[-_]/)[0];
    return AVAILABLE_LOCALES.includes(/** @type {LocaleCode} */ (base))
      ? /** @type {LocaleCode} */ (base)
      : null;
  }

  /** @param {unknown} pref @returns {LangPref} */
  function normalizePref(pref) {
    if (typeof pref !== 'string') return 'system';
    const raw = pref.trim().toLowerCase();
    return SUPPORTED_PREFS.includes(/** @type {LangPref} */ (raw))
      ? /** @type {LangPref} */ (raw)
      : 'system';
  }

  /** @returns {LocaleCode} */
  function detectSystemLocale() {
    try {
      const list = (typeof navigator !== 'undefined' && Array.isArray(navigator.languages) && navigator.languages.length)
        ? navigator.languages
        : [typeof navigator !== 'undefined' ? navigator.language : 'en'];
      for (const item of list) {
        const match = normalizeLocale(item);
        if (match) return match;
      }
    } catch (_) {}
    return 'en';
  }

  /** @param {unknown} pref @returns {LocaleCode} */
  function resolveLocale(pref) {
    const clean = normalizePref(pref);
    if (clean === 'system') return detectSystemLocale();
    return normalizeLocale(clean) || 'en';
  }

  /** @param {Record<string, any>} dict @param {string} key @returns {any} */
  function lookupRaw(dict, key) {
    if (!dict || typeof dict !== 'object' || typeof key !== 'string' || !key) return undefined;
    const parts = key.split('.');
    let cur = dict;
    for (const p of parts) {
      if (!cur || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, p)) return undefined;
      cur = cur[p];
    }
    return cur;
  }

  /** @param {Record<string, any>} dict @param {string} key @returns {string|undefined} */
  function lookup(dict, key) {
    const cur = lookupRaw(dict, key);
    return typeof cur === 'string' ? cur : undefined;
  }

  /**
   * Look up a raw dictionary value (string, array, or object) with fallback chain: active locale -> 'en' -> 'de'.
   * @param {string} key
   * @returns {any}
   */
  function getRaw(key) {
    const safeKey = typeof key === 'string' ? key : '';
    if (!safeKey) return undefined;
    try {
      const active = lookupRaw(DICTS[currentLocale], safeKey);
      if (active !== undefined) return active;
      const enVal = lookupRaw(DICTS.en, safeKey);
      if (enVal !== undefined) return enVal;
      return lookupRaw(DICTS.de, safeKey);
    } catch (_) {}
    return undefined;
  }

  /** @param {string} tpl @param {Record<string, string|number>=} params */
  function format(tpl, params) {
    if (typeof tpl !== 'string') return '';
    if (!params || typeof params !== 'object') return tpl;
    return tpl.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
      Object.prototype.hasOwnProperty.call(params, k) && params[k] !== undefined && params[k] !== null
        ? String(params[k])
        : `{${k}}`
    );
  }

  /**
   * Translate a dot-path key with fallback chain: active locale -> 'en' -> 'de' -> fallback -> key.
   * Never throws or returns undefined.
   * @param {string} key
   * @param {Record<string, string|number>=} params
   * @param {string=} fallback
   * @returns {string}
   */
  function t(key, params, fallback) {
    const safeKey = typeof key === 'string' ? key : '';
    const safeFb = typeof fallback === 'string' ? fallback : safeKey;
    if (!safeKey) return safeFb;
    try {
      const val = lookup(DICTS[currentLocale], safeKey)
        ?? lookup(DICTS.en, safeKey)
        ?? lookup(DICTS.de, safeKey);
      if (typeof val === 'string') return format(val, params);
    } catch (_) {}
    return safeFb;
  }

  /**
   * Simple singular/plural helper using `{key}_one` and `{key}_other`.
   * Falls back to `{key}` or `fallback` if plural keys are missing.
   * @param {string} baseKey
   * @param {number} count
   * @param {Record<string, string|number>=} params
   * @param {string=} fallback
   * @returns {string}
   */
  function tp(baseKey, count, params, fallback) {
    if (typeof baseKey !== 'string' || !baseKey) return typeof fallback === 'string' ? fallback : '';
    const nNum = Number(count);
    const safeCount = Number.isFinite(nNum) ? nNum : 0;
    const suffix = Math.abs(safeCount) === 1 ? '_one' : '_other';
    const merged = Object.assign({ n: safeCount }, params && typeof params === 'object' ? params : undefined);
    const candidateKey = baseKey + suffix;
    const raw = lookup(DICTS[currentLocale], candidateKey)
      ?? lookup(DICTS.en, candidateKey)
      ?? lookup(DICTS.de, candidateKey)
      ?? lookup(DICTS[currentLocale], baseKey)
      ?? lookup(DICTS.en, baseKey)
      ?? lookup(DICTS.de, baseKey);
    if (typeof raw === 'string') return format(raw, merged);
    return typeof fallback === 'string' ? fallback : candidateKey;
  }

  /** @param {LocaleCode} code @param {Record<string, any>} dict */
  function register(code, dict) {
    if (typeof code === 'string' && dict && typeof dict === 'object') {
      DICTS[code.trim().toLowerCase()] = dict;
    }
  }

  /**
   * Dynamically load an additional locale JSON file (e.g. 'es', 'pt', 'fr').
   * @param {LocaleCode} code
   * @returns {Promise<Record<string, any>|null>}
   */
  async function load(code) {
    const key = String(code || '').trim().toLowerCase();
    if (DICTS[key]) return DICTS[key];
    try {
      const res = await fetch(`./src/i18n/${key}.json`);
      if (!res.ok) return null;
      const json = await res.json();
      register(key, json);
      return json;
    } catch (_) {
      return null;
    }
  }

  /** @param {unknown} pref @returns {LocaleCode} */
  function setPref(pref) {
    currentPref = normalizePref(pref);
    currentLocale = resolveLocale(currentPref);
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = currentLocale;
    }
    return currentLocale;
  }

  const api = Object.freeze({
    AVAILABLE_LOCALES,
    SUPPORTED_PREFS,
    normalizePref,
    detectSystemLocale,
    resolveLocale,
    register,
    load,
    setPref,
    getPref: () => currentPref,
    getLocale: () => currentLocale,
    getDateLocale: () => (currentLocale === 'de' ? 'de-DE' : 'en-US'),
    getSpeechLocale: () => (currentLocale === 'de' ? 'de-DE' : 'en-US'),
    t,
    tp,
    getRaw
  });

  if (root) root.EmomI18n = api;
})(typeof window !== 'undefined' ? window : globalThis);
