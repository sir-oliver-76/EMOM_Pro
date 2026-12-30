/**
 * View routing, settings navigation, and modal scroll-lock management.
 */
import { state } from '../core/state.js';
import { $ } from '../core/utils.js';
import { emit } from '../core/events.js';

export const MODAL_SCROLL_LOCK_IDS = [
  'rank-modal',
  'rank-show-modal',
  'ach-modal',
  'share-modal'
];

export function syncModalScrollLock() {
  try {
    const anyOpen = MODAL_SCROLL_LOCK_IDS.some((id) => {
      const el = document.getElementById(id);
      return Boolean(el && !el.hidden);
    });
    if (anyOpen && !state._modalScrollLocked) {
      state._modalSavedScrollY =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;
      state._modalScrollLocked = true;
      document.documentElement.classList.add('modal-lock');
      document.body.classList.add('modal-lock');
      document.body.style.top = `-${state._modalSavedScrollY}px`;
    } else if (!anyOpen && state._modalScrollLocked) {
      const restoreY = state._modalSavedScrollY;
      state._modalScrollLocked = false;
      document.documentElement.classList.remove('modal-lock');
      document.body.classList.remove('modal-lock');
      document.body.style.top = '';
      window.scrollTo(0, restoreY);
    }
  } catch (_) {}
}

let hooks = {};

export function bindNavigationHooks(nextHooks = {}) {
  hooks = Object.assign({}, hooks, nextHooks);
}

export const NAV_VIEWS = Object.freeze(['train', 'work', 'rewards', 'progress', 'set']);

export function showView(v) {
  const next = NAV_VIEWS.includes(v) ? v : 'train';
  const sameView = state.activeView === next;
  state.activeView = next;
  for (const k of NAV_VIEWS) {
    const viewEl = $('#v-' + k);
    if (viewEl) viewEl.hidden = k !== next;
  }
  document.querySelectorAll('#nav button').forEach((b) => {
    const active = b.dataset.view === next;
    b.classList.toggle('on', active);
    b.setAttribute('aria-current', active ? 'page' : 'false');
  });
  if (next === 'train') {
    hooks.pickWorkoutTip?.(true);
    hooks.render?.();
    hooks.renderStatusBar?.();
  }
  if (next === 'work') {
    hooks.renderGeneratorCard?.();
    hooks.renderQuickPresets?.();
    hooks.wRender?.();
  }
  if (next === 'progress') {
    hooks.renderProgressSummary?.();
    hooks.renderHistoryCount?.();
    hooks.renderCalendarSummarySub?.();
  }
  if (next === 'rewards') {
    hooks.renderAthleteCard?.();
    hooks.renderAchievementsCard?.();
  }
  if (next === 'set') {
    if (sameView && state.sp.page !== 'main') {
      state.sp.page = 'main';
    }
    hooks.renderSet?.();
    hooks.renderBackupReminder?.();
  }
  hooks.resetMainScroll?.();
  emit('view:change', { view: next });
}

export function openSettings() {
  showView('set');
}

export function closeSettings() {
  showView('train');
}
