/**
 * Haptic feedback engine (Web Vibration API + Capacitor Haptics + iOS switch fallback).
 */
import { isNativePlatform, hapticImpact, hapticNotification } from '../platform/capacitor.js';

export function supportsVibration() {
  return (
    isNativePlatform() ||
    (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function')
  );
}

export const HapticEngine = (() => {
  const KEY = 'emom_haptics';
  let hapticsEnabled = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) hapticsEnabled = raw !== 'false' && raw !== '0';
  } catch (_) {}

  function isEnabled() {
    return hapticsEnabled;
  }

  function setEnabled(val, silent) {
    hapticsEnabled = Boolean(val);
    try {
      localStorage.setItem(KEY, hapticsEnabled ? 'true' : 'false');
    } catch (_) {}
    if (hapticsEnabled && !silent) triggerHaptic('medium', hapticsEnabled);
    return hapticsEnabled;
  }

  function pulseIos() {
    try {
      const lbl =
        document.getElementById('ios-haptic-label') ||
        document.querySelector('label[for="ios-haptic-switch"]');
      if (lbl) lbl.click();
    } catch (_) {}
  }

  function triggerHaptic(pattern = 'tick', enabled) {
    const activeEnabled = enabled === undefined ? hapticsEnabled : Boolean(enabled);
    if (!activeEnabled) return false;

    const isSuccess = pattern === 'success' || pattern === 'finish';
    if (isNativePlatform()) {
      if (isSuccess) {
        hapticNotification('SUCCESS');
      } else {
        hapticImpact(pattern === 'medium' ? 'MEDIUM' : 'LIGHT');
      }
      return true;
    }

    const vibPattern =
      typeof pattern === 'string'
        ? isSuccess
          ? [15, 40, 25]
          : pattern === 'medium'
          ? 18
          : 8
        : pattern;
    let vibrated = false;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        vibrated = Boolean(navigator.vibrate(vibPattern));
      }
    } catch (_) {}

    const isIos =
      typeof navigator !== 'undefined' &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    if (!vibrated || isIos) {
      try {
        if (isSuccess || (Array.isArray(vibPattern) && vibPattern.length > 1)) {
          pulseIos();
          setTimeout(pulseIos, 75);
        } else {
          pulseIos();
        }
      } catch (_) {}
    }
    return vibrated;
  }

  return { isEnabled, setEnabled, triggerHaptic, supportsVibration };
})();

export function triggerHaptic(pattern, enabled) {
  return HapticEngine.triggerHaptic(pattern, enabled);
}

export default HapticEngine;
