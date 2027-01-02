/**
 * Capacitor native bridge abstraction with safe web fallbacks.
 */

export function getCapacitor() {
  if (typeof window === 'undefined') return null;
  return window.Capacitor || null;
}

export function isNativePlatform() {
  const cap = getCapacitor();
  try {
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  } catch (_) {
    return false;
  }
}

export function getPlatform() {
  const cap = getCapacitor();
  try {
    if (cap && typeof cap.getPlatform === 'function') return cap.getPlatform();
  } catch (_) {}
  return 'web';
}

export function getPlugin(name) {
  const cap = getCapacitor();
  if (!cap || !cap.Plugins || !name) return null;
  return cap.Plugins[name] || null;
}

export function isPluginAvailable(name) {
  const cap = getCapacitor();
  try {
    if (cap && typeof cap.isPluginAvailable === 'function') {
      return Boolean(cap.isPluginAvailable(name));
    }
  } catch (_) {}
  return Boolean(getPlugin(name));
}

export async function hapticImpact(style = 'MEDIUM') {
  const plugin = getPlugin('Haptics');
  if (!plugin || typeof plugin.impact !== 'function') return false;
  try {
    await plugin.impact({ style });
    return true;
  } catch (_) {
    return false;
  }
}

export async function hapticNotification(type = 'SUCCESS') {
  const plugin = getPlugin('Haptics');
  if (!plugin || typeof plugin.notification !== 'function') return false;
  try {
    await plugin.notification({ type });
    return true;
  } catch (_) {
    return false;
  }
}

export async function speakNative(options) {
  const plugin = getPlugin('TextToSpeech');
  if (!plugin || typeof plugin.speak !== 'function') return false;
  try {
    await plugin.speak(options);
    return true;
  } catch (_) {
    return false;
  }
}

export async function stopSpeechNative() {
  const plugin = getPlugin('TextToSpeech');
  if (!plugin || typeof plugin.stop !== 'function') return false;
  try {
    await plugin.stop();
    return true;
  } catch (_) {
    return false;
  }
}

let _lastExternalDuckState = null;

export function ensureAmbientAudioSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession && 'type' in navigator.audioSession) {
      if (navigator.audioSession.type !== 'ambient') {
        navigator.audioSession.type = 'ambient';
      }
      return true;
    }
  } catch (_) {}
  return false;
}

export async function setExternalAudioDucking(active, options = {}) {
  const wantDuck = Boolean(active);
  const level = Number.isFinite(Number(options?.level))
    ? Math.max(0.2, Math.min(0.9, Number(options.level)))
    : 0.48;
  if (_lastExternalDuckState === wantDuck) return 'unchanged';
  _lastExternalDuckState = wantDuck;

  if (isNativePlatform()) {
    const duckPlugin = getPlugin('AudioDucking') || getPlugin('AudioSession');
    if (duckPlugin) {
      try {
        if (wantDuck && typeof duckPlugin.duck === 'function') {
          await duckPlugin.duck({ level });
          return 'native';
        }
        if (!wantDuck && typeof duckPlugin.unduck === 'function') {
          await duckPlugin.unduck();
          return 'native';
        }
        if (typeof duckPlugin.setDucking === 'function') {
          await duckPlugin.setDucking({ active: wantDuck, level });
          return 'native';
        }
      } catch (_) {}
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession && 'type' in navigator.audioSession) {
      navigator.audioSession.type = wantDuck ? 'transient' : 'ambient';
      return 'web-audiosession';
    }
  } catch (_) {}

  return 'none';
}

export const CapacitorBridge = Object.freeze({
  getCapacitor,
  isNativePlatform,
  getPlatform,
  getPlugin,
  isPluginAvailable,
  hapticImpact,
  hapticNotification,
  speakNative,
  stopSpeechNative,
  ensureAmbientAudioSession,
  setExternalAudioDucking
});

export default CapacitorBridge;
