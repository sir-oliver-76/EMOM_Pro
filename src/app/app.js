/**
 * Application bootstrap, global event delegation, language switching,
 * asset preloading, and service worker registration.
 */
import { state } from '../core/state.js';
import { $, esc, toLocalDayKey } from '../core/utils.js';
import { emit } from '../core/events.js';
import {
  EmomI18n,
  PRESETS_KEY,
  loadInitialCfg,
  save,
  syncStaticI18n,
  t,
  phaseLabel
} from '../data/defaults.js';
import { triggerHaptic } from '../audio/haptics.js';
import { loadVoices } from '../audio/voice.js';
import { bindAudioControls, setMute } from '../audio/audio-manager.js';
import { bindPwaEvents } from '../platform/notifications.js';
import { refitActiveRun, syncRunQuickAudio, syncRunModeLabel, syncRunCueLine, renderRunQuickSheet } from '../timer/timer-display.js';
import { bindTimerControls } from '../timer/timer-engine.js';
import { renderGeneratorCard } from '../workouts/workout-generator.js';
import { renderQuickPresets, ensurePresetWorkouts } from '../workouts/workout-library.js';
import { openPick, renderPickGroups } from '../workouts/custom-exercises.js';
import { wRender } from '../workouts/saved-workouts.js';
import { loadHistory, findHistoryEntry, restartWorkoutFromDetail } from '../workouts/workout-history.js';
import { GamificationEngine, bindGamificationControls } from '../gamification/challenges.js';
import {
  ACH_CREST_IMAGES,
  loadAchievementsState,
  saveAchievementsState,
  reconcileAchievementsWithHistory
} from '../gamification/achievements.js';
import { applyTheme } from '../ui/theme.js';
import { makeAppIcon } from '../ui/components/icons.js';
import { render, pickWorkoutTip, resetMainScroll, bindTrainScreenControls } from '../ui/screens/train-screen.js';
import { renderSet, bindSettingsControls } from '../ui/screens/settings-screen.js';
import {
  openAchievementModal,
  closeAchievementModal,
  renderAchievementsCard,
  EmomShare
} from '../ui/modals/achievements-modal.js';
import {
  openHistoryModal,
  closeHistoryModal,
  openWorkoutDetailModal,
  closeWorkoutDetailModal,
  renderHistoryCount
} from '../ui/modals/history-modal.js';
import {
  openStatModal,
  closeStatModal,
  renderStatsModal
} from '../ui/modals/stats-modal.js';
import {
  openCalendarModal,
  closeCalendarModal,
  renderCalendarModal,
  renderCalendarSummarySub,
  openExtModal,
  closeExtModal,
  saveExtActivityFromModal,
  deleteExternalActivityById
} from '../ui/modals/calendar-modal.js';
import {
  renderBackupReminder,
  bindBackupModalControls
} from '../ui/modals/backup-modal.js';
import { bindNavigationHooks, showView } from './navigation.js';

export function applyLanguageChange(pref) {
  const nextPref = EmomI18n.normalizePref(pref);
  state.cfg.lang = nextPref;
  EmomI18n.setPref(nextPref);
  try {
    save();
  } catch (_) {}
  const safeRun = (fn) => {
    try {
      if (typeof fn === 'function') fn();
    } catch (err) {
      if (typeof console !== 'undefined' && console.warn) console.warn('[i18n]', err);
    }
  };
  safeRun(syncStaticI18n);
  safeRun(renderGeneratorCard);
  safeRun(renderQuickPresets);
  safeRun(render);
  safeRun(wRender);
  safeRun(() => GamificationEngine.renderStatusBar());
  safeRun(() => GamificationEngine.renderAthleteCard());
  safeRun(renderProgressSummary);
  safeRun(renderHistoryCount);
  safeRun(renderCalendarSummarySub);
  safeRun(renderAchievementsCard);
  safeRun(renderBackupReminder);
  safeRun(() => {
    const runEl = $('#run');
    if (runEl && !runEl.hidden) {
      const cur = state.ph[state.idx];
      if (cur) {
        $('#lab').textContent = phaseLabel(cur.label);
        syncRunModeLabel(cur);
        syncRunCueLine(cur);
      }
      setMute();
      syncRunQuickAudio();
      $('#pause').textContent = state.paused ? t('timer.resume') : t('timer.pause');
      $('#skip').textContent = t('timer.skip');
      $('#stop').textContent = state.stArm ? t('common.confirm').toUpperCase() : t('timer.stop');
      renderRunQuickSheet();
    }
  });
  safeRun(() => {
    const pk = $('#pick');
    if (pk && !pk.hidden) renderPickGroups();
  });
  safeRun(() => {
    const sm = $('#stat-modal');
    if (sm && !sm.hidden) renderStatsModal();
  });
  safeRun(() => {
    const cm = $('#cal-modal');
    if (cm && !cm.hidden) renderCalendarModal();
  });
  safeRun(() => {
    const hm = $('#hist-modal');
    if (hm && !hm.hidden) openHistoryModal();
  });
  safeRun(() => {
    const rm = $('#rank-modal');
    if (rm && !rm.hidden) GamificationEngine.openRankModal();
  });
  safeRun(() => {
    const rs = $('#rank-show-modal');
    if (rs && !rs.hidden) GamificationEngine.openRankShowcaseModal();
  });
  safeRun(() => {
    const sm = $('#share-modal');
    if (sm && !sm.hidden && EmomShare?.getCurrentKind?.() === 'rank-status') {
      EmomShare.open(GamificationEngine.getActiveShowcaseRankShareData());
    }
  });
  safeRun(renderSet);
  emit('i18n:change', { pref: nextPref });
}

export function preloadEmomImage(src) {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  window.__emomAssetCache = window.__emomAssetCache || new Map();
  window.__emomAssetPromises = window.__emomAssetPromises || new Map();
  const cache = window.__emomAssetCache;
  const hit = cache.get(src);
  if (hit && hit.complete && hit.naturalWidth > 0) return Promise.resolve(hit);
  const pend = window.__emomAssetPromises;
  if (pend.has(src)) return pend.get(src);
  const p = new Promise((resolve, reject) => {
    const loadOne = (url, allowRetry) => {
      const img = new Image();
      img.decoding = 'sync';
      img.loading = 'eager';
      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') await img.decode();
        } catch (_) {}
        cache.set(src, img);
        resolve(img);
      };
      img.onerror = () => {
        if (allowRetry && url.startsWith('/')) loadOne(url.slice(1), false);
        else reject(new Error('Image preload failed'));
      };
      img.src = url;
    };
    loadOne(src, true);
  }).finally(() => pend.delete(src));
  pend.set(src, p);
  return p;
}

export function warmEmomAssets() {
  try {
    const urls = new Set();
    if (typeof GamificationEngine?.getRankBadgeUris === 'function') {
      GamificationEngine.getRankBadgeUris().forEach((u) => u && urls.add(u));
    }
    if (ACH_CREST_IMAGES && typeof ACH_CREST_IMAGES === 'object') {
      Object.values(ACH_CREST_IMAGES).forEach((u) => u && urls.add(u));
    }
    urls.forEach((u) => preloadEmomImage(u).catch(() => {}));
  } catch (_) {}
}

export function renderProgressSummary() {
  const el = $('#prog-summary');
  if (!el) return;
  const list = loadHistory();
  const totalSessions = list.length;
  const totalSec = list.reduce((acc, item) => acc + Math.max(0, Number(item && item.durationSec) || 0), 0);
  const totalMin = Math.round(totalSec / 60);
  const totalXp = list.reduce((acc, item) => acc + Math.max(0, Number(item && item.xpEarned) || 0), 0);
  el.innerHTML = `
    <div class="prog-kpi"><b>${esc(String(totalSessions))}</b><span>${esc(t('progressSec.sessions'))}</span></div>
    <div class="prog-kpi"><b>${esc(String(totalMin))}</b><span>${esc(t('progressSec.minutes'))}</span></div>
    <div class="prog-kpi"><b>${esc(String(totalXp))}</b><span>${esc(t('progressSec.xp'))}</span></div>`;
}

function bindModalListeners() {
  const exLibBtn = $('#exlib-open');
  if (exLibBtn) exLibBtn.onclick = () => { triggerHaptic('tick'); openPick(-1); };
  const histOpenBtn = $('#hist-open');
  if (histOpenBtn) histOpenBtn.onclick = openHistoryModal;
  const statOpenBtn = $('#stat-open');
  if (statOpenBtn) statOpenBtn.onclick = openStatModal;
  const calOpenBtn = $('#cal-open');
  if (calOpenBtn) calOpenBtn.onclick = openCalendarModal;
  const achCardEl = $('#ach-card');
  if (achCardEl) {
    achCardEl.addEventListener('toggle', () => {
      if (achCardEl.open) {
        triggerHaptic('tick');
        const st = loadAchievementsState();
        let changed = false;
        for (const k of Object.keys(st.unlocked)) {
          if (!st.seen[k]) {
            st.seen[k] = true;
            changed = true;
          }
        }
        if (changed) {
          saveAchievementsState(st);
          const nb = $('#ach-new-badge');
          if (nb) nb.hidden = true;
        }
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (e.target.id === 'wdet-modal' || e.target.id === 'wdet-close') {
      closeWorkoutDetailModal();
      return;
    }
    if (e.target.id === 'wdet-restart') {
      restartWorkoutFromDetail(state.activeWorkoutDetailEntry);
      return;
    }
    const wdetTrigger =
      e.target.closest && e.target.closest('#hist-modal [data-wdet-id], #cal-modal [data-wdet-id]');
    if (wdetTrigger) {
      const entry = findHistoryEntry(
        wdetTrigger.dataset.wdetId,
        wdetTrigger.dataset.wdetDate,
        wdetTrigger.dataset.wdetTitle
      );
      if (entry) openWorkoutDetailModal(entry);
      return;
    }
    if (e.target.id === 'hist-modal' || e.target.id === 'hist-close') closeHistoryModal();
    if (e.target.id === 'stat-modal' || e.target.id === 'stat-close') closeStatModal();
    if (e.target.id === 'cal-modal' || e.target.id === 'cal-close') closeCalendarModal();
    if (e.target.id === 'share-modal' || (e.target.closest && e.target.closest('#share-close'))) {
      EmomShare.close();
      return;
    }
    const shareOpt = e.target.closest && e.target.closest('#share-modal [data-share-ch]');
    if (shareOpt && !shareOpt.disabled) {
      EmomShare.handleChannel(shareOpt.dataset.shareCh);
      return;
    }
    if (e.target.closest && e.target.closest('#ach-share')) {
      if (state.activeAchShareData) EmomShare.open(state.activeAchShareData);
      return;
    }
    if (e.target.id === 'ach-modal' || e.target.id === 'ach-close') {
      closeAchievementModal();
      return;
    }
    if (e.target.id === 'ext-modal' || e.target.id === 'ext-close' || e.target.id === 'ext-cancel') {
      closeExtModal();
    }
    const achBtn = e.target.closest && e.target.closest('#ach-body [data-ach-id]');
    if (achBtn) {
      openAchievementModal(achBtn.dataset.achId);
      return;
    }
    if (e.target.id === 'ext-save') {
      saveExtActivityFromModal();
      return;
    }
    const extChip = e.target.closest && e.target.closest('#ext-modal [data-ext-chip]');
    if (extChip) {
      triggerHaptic('tick');
      state.extModalState.chip = extChip.dataset.extChip;
      const extInp = $('#ext-type-input');
      if (extInp) extInp.value = '';
      document
        .querySelectorAll('#ext-modal [data-ext-chip]')
        .forEach((b) => b.classList.toggle('on', b === extChip));
      return;
    }
    if (e.target.id === 'cal-prev') {
      triggerHaptic('tick');
      state.calState.month--;
      if (state.calState.month < 0) {
        state.calState.month = 11;
        state.calState.year--;
      }
      state.calState.selected = '';
      renderCalendarModal();
      return;
    }
    if (e.target.id === 'cal-next') {
      triggerHaptic('tick');
      state.calState.month++;
      if (state.calState.month > 11) {
        state.calState.month = 0;
        state.calState.year++;
      }
      state.calState.selected = '';
      renderCalendarModal();
      return;
    }
    if (e.target.id === 'cal-today') {
      triggerHaptic('tick');
      const now = new Date();
      state.calState = { year: now.getFullYear(), month: now.getMonth(), selected: toLocalDayKey(now) };
      renderCalendarModal();
      return;
    }
    if (e.target.id === 'cal-add-ext') {
      openExtModal(state.calState.selected);
      return;
    }
    const calDel = e.target.closest && e.target.closest('#cal-modal [data-cal-del]');
    if (calDel) {
      deleteExternalActivityById(calDel.dataset.calDel);
      return;
    }
    const calDay = e.target.closest && e.target.closest('#cal-modal [data-cal-day]');
    if (calDay && !calDay.disabled) {
      triggerHaptic('tick');
      state.calState.selected = calDay.dataset.calDay;
      renderCalendarModal();
      return;
    }
    const spBtn = e.target.closest && e.target.closest('#stat-modal [data-sp]');
    if (spBtn) {
      triggerHaptic('tick');
      state.statFilter.period = spBtn.dataset.sp;
      state.statTip = { auto: true, idx: null, seriesIdx: null };
      renderStatsModal();
      return;
    }
    const sxBtn = e.target.closest && e.target.closest('#stat-modal [data-sx]');
    if (sxBtn) {
      triggerHaptic('tick');
      state.statFilter.ex = sxBtn.dataset.sx;
      state.statTip = { auto: true, idx: null, seriesIdx: null };
      renderStatsModal();
      return;
    }
    const sRow = e.target.closest && e.target.closest('#stat-modal [data-srow]');
    if (sRow) {
      triggerHaptic('tick');
      const nm = sRow.dataset.srow;
      state.statFilter.ex = state.statFilter.ex === nm ? '__all__' : nm;
      state.statTip = { auto: true, idx: null, seriesIdx: null };
      renderStatsModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const sh = $('#share-modal');
    const rs = $('#rank-show-modal');
    const wd = $('#wdet-modal');
    const gm = $('#gam-modal');
    const em = $('#ext-modal');
    const am = $('#ach-modal');
    const cm = $('#cal-modal');
    const hm = $('#hist-modal');
    const sm = $('#stat-modal');
    const rm = $('#rank-modal');
    if (sh && !sh.hidden) { EmomShare.close(); return; }
    if (rs && !rs.hidden) { GamificationEngine.closeRankShowcaseModal(); return; }
    if (wd && !wd.hidden) { closeWorkoutDetailModal(); return; }
    if (gm && !gm.hidden) { GamificationEngine.closeSummaryModal(); return; }
    if (em && !em.hidden) { closeExtModal(); return; }
    if (am && !am.hidden) { closeAchievementModal(); return; }
    if (rm && !rm.hidden) { GamificationEngine.closeRankModal(); return; }
    if (cm && !cm.hidden) closeCalendarModal();
    if (hm && !hm.hidden) closeHistoryModal();
    if (sm && !sm.hidden) closeStatModal();
  });
}

function bindTouchGuards() {
  const ALLOW_SEL = 'input, textarea, select, [contenteditable="true"], [data-allow-copy="true"]';
  const isAllowedTarget = (target) => {
    const el = target && target.nodeType === 1 ? target : target && target.parentElement ? target.parentElement : null;
    return Boolean(el && typeof el.closest === 'function' && el.closest(ALLOW_SEL));
  };
  ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach((ev) => {
    document.addEventListener(ev, (e) => {
      if (isAllowedTarget(e.target)) return;
      e.preventDefault();
    }, { capture: true });
  });
  document.addEventListener('dblclick', (e) => {
    if (isAllowedTarget(e.target)) return;
    e.preventDefault();
  }, { capture: true, passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
    document.addEventListener(ev, (e) => { e.preventDefault(); }, { capture: true, passive: false });
  });
  document.addEventListener('touchstart', (e) => {
    if (state.timerRunning && e.touches && e.touches.length > 1) e.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener('touchmove', (e) => {
    if (state.timerRunning && e.touches && e.touches.length > 1) e.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener('wheel', (e) => {
    if (e.ctrlKey) e.preventDefault();
  }, { passive: false });
}

export async function initApp() {
  state.cfg = loadInitialCfg();

  let appReady = false;
  let splashDone = false;
  const tryRevealApp = () => {
    if (appReady && splashDone) {
      document.documentElement.dataset.boot = 'ready';
    }
  };

  // Ensure default preset workouts exist once all modules are initialized
  try {
    const hadPresetsFlag = Boolean(localStorage.getItem(PRESETS_KEY));
    ensurePresetWorkouts({ saveIfChanged: true });
    if (!hadPresetsFlag) localStorage.setItem(PRESETS_KEY, '1');
  } catch (_) {}

  // Preload active locale JSON dictionaries before first render
  try {
    await Promise.all([EmomI18n.load('de'), EmomI18n.load('en')]);
  } catch (_) {}

  bindNavigationHooks({
    pickWorkoutTip,
    render,
    renderGeneratorCard,
    renderQuickPresets,
    renderStatusBar: () => GamificationEngine.renderStatusBar(),
    renderAthleteCard: () => GamificationEngine.renderAthleteCard(),
    renderProgressSummary,
    wRender,
    renderHistoryCount,
    renderCalendarSummarySub,
    renderAchievementsCard,
    renderBackupReminder,
    renderSet,
    resetMainScroll
  });

  bindTrainScreenControls();
  bindTimerControls();
  bindAudioControls();
  bindGamificationControls();
  bindBackupModalControls();
  bindModalListeners();
  bindPwaEvents(() => {
    if (!$('#v-set')?.hidden && state.sp.page === 'info') renderSet();
  });

  window.addEventListener('resize', refitActiveRun, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(refitActiveRun, 120), { passive: true });
  bindTouchGuards();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadedForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloadedForUpdate || state.timerRunning) return;
      reloadedForUpdate = true;
      window.location.reload();
    });

    const registerSw = () => {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    };

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }
  }

  EmomI18n.setPref(state.cfg.lang);
  syncStaticI18n();
  makeAppIcon();
  loadVoices();
  applyTheme();
  GamificationEngine.renderStatusBar();
  GamificationEngine.renderAthleteCard();
  renderProgressSummary();
  renderHistoryCount();
  renderCalendarSummarySub();
  reconcileAchievementsWithHistory({ awardBonus: false });
  renderAchievementsCard();
  renderBackupReminder();
  renderGeneratorCard();
  renderQuickPresets();
  render();

  appReady = true;

  // Wait briefly for fonts and initial layout frames to settle without ever hanging in throttled iframes
  const reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (state.cfg.intro && !reduced) {
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 100))
        ]);
      }
    } catch (_) {}
    await Promise.race([
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
      new Promise((resolve) => setTimeout(resolve, 60))
    ]);
  }

  bindSettingsControls(() => {
    splashDone = true;
    tryRevealApp();
  });
  setTimeout(warmEmomAssets, 180);
  setTimeout(() => {
    if (document.documentElement.dataset.boot !== 'ready') {
      const sp = $('#splash');
      if (sp) sp.remove();
      splashDone = true;
      tryRevealApp();
    }
  }, 4500);
  tryRevealApp();

  emit('app:ready', { state });
}

export const EmomApp = Object.freeze({
  init: initApp,
  state,
  showView,
  applyLanguageChange,
  applyTheme,
  preloadEmomImage,
  warmEmomAssets
});

export default EmomApp;
