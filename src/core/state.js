/**
 * Centralized mutable application state shared across modules.
 * Leaf modules read/write fields on `state` directly to avoid read-only
 * ES module binding issues and circular initialization errors.
 */
import { toLocalDayKey } from './utils.js';

export const state = {
  // Active workout configuration (hydrated by src/data/defaults.js)
  cfg: null,

  // Active workout generator & library state
  genCfg: {
    mode: 'emom',
    pace: 'balanced',
    level: 2,
    equipment: ['bodyweight'],
    goal: 'balanced',
    minutes: 12
  },
  activeGenMix: null,
  genOpen: false,
  W: {},
  armed: null,
  at: null,
  activeWorkoutName: '',

  // Timer runtime state
  ph: [],
  idx: 0,
  end: 0,
  paused: false,
  remMs: 0,
  iv: null,
  lastSec: null,
  total: 0,
  rounds: 0,
  finished: false,
  timerRunning: false,
  justStartedInitial: false,
  workoutTiming: null,
  stArm: null,

  // Audio engine runtime state
  ac: null,
  master: null,
  rvb: null,
  noiseB: null,
  _audioPrimed: false,

  // Exercise picker runtime state
  pi: -1,
  armDelCust: null,
  armDelTimer: null,

  // UI & navigation runtime state
  activeView: 'train',
  sp: { page: 'main', tab: 'design' },
  tt: null,
  lastTipIdx: -1,
  curTipIdx: -1,
  _infoIconUrl: '',
  _modalScrollLocked: false,
  _modalSavedScrollY: 0,
  _workoutFinishBumpLock: false,
  _achSvgSeq: 0,

  // Modal & analytics runtime state
  activeAchShareData: null,
  activeWorkoutDetailEntry: null,
  statFilter: { period: 'year', ex: '__all__' },
  statTip: { auto: true, idx: null, seriesIdx: null },
  statChartModel: null,
  calState: {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    selected: toLocalDayKey()
  },
  extModalState: {
    date: toLocalDayKey(),
    chip: 'Joggen'
  },
  pendingBackupImport: null,
  pwaInstallPrompt: null
};

export default state;
