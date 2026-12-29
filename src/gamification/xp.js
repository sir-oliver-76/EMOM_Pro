/**
 * XP calculation, anti-cheat thresholds, and completion scoring.
 */
import { t } from '../data/defaults.js';

export const ANTI_CHEAT = {
  minWorkoutSec: 180,
  fullMinRatio: 0.90,
  partialMinRatio: 0.50,
  partialXpFactor: 0.50,
  dailyCapSec: 3600
};

export const MIN_WORKOUT_SEC = ANTI_CHEAT.minWorkoutSec;
export const DAILY_CAP_SEC = ANTI_CHEAT.dailyCapSec;

export function computeWorkoutSeconds(phases, fallbackTotal) {
  if (!Array.isArray(phases) || !phases.length) return fallbackTotal || 0;
  const active = phases.filter((p) => p.t !== 'prep').reduce((a, p) => a + (Number(p.d) || 0), 0);
  return active > 0 ? active : fallbackTotal || 0;
}

export function isShortIntervalWorkout(mode, config) {
  if (mode === 'emom') return config.emom && config.emom.iv < 60;
  if (mode === 'tab') return config.tab && config.tab.w < 60;
  return false;
}

export function computePlannedXpPreview({ mode, phases, totalSec, config, gamState }) {
  if (mode === 'rest') {
    return { xp: 0, status: 'rest', note: t('xp.restNoXp'), durationSec: 0 };
  }
  const plannedSec = computeWorkoutSeconds(phases, totalSec);
  if (plannedSec < MIN_WORKOUT_SEC) {
    return {
      xp: 0,
      status: 'short',
      durationSec: plannedSec,
      note: t('xp.minThree')
    };
  }
  const remainingDailySec = Math.max(0, DAILY_CAP_SEC - (gamState?.daily?.trackedSeconds || 0));
  const countedSec = Math.min(plannedSec, remainingDailySec);
  if (countedSec <= 0) {
    return {
      xp: 0,
      status: 'cap',
      durationSec: plannedSec,
      note: t('xp.dailyCap')
    };
  }
  const mins = countedSec / 60;
  const baseXp = mins * 10;
  const longMult = plannedSec >= 600 ? 1.15 : 1.0;
  const shortMult = isShortIntervalWorkout(mode, config) ? 1.10 : 1.0;
  const bonus =
    (gamState?.daily?.workoutsCompleted === 0 ? 30 : 0) +
    ((gamState?.streak?.current || 0) >= 3 ? 20 : 0);
  const totalXp = Math.max(0, Math.round(baseXp * longMult * shortMult + bonus));
  const notes = [];
  if (plannedSec > countedSec) notes.push(t('xp.capNote', { m: Math.floor(countedSec / 60) }));
  if (bonus > 0) notes.push(t('xp.bonusIncl', { xp: bonus }));
  return {
    xp: totalXp,
    status: plannedSec > countedSec ? 'capped' : 'ok',
    durationSec: plannedSec,
    countedSec,
    note: notes.join(' · ')
  };
}

export function evaluateWorkoutCompletion({ mode, phases, totalSec, actualSec, skipCount, skippedSec, config, gamState }) {
  const plannedSec = computeWorkoutSeconds(phases, totalSec);
  const safeActualSec = Math.max(
    0,
    Math.round(Number.isFinite(actualSec) ? actualSec : plannedSec)
  );
  const safeSkipCount = Math.max(0, Math.round(Number(skipCount) || 0));
  const safeSkippedSec = Math.max(0, Math.round(Number(skippedSec) || 0));
  const ratio = plannedSec > 0 ? Math.min(1, safeActualSec / plannedSec) : 0;
  const pct = Math.round(ratio * 100);

  if (mode === 'rest') {
    return {
      xp: 0, status: 'rest', completionRatio: ratio, completionPct: pct,
      plannedSec, actualSec: safeActualSec, countedSec: 0, skipCount: safeSkipCount, skippedSec: safeSkippedSec,
      baseXp: 0, bonusXp: 0, mult: 1, penaltyFactor: 0,
      note: t('xp.restNoXp'), countsForStreak: false
    };
  }
  if (safeActualSec < MIN_WORKOUT_SEC) {
    return {
      xp: 0, status: 'too_short', completionRatio: ratio, completionPct: pct,
      plannedSec, actualSec: safeActualSec, countedSec: 0, skipCount: safeSkipCount, skippedSec: safeSkippedSec,
      baseXp: 0, bonusXp: 0, mult: 1, penaltyFactor: 0,
      note: t('xp.tooShort', { pct }), countsForStreak: false
    };
  }
  if (ratio < ANTI_CHEAT.partialMinRatio) {
    return {
      xp: 0, status: 'too_skipped', completionRatio: ratio, completionPct: pct,
      plannedSec, actualSec: safeActualSec, countedSec: 0, skipCount: safeSkipCount, skippedSec: safeSkippedSec,
      baseXp: 0, bonusXp: 0, mult: 1, penaltyFactor: 0,
      note: t('xp.tooSkipped', { pct }), countsForStreak: false
    };
  }

  const remainingDailySec = Math.max(0, DAILY_CAP_SEC - (gamState?.daily?.trackedSeconds || 0));
  const countedSec = Math.min(safeActualSec, remainingDailySec);
  if (countedSec <= 0) {
    return {
      xp: 0, status: 'daily_cap', completionRatio: ratio, completionPct: pct,
      plannedSec, actualSec: safeActualSec, countedSec: 0, skipCount: safeSkipCount, skippedSec: safeSkippedSec,
      baseXp: 0, bonusXp: 0, mult: 1, penaltyFactor: 0,
      note: t('xp.dailyCapReached'), countsForStreak: true
    };
  }

  const isPartial = ratio < ANTI_CHEAT.fullMinRatio;
  const penaltyFactor = isPartial ? ANTI_CHEAT.partialXpFactor : 1.0;
  const mins = countedSec / 60;
  const rawBase = mins * 10;
  const longMult = (!isPartial && countedSec >= 600) ? 1.15 : 1.0;
  const shortMult = isShortIntervalWorkout(mode, config) ? 1.10 : 1.0;
  const mult = longMult * shortMult;
  const baseXp = Math.max(0, Math.round(rawBase * mult * penaltyFactor));

  const firstToday = !gamState?.daily?.firstBonusAwarded;
  const streakBonusEligible = !isPartial && ((gamState?.streak?.current || 0) >= 2);
  const fullBonus = (firstToday ? 30 : 0) + (streakBonusEligible ? 20 : 0);
  const bonusXp = isPartial ? 0 : fullBonus;
  const xp = Math.max(0, baseXp + bonusXp);

  let status = 'full';
  let note = '';
  if (isPartial) {
    status = 'partial';
    note = t('xp.partial', { pct });
  } else if (safeActualSec > countedSec) {
    status = 'capped';
    note = t('xp.capped', { m: Math.floor(countedSec / 60) });
  } else if (safeSkipCount > 0) {
    note = t('xp.cleanWithSkips', { pct });
  }
  return {
    xp, status, completionRatio: ratio, completionPct: pct,
    plannedSec, actualSec: safeActualSec, countedSec, skipCount: safeSkipCount, skippedSec: safeSkippedSec,
    baseXp, bonusXp, mult, penaltyFactor, note, countsForStreak: true
  };
}
