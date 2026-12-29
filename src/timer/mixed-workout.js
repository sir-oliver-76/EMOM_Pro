/**
 * Mixed workout (EMOM + Interval) phase builder and unified build() dispatcher.
 */
import { state } from '../core/state.js';
import { modeLabel, t, names } from '../data/defaults.js';
import { buildEmomPhases } from './emom.js';
import { buildIntervalPhases } from './interval.js';
import { buildAmrapPhases } from './amrap.js';

export function buildMixedPhases({ mixPlan, exercises = [] }) {
  const m = mixPlan;
  const ex = exercises.length ? exercises : [''];
  const k = ex.length;
  const emomRounds = Math.ceil(m.d / 2);
  const phases = [];

  for (let r = 1; r <= m.d; r++) {
    const isEmom = r <= emomRounds;
    const dur = isEmom ? m.emom.iv : m.tab.w;
    const reSec = isEmom ? m.emom.re : m.tab.re;
    const blk = isEmom ? modeLabel('emom') : modeLabel('tab');
    for (let j = 0; j < k; j++) {
      phases.push({
        t: 'work',
        d: dur,
        ex: ex[j],
        j: j + 1,
        k,
        r,
        n: m.d,
        label: 'LOS',
        info: [
          blk,
          k > 1 ? t('timer.infoEx', { j: j + 1, k }) : '',
          m.d > 1 ? t('timer.infoRound', { r, n: m.d }) : ''
        ]
          .filter(Boolean)
          .join(' · ')
      });
      const lastEx = j === k - 1;
      const rd = lastEx ? m.rs : reSec;
      if (!(lastEx && r === m.d) && rd > 0) {
        phases.push({
          t: 'rest',
          d: rd,
          label: lastEx ? 'SATZPAUSE' : 'PAUSE',
          info: lastEx
            ? `${blk} · ${t('timer.infoRoundDone', { r, n: m.d })}`
            : `${blk} · ${t('timer.infoExDone', { j: j + 1, k })}`
        });
      }
    }
  }
  return phases;
}

export function build() {
  const cfg = state.cfg;
  const p = [];
  const c = cfg[cfg.mode];
  const E = names();

  if (cfg.prep > 0) p.push({ t: 'prep', d: cfg.prep, label: 'BEREIT' });

  if (state.activeGenMix && cfg.mode === 'tab') {
    p.push(...buildMixedPhases({ mixPlan: state.activeGenMix, exercises: E }));
  } else if (cfg.mode === 'emom') {
    p.push(...buildEmomPhases({ emomConfig: c, exercises: E }));
  } else if (cfg.mode === 'tab') {
    p.push(...buildIntervalPhases({ intervalConfig: c, exercises: E }));
  } else if (cfg.mode === 'amrap') {
    p.push(...buildAmrapPhases({ amrapConfig: c, exercises: E }));
  } else {
    p.push({ t: 'rest', d: c.s, label: 'PAUSE' });
  }

  let nx = '';
  let last = true;
  for (let i = p.length - 1; i >= 0; i--) {
    p[i].nx = nx;
    if (p[i].t === 'work' && cfg.mode !== 'amrap') {
      if (last) {
        p[i].last = true;
        last = false;
      }
      nx = p[i].ex;
    }
  }
  return p;
}

export const buildPhases = build;
