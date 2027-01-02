/**
 * Application defaults, constants, storage keys, config hydration, and i18n label helpers.
 */
import { state } from "../core/state.js";
import { emit } from "../core/events.js";
import { resolvePresetKey } from "../workouts/workout-library.js";

export const EmomI18n = (typeof window !== "undefined" && window.EmomI18n) || {
  t: (k, _p, fb) => fb || k,
  tp: (k, _n, _p, fb) => fb || k,
  normalizePref: (p) => p || "system",
  detectSystemLocale: () => "de",
  resolveLocale: () => "de",
  setPref: () => "de",
  getPref: () => "system",
  getLocale: () => "de",
  getDateLocale: () => "de-DE",
  getSpeechLocale: () => "de-DE",
  load: async () => null,
  register: () => {}
};

export const APP_VERSION = "0.9.6";
export const APP_DATE = "26.12.2026";
export const APP_AUTHOR = "Oliver";
export const VOICE_DISABLED = false;
export const VOICE_MIGRATION_KEY = "cal-v098-voice-default";
export const VOICE_GENDER_MIGRATION_KEY = "cal-v099-voice-gender-default";
export const IS_PRO_VERSION = true;

export const MODES = { emom: "EMOM", tab: "Intervall", amrap: "AMRAP", rest: "Pause" };
export const START_SND_KEY = "emom_start_sound";
export const FINAL_SND_KEY = "emom_final_sound";
export const TIMER_LAYOUT_KEY = "emom_timer_layout";
export const PRESETS_KEY = "cal-workouts-presets-v3";
export const HISTORY_KEY = "emom_workout_history";
export const EXT_ACT_KEY = "emom_external_activities";
export const ACH_UNLOCKED_KEY = "emom_achievements_unlocked";
export const BACKUP_LAST_AT_KEY = "emom_last_backup_at";
export const BACKUP_CHANGES_KEY = "emom_unsaved_backup_changes";
export const BACKUP_REMINDER_DAYS = 7;
export const BACKUP_REMINDER_MIN_CHANGES = 3;
export const BACKUP_SCHEMA_VERSION = 3;

export const LIMITS = {
  emom: { d: [1, 20, 1], iv: [10, 300, 5], re: [0, 120, 5], rs: [0, 300, 5] },
  tab: { d: [1, 20, 1], w: [5, 300, 5], re: [0, 120, 5], rs: [0, 300, 5] },
  amrap: { m: [1, 60, 1] },
  rest: { s: [10, 600, 10] }
};

export const REMOVED_TIMER_LAYOUT_IDS = Object.freeze(["compact", "split", "telemetry", "colorflood"]);
export const KNOWN_APP_STORAGE_KEYS = Object.freeze([
  "cal-timer2", "cal-workouts", "cal-workouts-presets-v3",
  "emom_workout_history", "emom_external_activities", "emom_achievements_unlocked",
  "emom-gamification-v1", "emom_haptics", "emom_start_sound", "emom_final_sound",
  "emom_timer_layout", "emom_last_backup_at", "emom_unsaved_backup_changes",
  "cal-v0113-ui", "cal-v092-emom", "cal-v094-phasesplit",
  "cal-v095-pacingsector", "cal-v096-theme-default", "cal-v097-obsidian-theme",
  "cal-v098-voice-default", "cal-v099-voice-gender-default"
]);

export const EXT_TYPES = ["Joggen", "Wandern", "Rad", "Krafttraining", "Klettern", "Bouldern", "Inliner", "Schwimmen", "Reiten", "Mobility", "Sonstiges"];

export const DEF = () => ({
  font: "grotesk", vol: 1, signalVol: 1, tick: false, snd: "orig",
  startSnd: "classic", finalSnd: "tada_modern", layout: "ring",
  voiceName: "", voiceGender: "m", voiceGenderTouched: false, rate: 1.05, lang: "system",
  phaseSplit: false, roundRestCue: true, roundCountCue: false, cdLevel: 0.6,
  theme: "obsidian-violet", acc: "", num: "bold", intro: true,
  showCues: true, showPacingSector: true, wakelock: true,
  pc: { work: "#22C55E", rest: "#F43F5E", prep: "#F59E0B" },
  mode: "emom", prep: 10, voice: true, voiceTouched: false, voiceDucking: true, beep: true,
  ex: ["Squats", "Liegestütze", "Klimmzüge", "Dips"],
  customEx: [],
  emom: { d: 3, iv: 40, re: 20, rs: 0 },
  tab: { d: 3, w: 20, re: 10, rs: 60 },
  amrap: { m: 12 },
  rest: { s: 90 }
});

export function loadInitialCfg() {
  let cfg = DEF();
  try {
    const s = JSON.parse(localStorage.getItem("cal-timer2") || "null");
    if (s) {
      cfg = Object.assign(DEF(), s);
      cfg.lang = EmomI18n.normalizePref(cfg.lang);
      if (!cfg.mode || !MODES[cfg.mode]) cfg.mode = "emom";
      cfg.showCues = cfg.showCues !== false;
      cfg.showPacingSector = cfg.showPacingSector !== false;
      for (const k of ["emom", "tab", "amrap", "rest"]) cfg[k] = Object.assign(DEF()[k], s[k]);
      if (!Array.isArray(cfg.ex)) cfg.ex = DEF().ex;
      else cfg.ex = cfg.ex.map((x) => String(x || "").trim()).filter(Boolean);
      if (!Array.isArray(cfg.customEx)) cfg.customEx = [];
      cfg.pc = Object.assign(DEF().pc, s.pc);
      let upg = false;
      if (!localStorage.getItem("cal-v0113-ui")) {
        if (s.layout === "classic" || !s.layout) { cfg.layout = "ring"; upg = true; }
        if (s.pc && String(s.pc.work || "").toLowerCase() === "#0f7a35" && String(s.pc.rest || "").toLowerCase() === "#b3261e" && String(s.pc.prep || "").toLowerCase() === "#9a6a00") {
          cfg.pc = { work: "#22C55E", rest: "#F43F5E", prep: "#F59E0B" };
          upg = true;
        }
        try { localStorage.setItem("cal-v0113-ui", "1"); } catch (_) {}
      }
      if (!localStorage.getItem("cal-v092-emom")) {
        if (s.emom && s.emom.d === 5 && s.emom.iv === 30 && s.emom.re === 30 && s.emom.rs === 0) {
          cfg.emom = { d: 3, iv: 60, re: 0, rs: 0 };
          upg = true;
        }
        try { localStorage.setItem("cal-v092-emom", "1"); } catch (_) {}
      }
      if (!localStorage.getItem("cal-v094-phasesplit")) {
        if (typeof s.phaseSplit !== "boolean") { cfg.phaseSplit = false; upg = true; }
        try { localStorage.setItem("cal-v094-phasesplit", "1"); } catch (_) {}
      }
      if (!localStorage.getItem("cal-v095-pacingsector")) {
        if (typeof s.showPacingSector !== "boolean") { cfg.showPacingSector = true; upg = true; }
        try { localStorage.setItem("cal-v095-pacingsector", "1"); } catch (_) {}
      }
      if (!localStorage.getItem("cal-v096-theme-default")) {
        if (!s.theme || s.theme === "dark") { cfg.theme = "obsidian-violet"; upg = true; }
        if (!s.acc || String(s.acc).trim().toLowerCase() === "#8b5cf6") { cfg.acc = ""; upg = true; }
        try { localStorage.setItem("cal-v096-theme-default", "1"); } catch (_) {}
      }
      if (!localStorage.getItem("cal-v097-obsidian-theme")) {
        if (!s.theme || s.theme === "dark" || s.theme === "original-purple") { cfg.theme = "obsidian-violet"; upg = true; }
        try { localStorage.setItem("cal-v097-obsidian-theme", "1"); } catch (_) {}
      }
      cfg.voiceGenderTouched = s.voiceGenderTouched === true;
      if (!localStorage.getItem(VOICE_GENDER_MIGRATION_KEY)) {
        if (s.voiceGenderTouched !== true) {
          cfg.voiceGender = "m";
          upg = true;
        } else {
          cfg.voiceGender = cfg.voiceGender === "w" ? "w" : "m";
        }
        try { localStorage.setItem(VOICE_GENDER_MIGRATION_KEY, "1"); } catch (_) {}
      } else {
        cfg.voiceGender = cfg.voiceGender === "w" ? "w" : "m";
      }
      cfg.voiceTouched = s.voiceTouched === true;
      if (!localStorage.getItem(VOICE_MIGRATION_KEY)) {
        if (s.voiceTouched !== true) {
          cfg.voice = true;
          upg = true;
        }
        try { localStorage.setItem(VOICE_MIGRATION_KEY, "1"); } catch (_) {}
      } else {
        cfg.voice = typeof s.voice === "boolean" ? s.voice : true;
      }
      cfg.voiceDucking = s.voiceDucking !== false;
      cfg.phaseSplit = typeof cfg.phaseSplit === "boolean" ? cfg.phaseSplit : false;
      if (upg) try { localStorage.setItem("cal-timer2", JSON.stringify(cfg)); } catch (_) {}
    } else {
      try {
        localStorage.setItem("cal-v0113-ui", "1");
        localStorage.setItem("cal-v092-emom", "1");
        localStorage.setItem("cal-v094-phasesplit", "1");
        localStorage.setItem("cal-v095-pacingsector", "1");
        localStorage.setItem("cal-v096-theme-default", "1");
        localStorage.setItem("cal-v097-obsidian-theme", "1");
        localStorage.setItem(VOICE_MIGRATION_KEY, "1");
        localStorage.setItem(VOICE_GENDER_MIGRATION_KEY, "1");
      } catch (_) {}
    }
  } catch (_) {}
  try {
    const savedLay = localStorage.getItem(TIMER_LAYOUT_KEY);
    if (savedLay && ["classic","minimal","ring","combo","bar","oled","carbonring","dotmatrixdepth","ringmatrix","warp","eclipse"].includes(savedLay)) {
      cfg.layout = savedLay;
    } else if (savedLay === "dotmatrix" || cfg.layout === "dotmatrix") {
      cfg.layout = "carbonring";
    } else if (["doublering","compact","split","telemetry","colorflood"].includes(savedLay) || ["doublering","compact","split","telemetry","colorflood"].includes(cfg.layout)) {
      cfg.layout = "ring";
    }
  } catch (_) {
    if (cfg.layout === "dotmatrix") cfg.layout = "carbonring";
    else if (["doublering","compact","split","telemetry","colorflood"].includes(cfg.layout)) cfg.layout = "ring";
  }
  if (VOICE_DISABLED) cfg.voice = false;
  return cfg;
}

export function save() {
  try { localStorage.setItem("cal-timer2", JSON.stringify(state.cfg)); } catch (_) {}
  emit("cfg:save", state.cfg);
}

export function names() {
  return (state.cfg?.ex || []).map((s) => s.trim()).filter(Boolean);
}

export const normalizeTimerLayoutId = (v, fb) => {
  if (typeof v !== "string") return fb;
  const s = v.trim();
  if (s === "dotmatrix") return "carbonring";
  if (s === "doublering" || REMOVED_TIMER_LAYOUT_IDS.includes(s)) return "ring";
  return ["classic","minimal","ring","combo","bar","oled","carbonring","dotmatrixdepth","ringmatrix","warp","eclipse"].includes(s) ? s : fb;
};

export const t=(key,params,fallback)=>EmomI18n.t(key,params,fallback);
export const tp=(base,n,params,fallback)=>EmomI18n.tp(base,n,params,fallback);
export const modeLabel=k=>t('mode.'+k,undefined,String(k||''));
export const phaseLabel=raw=>{
  if(raw==='BEREIT')return t('phase.prep');
  if(raw==='LOS')return t('phase.work');
  if(raw==='PAUSE')return t('phase.rest');
  if(raw==='SATZPAUSE')return t('phase.setRest');
  if(raw==='AMRAP')return t('phase.amrap');
  return raw||'';
};
export const langDisplayName=pref=>{
  const p=EmomI18n.normalizePref(pref);
  if(p==='system')return t('lang.systemDetected',{lang:t('lang.'+EmomI18n.detectSystemLocale())});
  return t('lang.'+p,undefined,p);
};
export const EX_DISPLAY_KEY_BY_NAME=Object.freeze({
  'wand-liegestütze':'wall_pushups',
  'knie-liegestütze':'knee_pushups',
  'liegestütze':'pushups',
  'diamant-liegestütze':'diamond_pushups',
  'bank-dips':'bench_dips',
  'handstand-liegestütze (hspu)':'handstand_pushups',
  'negativ-klimmzüge':'negative_pullups',
  'klimmzüge':'pullups',
  'ausfallschritte':'lunges',
  'kurzhantel rudern':'db_rows',
  'kurzhantel schulterdrücken':'db_shoulder_press',
  'kurzhantel kreuzheben':'db_deadlift',
  'kurzhantel curls':'db_curls',
  'kurzhantel seitheben':'db_lateral_raise',
  'kurzhantel ausfallschritte':'db_lunges',
  'seilspringen':'jump_rope',
  'double-unders':'double_unders'
});
export const exNameLabel=name=>{
  const raw=String(name||'');
  const norm=raw.trim().toLowerCase();
  const key=EX_DISPLAY_KEY_BY_NAME[norm];
  return key?t('ex.'+key,undefined,raw):raw;
};
export const exCueLabel=exObj=>{
  if(!exObj)return '';
  return exObj.id?t('cue.'+exObj.id,undefined,exObj.cue||''):(exObj.cue||'');
};
export const detectExtendedLocale=()=>{
  const pref=EmomI18n.getPref();
  const active=EmomI18n.getLocale();
  if(active==='es'||active==='pt'||active==='fr')return active;
  if(pref==='system'){
    try{
      const list=(typeof navigator!=='undefined'&&Array.isArray(navigator.languages)&&navigator.languages.length)?navigator.languages:[typeof navigator!=='undefined'?navigator.language:''];
      for(const item of list){
        const base=String(item||'').trim().toLowerCase().split(/[-_]/)[0];
        if(base==='es'||base==='pt'||base==='fr')return base;
        if(base==='de'||base==='en')return base;
      }
    }catch(_){}
  }
  return active||'en';
};
export const heroLabel=(key,dictKey)=>{
  const loc=detectExtendedLocale();
  const fbs=(typeof window!=='undefined'&&window.__EMOM_HERO_LABEL_FALLBACKS)||{};
  if(loc==='es'||loc==='pt'||loc==='fr'){
    const raw=EmomI18n.getRaw&&EmomI18n.getRaw(dictKey);
    if(typeof raw==='string'&&EmomI18n.getLocale()===loc)return raw;
    if(fbs[loc]&&fbs[loc][key])return fbs[loc][key];
  }
  return t(dictKey);
};
export const rankNameLabel=r=>{
  if(!r)return '';
  const hasIdx=r.idx!==undefined&&r.idx!==null&&Number.isFinite(Number(r.idx));
  const key='r'+(hasIdx?Math.max(0,Math.min(5,Number(r.idx))):0);
  const fbs=(typeof window!=='undefined'&&window.__EMOM_RANK_NAME_FALLBACKS)||{};
  const enFb=(fbs.en&&fbs.en[key])||'Rookie';
  const loc=detectExtendedLocale();
  if(loc==='es'||loc==='pt'||loc==='fr'){
    const direct=EmomI18n.getRaw&&EmomI18n.getRaw('rank.'+key);
    if(typeof direct==='string'&&direct.trim()&&EmomI18n.getLocale()===loc)return direct;
    if(fbs[loc]&&fbs[loc][key])return fbs[loc][key];
  }
  return hasIdx?t('rank.'+key,undefined,enFb):enFb;
};
export const rankMottoPool=idx=>{
  const key='r'+(Number.isFinite(Number(idx))?Math.max(0,Math.min(5,Number(idx))):0);
  const fbs=(typeof window!=='undefined'&&window.__EMOM_RANK_MOTTO_FALLBACKS)||{};
  const normalizeList=val=>Array.isArray(val)?val.filter(s=>typeof s==='string'&&s.trim()):(typeof val==='string'&&val.trim()?[val]:[]);
  const pref=EmomI18n.getPref();
  const active=EmomI18n.getLocale();
  // In system mode, support es/pt/fr device locales even without full locale JSONs.
  if(pref==='system'){
    try{
      const list=(typeof navigator!=='undefined'&&Array.isArray(navigator.languages)&&navigator.languages.length)?navigator.languages:[typeof navigator!=='undefined'?navigator.language:''];
      for(const item of list){
        const base=String(item||'').trim().toLowerCase().split(/[-_]/)[0];
        if(base==='es'||base==='pt'||base==='fr'){
          if(active===base){
            const direct=normalizeList(EmomI18n.getRaw&&EmomI18n.getRaw('share.rankMotto.'+key));
            if(direct.length)return direct;
          }
          const fb=normalizeList(fbs[base]&&fbs[base][key]);
          if(fb.length)return fb;
          break;
        }
        if(base==='de'||base==='en')break;
      }
    }catch(_){}
  }
  const fromDict=normalizeList(EmomI18n.getRaw&&EmomI18n.getRaw('share.rankMotto.'+key));
  if(fromDict.length)return fromDict;
  const enPool=normalizeList(fbs.en&&fbs.en[key]);
  if(enPool.length)return enPool;
  const dePool=normalizeList(fbs.de&&fbs.de[key]);
  return dePool.length?dePool:['Every minute counts.'];
};
export const rankMottoLabel=(idx,prev)=>{
  const pool=rankMottoPool(idx);
  if(pool.length<=1)return pool[0]||'Every minute counts.';
  const filtered=(prev&&pool.includes(prev))?pool.filter(s=>s!==prev):pool;
  return filtered[Math.floor(Math.random()*filtered.length)];
};
export const extTypeLabel=name=>{
  const raw=String(name||'');
  return t('cal.extTypes.'+raw,undefined,raw);
};
export const fmtLocaleDec=v=>{
  const n=Number(v)||0;
  const s=n===0?'0':(n<10?n.toFixed(1):String(Math.round(n)));
  return EmomI18n.getLocale()==='de'?s.replace('.',','):s;
};
export const fmtLocaleNumStr=s=>EmomI18n.getLocale()==='de'?String(s).replace('.',','):String(s);
export const presetDisplayTitle=name=>{
  const key=typeof resolvePresetKey==='function'?resolvePresetKey(name):null;
  if(key==='Full Body Marathon')return t('preset.fullBodyMarathonTitle',undefined,name);
  if(key==='Basis-Welle')return t('preset.basisWelleTitle',undefined,name);
  if(key==='Stange & Boden')return t('preset.stangeBodenTitle',undefined,name);
  if(key==='Minuten-Schliff')return t('preset.minutenSchliffTitle',undefined,name);
  return name;
};
export const soundNameLabel=(group,id,fallback)=>t('snd.'+group+'.'+id+'.name',undefined,fallback);
export const soundSubLabel=(group,id,fallback)=>t('snd.'+group+'.'+id+'.sub',undefined,fallback);
export const pickGroupLabel=g=>{
  const map={
    'Bodyweight':'pick.groupBodyweight',
    'Calisthenics-Progressionen':'pick.groupProgressions',
    'Kettlebell':'pick.groupKettlebell',
    'Kurzhantel':'pick.groupDumbbell'
  };
  return map[g]?t(map[g],undefined,g):g;
};
export const fontLabel=(k,fallback)=>t('font.'+k,undefined,fallback);
export const swatchLabel=(hex,fallback)=>{
  const map={'#9b7bff':'purple','#64748b':'slate','#ef4444':'red','#38bdf8':'ice','#f59e0b':'amber','#a3e635':'volt'};
  const k=map[String(hex||'').toLowerCase()];
  return k?t('swatch.'+k,undefined,fallback):fallback;
};
export const achTierLabel=(def,unlocked,fallbackKey,fallbackLabel)=>{
  if(def&&def.secret&&!unlocked)return t('ach.tier.secret',undefined,'Geheim');
  return t('ach.tier.'+fallbackKey,undefined,fallbackLabel);
};
export const ACH_I18N_FALLBACKS={
  de:{
    sess_1:{done:'1 App-Workout abgeschlossen',banner:'ERSTER START'},
    sess_10:{done:'10 App-Workouts abgeschlossen',banner:'IM RHYTHMUS'},
    sess_50:{done:'50 App-Workouts abgeschlossen',banner:'DAUERBRENNER'},
    sess_100:{done:'100 App-Workouts abgeschlossen',banner:'ZENTURIO'},
    streak_3:{done:'3-Tage-Streak erreicht',banner:'3 TAGE SERIE'},
    streak_7:{done:'7-Tage-Streak erreicht',banner:'7 TAGE SERIE'},
    streak_30:{done:'30-Tage-Streak erreicht',banner:'MONATS-SERIE'},
    min_60:{done:'60 Min. App-Training erreicht',banner:'ERSTE STUNDE'},
    min_300:{done:'300 Min. App-Training erreicht',banner:'AUSDAUER-MOTOR'},
    min_1500:{done:'1.500 Min. App-Training erreicht',banner:'VOLUMEN-MEISTER'},
    modes_2:{done:'2 Timer-Modi abgeschlossen',banner:'ABWECHSLUNG'},
    modes_3:{done:'EMOM, Intervall & AMRAP getestet',banner:'ALLROUNDER'},
    sec_early:{done:'App-Workout vor 07:30 Uhr beendet',banner:'FRÜHAUFSTEHER'},
    sec_double:{done:'2 App-Workouts an einem Tag beendet',banner:'DOPPELSCHICHT'}
  },
  en:{
    sess_1:{done:'Completed 1 app workout',banner:'FIRST START'},
    sess_10:{done:'Completed 10 app workouts',banner:'IN RHYTHM'},
    sess_50:{done:'Completed 50 app workouts',banner:'IRON HORSE'},
    sess_100:{done:'Completed 100 app workouts',banner:'CENTURION'},
    streak_3:{done:'Reached a 3-day streak',banner:'3-DAY STREAK'},
    streak_7:{done:'Reached a 7-day streak',banner:'7-DAY STREAK'},
    streak_30:{done:'Reached a 30-day streak',banner:'MONTH STREAK'},
    min_60:{done:'Logged 60 min of app training',banner:'FIRST HOUR'},
    min_300:{done:'Logged 300 min of app training',banner:'ENDURANCE'},
    min_1500:{done:'Logged 1,500 min of app training',banner:'VOLUME MASTER'},
    modes_2:{done:'Completed 2 timer modes',banner:'VARIETY'},
    modes_3:{done:'Tested EMOM, Interval & AMRAP',banner:'ALL-ROUNDER'},
    sec_early:{done:'Finished an app workout before 07:30',banner:'EARLY BIRD'},
    sec_double:{done:'Completed 2 app workouts in one day',banner:'DOUBLE SHIFT'}
  },
  es:{
    sess_1:{title:'Primer inicio',desc:'Completa 1 entrenamiento',done:'1 entrenamiento completado',banner:'PRIMER INICIO'},
    sess_10:{title:'En ritmo',desc:'Completa 10 entrenamientos',done:'10 entrenamientos completados',banner:'EN RITMO'},
    sess_50:{title:'Incansable',desc:'Completa 50 entrenamientos',done:'50 entrenamientos completados',banner:'INCANSABLE'},
    sess_100:{title:'Centurión',desc:'Completa 100 entrenamientos',done:'100 entrenamientos completados',banner:'CENTURIÓN'},
    streak_3:{title:'Racha de 3 días',desc:'Alcanza una racha de 3 días',done:'Racha de 3 días alcanzada',banner:'RACHA 3 DÍAS'},
    streak_7:{title:'Racha semanal',desc:'Alcanza una racha de 7 días',done:'Racha de 7 días alcanzada',banner:'RACHA 7 DÍAS'},
    streak_30:{title:'Racha mensual',desc:'Alcanza una racha de 30 días',done:'Racha de 30 días alcanzada',banner:'RACHA 30 DÍAS'},
    min_60:{title:'Primera hora',desc:'60 min totales en la app',done:'60 min totales registrados',banner:'PRIMERA HORA'},
    min_300:{title:'Motor de resistencia',desc:'300 min totales en la app',done:'300 min totales registrados',banner:'RESISTENCIA'},
    min_1500:{title:'Maestro de volumen',desc:'1.500 min totales en la app',done:'1.500 min totales registrados',banner:'MAESTRO VOL.'},
    modes_2:{title:'Variedad',desc:'Completa 2 modos de temporizador',done:'2 modos de temporizador completados',banner:'VARIEDAD'},
    modes_3:{title:'Todoterreno',desc:'Prueba EMOM, Intervalo y AMRAP',done:'EMOM, Intervalo y AMRAP probados',banner:'TODOTERRENO'},
    sec_early:{title:'Madrugador',desc:'Termina un entrenamiento antes de las 07:30',done:'Entrenamiento terminado antes de las 07:30',banner:'MADRUGADOR'},
    sec_double:{title:'Doble turno',desc:'2 entrenamientos el mismo día',done:'2 entrenamientos en el mismo día completados',banner:'DOBLE TURNO'}
  },
  pt:{
    sess_1:{title:'Primeiro passo',desc:'Conclua 1 treino no app',done:'1 treino concluído no app',banner:'INÍCIO'},
    sess_10:{title:'No ritmo',desc:'Conclua 10 treinos no app',done:'10 treinos concluídos no app',banner:'NO RITMO'},
    sess_50:{title:'Incansável',desc:'Conclua 50 treinos no app',done:'50 treinos concluídos no app',banner:'INCANSÁVEL'},
    sess_100:{title:'Centurião',desc:'Conclua 100 treinos no app',done:'100 treinos concluídos no app',banner:'CENTURIÃO'},
    streak_3:{title:'Série de 3 dias',desc:'Alcance uma série de 3 dias',done:'Série de 3 dias alcançada',banner:'SÉRIE 3 DIAS'},
    streak_7:{title:'Série semanal',desc:'Alcance uma série de 7 dias',done:'Série de 7 dias alcançada',banner:'SÉRIE 7 DIAS'},
    streak_30:{title:'Série mensal',desc:'Alcance uma série de 30 dias',done:'Série de 30 dias alcançada',banner:'SÉRIE 30 DIAS'},
    min_60:{title:'Primeira hora',desc:'60 min totais no app',done:'60 min totais registrados',banner:'PRIMEIRA HORA'},
    min_300:{title:'Motor de resistência',desc:'300 min totais no app',done:'300 min totais registrados',banner:'RESISTÊNCIA'},
    min_1500:{title:'Mestre de volume',desc:'1.500 min totais no app',done:'1.500 min totais registrados',banner:'MESTRE VOL.'},
    modes_2:{title:'Variedade',desc:'Conclua 2 modos de timer',done:'2 modos de timer concluídos',banner:'VARIEDADE'},
    modes_3:{title:'Versátil',desc:'Teste EMOM, Intervalo e AMRAP',done:'EMOM, Intervalo e AMRAP testados',banner:'VERSÁTIL'},
    sec_early:{title:'Madrugador',desc:'Termine um treino antes das 07:30',done:'Treino concluído antes das 07:30',banner:'MADRUGADOR'},
    sec_double:{title:'Turno duplo',desc:'2 treinos no mesmo dia',done:'2 treinos no mesmo dia concluídos',banner:'TURNO DUPLO'}
  },
  fr:{
    sess_1:{title:'Premier départ',desc:'Termine 1 séance dans l’app',done:'1 séance terminée dans l’app',banner:'PREMIER DÉPART'},
    sess_10:{title:'Dans le rythme',desc:'Termine 10 séances dans l’app',done:'10 séances terminées dans l’app',banner:'DANS LE RYTHME'},
    sess_50:{title:'Infatigable',desc:'Termine 50 séances dans l’app',done:'50 séances terminées dans l’app',banner:'INFATIGABLE'},
    sess_100:{title:'Centurion',desc:'Termine 100 séances dans l’app',done:'100 séances terminées dans l’app',banner:'CENTURION'},
    streak_3:{title:'Série de 3 jours',desc:'Atteins une série de 3 jours',done:'Série de 3 jours atteinte',banner:'SÉRIE 3 JOURS'},
    streak_7:{title:'Série hebdo',desc:'Atteins une série de 7 jours',done:'Série de 7 jours atteinte',banner:'SÉRIE 7 JOURS'},
    streak_30:{title:'Série mensuelle',desc:'Atteins une série de 30 jours',done:'Série de 30 jours atteinte',banner:'SÉRIE 30 JOURS'},
    min_60:{title:'Première heure',desc:'60 min au total dans l’app',done:'60 min au total enregistrées',banner:'PREMIÈRE HEURE'},
    min_300:{title:'Moteur d’endurance',desc:'300 min au total dans l’app',done:'300 min au total enregistrées',banner:'ENDURANCE'},
    min_1500:{title:'Maître du volume',desc:'1 500 min au total dans l’app',done:'1 500 min au total enregistrées',banner:'MAÎTRE VOL.'},
    modes_2:{title:'Variété',desc:'Termine 2 modes de chrono',done:'2 modes de chrono terminés',banner:'VARIÉTÉ'},
    modes_3:{title:'Polyvalent',desc:'Teste EMOM, Intervalle & AMRAP',done:'EMOM, Intervalle & AMRAP testés',banner:'POLYVALENT'},
    sec_early:{title:'Lève-tôt',desc:'Termine une séance avant 07:30',done:'Séance terminée avant 07:30',banner:'LÈVE-TÔT'},
    sec_double:{title:'Double session',desc:'2 séances le même jour',done:'2 séances terminées le même jour',banner:'DOUBLE SESSION'}
  }
};
export const achLocEntry=id=>{
  const loc=detectExtendedLocale();
  const bucket=ACH_I18N_FALLBACKS[loc]||ACH_I18N_FALLBACKS.en;
  return (bucket&&bucket[id])||(ACH_I18N_FALLBACKS.en&&ACH_I18N_FALLBACKS.en[id])||null;
};
export const achTitleLabel=def=>{
  if(!def)return '';
  const loc=detectExtendedLocale();
  const ext=(loc==='es'||loc==='pt'||loc==='fr')?achLocEntry(def.id):null;
  if(ext&&ext.title)return ext.title;
  return t('ach.items.'+def.id+'.title',undefined,def.title||'');
};
export const achDescLabel=def=>{
  if(!def)return '';
  const loc=detectExtendedLocale();
  const ext=(loc==='es'||loc==='pt'||loc==='fr')?achLocEntry(def.id):null;
  if(ext&&ext.desc)return ext.desc;
  return t('ach.items.'+def.id+'.desc',undefined,def.desc||'');
};
export const achDescDoneLabel=def=>{
  if(!def)return '';
  const loc=detectExtendedLocale();
  const fb=achLocEntry(def.id);
  if((loc==='es'||loc==='pt'||loc==='fr')&&fb&&fb.done)return fb.done;
  const raw=EmomI18n.getRaw&&EmomI18n.getRaw('ach.items.'+def.id+'.descDone');
  if(typeof raw==='string'&&raw.trim())return raw;
  return (fb&&fb.done)||achDescLabel(def);
};
export const achBannerLabel=def=>{
  if(!def)return '';
  const loc=detectExtendedLocale();
  const fb=achLocEntry(def.id);
  if((loc==='es'||loc==='pt'||loc==='fr')&&fb&&fb.banner)return fb.banner;
  const raw=EmomI18n.getRaw&&EmomI18n.getRaw('ach.items.'+def.id+'.banner');
  if(typeof raw==='string'&&raw.trim())return raw;
  return (fb&&fb.banner)||achTitleLabel(def).toUpperCase();
};
export function syncStaticI18n(){
  document.querySelectorAll('[data-i18n]').forEach(el=>{const k=el.dataset&&el.dataset.i18n;if(k)el.textContent=t(k);});
  document.querySelectorAll('[data-i18n-aria]').forEach(el=>{const k=el.dataset&&el.dataset.i18nAria;if(k)el.setAttribute('aria-label',t(k));});
  document.querySelectorAll('[data-i18n-ph]').forEach(el=>{const k=el.dataset&&el.dataset.i18nPh;if(k)el.setAttribute('placeholder',t(k));});
}

