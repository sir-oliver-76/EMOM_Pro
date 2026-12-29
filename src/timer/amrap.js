/**
 * AMRAP phase builder and duration helpers.
 */
import { t } from '../data/defaults.js';

export function buildAmrapPhases({ amrapConfig, exercises = [] }) {
  const c = amrapConfig || { m: 12 };
  return [
    {
      t: 'work',
      d: c.m * 60,
      label: 'AMRAP',
      ex: exercises.join(' · '),
      info: t('timer.roundsCount', { n: 0 })
    }
  ];
}

export function getAmrapDurationSec(amrapConfig) {
  const c = amrapConfig || { m: 12 };
  return Math.max(0, Number(c.m) || 0) * 60;
}
