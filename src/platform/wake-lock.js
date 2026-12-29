/**
 * Screen Wake Lock manager to prevent display dimming during active workouts.
 */
import { state } from '../core/state.js';

export const WakeLockManager = (() => {
  let wakeLockSentinel = null;
  let acquiring = false;
  let unavailable = false;

  const isSupported = () =>
    Boolean(
      typeof navigator !== 'undefined' &&
        'wakeLock' in navigator &&
        navigator.wakeLock &&
        typeof navigator.wakeLock.request === 'function'
    );

  const isEnabled = () => Boolean(!state.cfg || state.cfg.wakelock !== false);

  const isActive = () =>
    Boolean(state.iv && !state.paused && !state.finished && isEnabled());

  const hasLock = () =>
    Boolean(wakeLockSentinel && !wakeLockSentinel.released);

  function updateIndicator() {}

  async function acquireWakeLock() {
    if (!isSupported() || !isActive()) {
      updateIndicator();
      return;
    }
    if (hasLock() || acquiring) {
      updateIndicator();
      return;
    }
    try {
      acquiring = true;
      unavailable = false;
      const s = await navigator.wakeLock.request('screen');
      acquiring = false;
      if (!isActive()) {
        try {
          await s.release();
        } catch (_) {}
        updateIndicator();
        return;
      }
      wakeLockSentinel = s;
      try {
        s.addEventListener('release', () => {
          if (wakeLockSentinel === s) wakeLockSentinel = null;
          updateIndicator();
        });
      } catch (_) {}
      updateIndicator();
    } catch (_) {
      acquiring = false;
      unavailable = true;
      updateIndicator();
    }
  }

  async function releaseWakeLock() {
    try {
      if (wakeLockSentinel) {
        const s = wakeLockSentinel;
        wakeLockSentinel = null;
        await s.release();
      }
    } catch (_) {
      wakeLockSentinel = null;
    }
    updateIndicator();
  }

  function sync() {
    if (isActive()) return acquireWakeLock();
    return releaseWakeLock();
  }

  function bindVisibilityListener() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      try {
        if (document.visibilityState === 'visible' && isActive()) acquireWakeLock();
        else updateIndicator();
      } catch (_) {}
    });
  }

  bindVisibilityListener();

  return {
    isSupported,
    isEnabled,
    hasLock,
    isUnavailable: () => unavailable,
    acquireWakeLock,
    releaseWakeLock,
    sync,
    updateIndicator
  };
})();

export function lock() {
  return WakeLockManager.acquireWakeLock();
}

export function unlock() {
  return WakeLockManager.releaseWakeLock();
}

export default WakeLockManager;
