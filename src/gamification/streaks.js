/**
 * Streak window, freeze budget, sanitization, and view status computation.
 */
import { toLocalDayKey } from '../core/utils.js';
import { t, tp } from '../data/defaults.js';

export const STREAK_WINDOW_MS = 48 * 3600 * 1000;
export const MAX_FREEZES = 2;

export function sanitizeStreak(rawStreak, fallback) {
  const s = Object.assign({}, fallback);
  if (rawStreak && typeof rawStreak === 'object') {
    if (rawStreak.current !== undefined) s.current = Math.max(0, Math.round(Number(rawStreak.current) || 0));
    if (rawStreak.best !== undefined) s.best = Math.max(s.current, Math.round(Number(rawStreak.best) || 0));
    if (typeof rawStreak.lastWorkoutAt === 'string' && rawStreak.lastWorkoutAt) s.lastWorkoutAt = rawStreak.lastWorkoutAt;
    if (typeof rawStreak.lastWorkoutDay === 'string' && rawStreak.lastWorkoutDay) s.lastWorkoutDay = rawStreak.lastWorkoutDay;
    if (rawStreak.freezes !== undefined) s.freezes = Math.max(0, Math.min(MAX_FREEZES, Math.round(Number(rawStreak.freezes) || 0)));
    s.maxFreezes = MAX_FREEZES;
    if (rawStreak.totalWorkoutDays !== undefined) s.totalWorkoutDays = Math.max(0, Math.round(Number(rawStreak.totalWorkoutDays) || 0));
    if (Array.isArray(rawStreak.activeDays)) {
      s.activeDays = rawStreak.activeDays.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean).slice(-90);
    }
  }
  return s;
}

export function getStreakView(gamState, now = Date.now()) {
  const s = gamState.streak;
  if (!s.current || !s.lastWorkoutAt) {
    return { active: 0, freezes: s.freezes, status: 'idle', note: t('streak.idle') };
  }
  const lastMs = new Date(s.lastWorkoutAt).getTime();
  const diffMs = Math.max(0, now - lastMs);
  if (diffMs <= STREAK_WINDOW_MS) {
    const today = toLocalDayKey(now);
    const restLeftH = Math.max(0, Math.ceil((STREAK_WINDOW_MS - diffMs) / 3600000));
    const note =
      s.lastWorkoutDay === today
        ? t('streak.todaySafe')
        : t('streak.protected48', { h: restLeftH });
    return { active: s.current, freezes: s.freezes, status: 'active', note };
  }
  const neededFreezes = Math.ceil((diffMs - STREAK_WINDOW_MS) / (24 * 3600 * 1000));
  if (neededFreezes <= s.freezes) {
    return {
      active: s.current,
      freezes: s.freezes,
      status: 'protected',
      note: tp('streak.freezeReady', neededFreezes)
    };
  }
  return { active: 0, freezes: s.freezes, status: 'expired', note: t('streak.expired') };
}
