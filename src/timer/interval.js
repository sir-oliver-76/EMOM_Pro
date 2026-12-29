/**
 * Interval / Tabata phase builder and duration helpers.
 */
import { t } from '../data/defaults.js';

export function buildIntervalPhases({ intervalConfig, exercises = [] }) {
  const c = intervalConfig || { d: 3, w: 20, re: 10, rs: 60 };
  const ex = exercises.length ? exercises : [''];
  const k = ex.length;
  const phases = [];

  for (let r = 1; r <= c.d; r++) {
    for (let j = 0; j < k; j++) {
      phases.push({
        t: 'work',
        d: c.w,
        ex: ex[j],
        j: j + 1,
        k,
        r,
        n: c.d,
        label: 'LOS',
        info: [
          k > 1 ? t('timer.infoEx', { j: j + 1, k }) : '',
          c.d > 1 ? t('timer.infoRound', { r, n: c.d }) : ''
        ]
          .filter(Boolean)
          .join(' · ')
      });
      const lastEx = j === k - 1;
      const rd = lastEx ? c.rs : c.re;
      if (!(lastEx && r === c.d) && rd > 0) {
        phases.push({
          t: 'rest',
          d: rd,
          label: lastEx ? 'SATZPAUSE' : 'PAUSE',
          info: lastEx
            ? t('timer.infoRoundDone', { r, n: c.d })
            : t('timer.infoExDone', { j: j + 1, k })
        });
      }
    }
  }
  return phases;
}

export function getIntervalDurationSec(intervalConfig, exerciseCount = 1) {
  const c = intervalConfig || { d: 3, w: 20, re: 10, rs: 60 };
  const k = Math.max(1, Number(exerciseCount) || 1);
  const perRound = k * c.w + Math.max(0, k - 1) * c.re;
  return c.d * perRound + Math.max(0, c.d - 1) * c.rs;
}
