/**
 * Notifications bridge (Web Notification API + Capacitor LocalNotifications)
 * and PWA install prompt management.
 */
import { state } from '../core/state.js';
import { getPlugin } from './capacitor.js';
import { t } from '../data/defaults.js';
import { triggerHaptic } from '../audio/haptics.js';
import { toast } from '../ui/components/toast.js';

export function isAppStandalone() {
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
  );
}

export function isIosDevice() {
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export async function triggerPwaInstall() {
  if (isAppStandalone()) {
    toast(t('pwa.alreadyInstalled'));
    return;
  }
  if (state.pwaInstallPrompt) {
    try {
      await state.pwaInstallPrompt.prompt();
      const choice = await state.pwaInstallPrompt.userChoice;
      state.pwaInstallPrompt = null;
      if (choice && choice.outcome === 'accepted') toast(t('pwa.installed'));
    } catch (_) {
      toast(t('pwa.installCancel'));
    }
    return;
  }
  if (isIosDevice()) {
    toast(t('pwa.iosHint'), 4200);
    return;
  }
  toast(t('pwa.manualHint'), 3600);
}

export function bindPwaEvents(onUpdate) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.pwaInstallPrompt = e;
    if (typeof onUpdate === 'function') onUpdate();
  });
  window.addEventListener('appinstalled', () => {
    state.pwaInstallPrompt = null;
    triggerHaptic('finish');
    toast(t('pwa.installed'));
    if (typeof onUpdate === 'function') onUpdate();
  });
}

export function supportsNotifications() {
  return Boolean(getPlugin('LocalNotifications')) || (typeof window !== 'undefined' && 'Notification' in window);
}

export async function requestNotificationPermission() {
  const plugin = getPlugin('LocalNotifications');
  if (plugin && typeof plugin.requestPermissions === 'function') {
    try {
      const res = await plugin.requestPermissions();
      return res?.display === 'granted';
    } catch (_) {
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try {
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    } catch (_) {
      return false;
    }
  }
  return false;
}

export async function scheduleLocalNotification({ id = Date.now() % 100000, title, body, atMs }) {
  const plugin = getPlugin('LocalNotifications');
  if (plugin && typeof plugin.schedule === 'function') {
    try {
      await plugin.schedule({
        notifications: [
          {
            id,
            title: String(title || 'EMOM Pro'),
            body: String(body || ''),
            schedule: atMs ? { at: new Date(atMs) } : undefined
          }
        ]
      });
      return true;
    } catch (_) {
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(String(title || 'EMOM Pro'), { body: String(body || ''), icon: './icon-192.png' });
      return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}

export async function cancelLocalNotifications(ids = []) {
  const plugin = getPlugin('LocalNotifications');
  if (plugin && typeof plugin.cancel === 'function') {
    try {
      await plugin.cancel({ notifications: ids.map((id) => ({ id })) });
      return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}
