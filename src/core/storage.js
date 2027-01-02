/**
 * Persistent storage helpers, backup reminder tracking, and schema v3
 * full backup export/parse/preview/restore engine.
 */
import { state } from "./state.js";
import { $, esc, toLocalDayKey, dayKey } from "./utils.js";
import { EmomI18n, DEF, MODES, START_SND_KEY, FINAL_SND_KEY, TIMER_LAYOUT_KEY, PRESETS_KEY, HISTORY_KEY, EXT_ACT_KEY, ACH_UNLOCKED_KEY, VOICE_DISABLED, VOICE_MIGRATION_KEY, VOICE_GENDER_MIGRATION_KEY, BACKUP_SCHEMA_VERSION, KNOWN_APP_STORAGE_KEYS, REMOVED_TIMER_LAYOUT_IDS, normalizeTimerLayoutId, BACKUP_LAST_AT_KEY, BACKUP_CHANGES_KEY, BACKUP_REMINDER_DAYS, BACKUP_REMINDER_MIN_CHANGES, save, t, tp, langDisplayName, modeLabel } from "../data/defaults.js";
import { HapticEngine } from "../audio/haptics.js";
import { START_SOUNDS, FINAL_SOUNDS, clampSignalVol, clampCdLevel } from "../audio/audio-manager.js";
import { GamificationEngine } from "../gamification/challenges.js";
import { loadAchievementsState, saveAchievementsState, sanitizeAchievementsState, reconcileAchievementsWithHistory } from "../gamification/achievements.js";
import { loadHistory, saveHistory, loadExternalActivities, saveExternalActivities, sanitizeExternalActivity } from "../workouts/workout-history.js";
import { saveW, wRender } from "../workouts/saved-workouts.js";
import { ensurePresetWorkouts } from "../workouts/workout-library.js";
import { applyTheme, VALID_THEMES, THEME_PRESETS } from "../ui/theme.js";
import { render } from "../ui/screens/train-screen.js";
import { renderSet } from "../ui/screens/settings-screen.js";
import { renderHistoryCount } from "../ui/modals/history-modal.js";
import { renderCalendarSummarySub } from "../ui/modals/calendar-modal.js";
import { renderAchievementsCard } from "../ui/modals/achievements-modal.js";
import { renderBackupReminder } from "../ui/modals/backup-modal.js";
import { toast } from "../ui/components/toast.js";
import { triggerHaptic } from "../audio/haptics.js";
import { startSndId, finalSndId } from "../audio/audio-manager.js";
import { fmt } from "./utils.js";
import { APP_VERSION } from "../data/defaults.js";
import { LAYOUTS, ALL_FONTS, NUMS } from "../ui/theme.js";

export function getLastBackupAt(){
  try{
    const raw=localStorage.getItem(BACKUP_LAST_AT_KEY);
    if(!raw)return null;
    const trimmed=String(raw).trim();
    if(!trimmed)return null;
    if(/^\d+$/.test(trimmed)){
      const ms=Number(trimmed);
      if(!Number.isFinite(ms)||ms<=0)return null;
      return new Date(ms).toISOString();
    }
    const d=new Date(trimmed);
    return Number.isNaN(d.getTime())?null:d.toISOString();
  }catch(e){return null;}
}
export function setLastBackupAt(isoOrMs){
  try{
    const d=isoOrMs instanceof Date?isoOrMs:new Date(isoOrMs||Date.now());
    if(Number.isNaN(d.getTime()))return;
    localStorage.setItem(BACKUP_LAST_AT_KEY,d.toISOString());
  }catch(e){}
}
export function getUnsavedBackupChanges(){
  try{
    const n=Math.floor(Number(localStorage.getItem(BACKUP_CHANGES_KEY)||0));
    return Number.isFinite(n)&&n>0?n:0;
  }catch(e){return 0;}
}
export function setUnsavedBackupChanges(n){
  const clean=Math.max(0,Math.floor(Number(n)||0));
  try{localStorage.setItem(BACKUP_CHANGES_KEY,String(clean));}catch(e){}
  return clean;
}
export function bumpUnsavedBackupChanges(delta=1){
  const step=Math.max(0,Math.floor(Number(delta)||0));
  if(!step)return getUnsavedBackupChanges();
  return setUnsavedBackupChanges(getUnsavedBackupChanges()+step);
}
export function markBackupSynced(now=Date.now()){
  setLastBackupAt(now);
  setUnsavedBackupChanges(0);
  renderBackupReminder(now);
}
export function getBackupReminderStatus(now=Date.now()){
  const lastAt=getLastBackupAt();
  const changes=getUnsavedBackupChanges();
  let daysSince=null;
  let timeMet=false;
  if(lastAt){
    const lastMs=new Date(lastAt).getTime();
    const diffMs=Math.max(0,now-lastMs);
    daysSince=Math.floor(diffMs/86400000);
    timeMet=diffMs>=BACKUP_REMINDER_DAYS*86400000;
  }else{
    let hasEntries=changes>0;
    try{
      if(!hasEntries&&typeof loadHistory==='function'&&loadHistory().length>0)hasEntries=true;
      if(!hasEntries&&typeof loadExternalActivities==='function'&&loadExternalActivities().length>0)hasEntries=true;
    }catch(e){}
    timeMet=hasEntries;
  }
  const due=Boolean(timeMet&&changes>=BACKUP_REMINDER_MIN_CHANGES);
  let text='';
  if(due){
    const changeLbl=tp('unit.change',changes);
    text=daysSince!==null
      ?t('backup.remDays',{days:tp('unit.day',daysSince),changes:changeLbl})
      :t('backup.remNone',{changes:changeLbl});
  }
  return {due,lastAt,daysSince,changes,text};
}

const isAppStorageKey=k=>typeof k==='string'&&k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&(KNOWN_APP_STORAGE_KEYS.includes(k)||/^(emom[-_]|cal-)/i.test(k));
const cleanHexColor=(v,fb)=>{
  if(typeof v!=='string')return fb;
  const s=v.trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)?s:fb;
};
export function sanitizeCfgBackup(raw){
  const def=DEF();
  const s=raw&&typeof raw==='object'?raw:{};
  const numOr=(val,fb)=>{const n=Number(val);return Number.isFinite(n)?n:fb;};
  const clamp=(val,fb,min,max)=>Math.max(min,Math.min(max,numOr(val,fb)));
  const clampStep=(val,fb,min,max,steps)=>{
    const n=clamp(val,fb,min,max);
    return Math.max(min,Math.min(max,Math.round(n*steps)/steps));
  };
  const normKey=v=>typeof v==='string'?v.trim().toLowerCase():'';
  const rawThIn=normKey(s.theme);
  const rawTh=(rawThIn==='dark'||rawThIn==='original-purple')?'obsidian-violet':rawThIn;
  const rawFont=normKey(s.font);
  const rawNum=normKey(s.num);
  const rawMode=normKey(s.mode);
  const out={
    font:rawFont&&ALL_FONTS.some(f=>f[0]===rawFont)?rawFont:def.font,
    lang:EmomI18n.normalizePref(s.lang),
    vol:Math.round(clamp(s.vol,def.vol,0,1)*100)/100,
    signalVol:clampStep(s.signalVol,def.signalVol,0.2,1.5,20),
    tick:typeof s.tick==='boolean'?s.tick:def.tick,
    snd:typeof s.snd==='string'&&s.snd?s.snd:def.snd,
    startSnd:typeof s.startSnd==='string'&&START_SOUNDS.some(t=>t[0]===s.startSnd)?s.startSnd:def.startSnd,
    finalSnd:typeof s.finalSnd==='string'&&FINAL_SOUNDS.some(t=>t[0]===s.finalSnd)?s.finalSnd:def.finalSnd,
    phaseSplit:typeof s.phaseSplit==='boolean'?s.phaseSplit:def.phaseSplit,
    roundRestCue:typeof s.roundRestCue==='boolean'?s.roundRestCue:def.roundRestCue,
    roundCountCue:typeof s.roundCountCue==='boolean'?s.roundCountCue:def.roundCountCue,
    cdLevel:clampStep(s.cdLevel,def.cdLevel,0.4,0.8,20),
    layout:normalizeTimerLayoutId(s.layout,def.layout),
    voiceName:typeof s.voiceName==='string'?s.voiceName:'',
    voiceGender:s.voiceGender==='w'?'w':'m',
    voiceGenderTouched:s.voiceGenderTouched===true,
    voiceTouched:s.voiceTouched===true,
    rate:clamp(s.rate,def.rate,0.5,2.0),
    theme:VALID_THEMES.includes(rawTh)?rawTh:def.theme,
    acc:(s.acc===''||s.acc==null)?'':cleanHexColor(s.acc,''),
    num:rawNum&&NUMS.some(n=>n[0]===rawNum)?rawNum:def.num,
    intro:typeof s.intro==='boolean'?s.intro:def.intro,
    showCues:typeof s.showCues==='boolean'?s.showCues:def.showCues,
    showPacingSector:typeof s.showPacingSector==='boolean'?s.showPacingSector:def.showPacingSector,
    wakelock:typeof s.wakelock==='boolean'?s.wakelock:def.wakelock,
    pc:{
      work:cleanHexColor(s.pc&&s.pc.work,def.pc.work),
      rest:cleanHexColor(s.pc&&s.pc.rest,def.pc.rest),
      prep:cleanHexColor(s.pc&&s.pc.prep,def.pc.prep)
    },
    mode:rawMode&&Object.prototype.hasOwnProperty.call(MODES,rawMode)?rawMode:def.mode,
    prep:Math.round(clamp(s.prep,def.prep,0,60)),
    voice:VOICE_DISABLED?false:(typeof s.voice==='boolean'?s.voice:def.voice),
    voiceDucking:typeof s.voiceDucking==='boolean'?s.voiceDucking:def.voiceDucking,
    beep:typeof s.beep==='boolean'?s.beep:def.beep,
    ex:Array.isArray(s.ex)?s.ex.map(x=>String(x||'').trim()).filter(Boolean):def.ex,
    customEx:Array.isArray(s.customEx)?s.customEx.map(x=>String(x||'').trim()).filter(Boolean):[],
    emom:{
      d:Math.round(clamp(s.emom&&s.emom.d,def.emom.d,1,20)),
      iv:Math.round(clamp(s.emom&&s.emom.iv,def.emom.iv,10,300)),
      re:Math.round(clamp(s.emom&&s.emom.re,def.emom.re,0,120)),
      rs:Math.round(clamp(s.emom&&s.emom.rs,def.emom.rs,0,300))
    },
    tab:{
      d:Math.round(clamp(s.tab&&s.tab.d,def.tab.d,1,20)),
      w:Math.round(clamp(s.tab&&s.tab.w,def.tab.w,5,300)),
      re:Math.round(clamp(s.tab&&s.tab.re,def.tab.re,0,120)),
      rs:Math.round(clamp(s.tab&&s.tab.rs,def.tab.rs,0,300))
    },
    amrap:{
      m:Math.round(clamp(s.amrap&&s.amrap.m,def.amrap.m,1,60))
    },
    rest:{
      s:Math.round(clamp(s.rest&&s.rest.s,def.rest.s,10,600))
    }
  };
  if(typeof s.audioPunch==='boolean')out.audioPunch=s.audioPunch;
  return out;
}
export function extractAudioBackup(cleanCfg){
  const c=cleanCfg;
  const volPct=Math.round(c.vol*100);
  const sigPct=Math.round(c.signalVol*100);
  const cdPct=Math.round(c.cdLevel*100);
  return {
    beep:Boolean(c.beep),
    tick:Boolean(c.tick),
    vol:c.vol,
    volPct,
    signalVol:c.signalVol,
    signalVolPct:sigPct,
    startSound:startSndId(c.startSnd),
    finalSound:finalSndId(c.finalSnd),
    phaseSplit:Boolean(c.phaseSplit),
    roundRestCue:Boolean(c.roundRestCue),
    roundCountCue:Boolean(c.roundCountCue),
    voiceDucking:Boolean(c.voiceDucking),
    cdLevel:c.cdLevel,
    cdLevelPct:cdPct,
    sliders:{svol:volPct,ssigvol:sigPct,scdlvl:cdPct}
  };
}
export function mergeAudioOverlay(base,audioObj){
  const merged=Object.assign({},base);
  if(!audioObj||typeof audioObj!=='object'||Array.isArray(audioObj))return merged;
  const sl=audioObj.sliders&&typeof audioObj.sliders==='object'?audioObj.sliders:null;
  if(typeof audioObj.beep==='boolean')merged.beep=audioObj.beep;
  if(typeof audioObj.tick==='boolean')merged.tick=audioObj.tick;
  if(Number.isFinite(Number(audioObj.vol)))merged.vol=Number(audioObj.vol);
  else if(Number.isFinite(Number(audioObj.volPct)))merged.vol=Number(audioObj.volPct)/100;
  else if(sl&&Number.isFinite(Number(sl.svol)))merged.vol=Number(sl.svol)/100;
  if(Number.isFinite(Number(audioObj.signalVol)))merged.signalVol=Number(audioObj.signalVol);
  else if(Number.isFinite(Number(audioObj.signalVolPct)))merged.signalVol=Number(audioObj.signalVolPct)/100;
  else if(sl&&Number.isFinite(Number(sl.ssigvol)))merged.signalVol=Number(sl.ssigvol)/100;
  if(Number.isFinite(Number(audioObj.cdLevel)))merged.cdLevel=Number(audioObj.cdLevel);
  else if(Number.isFinite(Number(audioObj.cdLevelPct)))merged.cdLevel=Number(audioObj.cdLevelPct)/100;
  else if(sl&&Number.isFinite(Number(sl.scdlvl)))merged.cdLevel=Number(sl.scdlvl)/100;
  if(typeof audioObj.phaseSplit==='boolean')merged.phaseSplit=audioObj.phaseSplit;
  if(typeof audioObj.roundRestCue==='boolean')merged.roundRestCue=audioObj.roundRestCue;
  if(typeof audioObj.roundCountCue==='boolean')merged.roundCountCue=audioObj.roundCountCue;
  if(typeof audioObj.voiceDucking==='boolean')merged.voiceDucking=audioObj.voiceDucking;
  if(typeof audioObj.audioPunch==='boolean')merged.audioPunch=audioObj.audioPunch;
  const sSnd=audioObj.startSound||audioObj.startSnd;
  if(typeof sSnd==='string'&&START_SOUNDS.some(t=>t[0]===sSnd))merged.startSnd=sSnd;
  const fSnd=audioObj.finalSound||audioObj.finalSnd;
  if(typeof fSnd==='string'&&FINAL_SOUNDS.some(t=>t[0]===fSnd))merged.finalSnd=fSnd;
  return merged;
}
export function sanitizeWorkoutBackupItem(v){
  const def=DEF();
  const mode=Object.prototype.hasOwnProperty.call(MODES,v.mode)?String(v.mode):'emom';
  const numOr=(val,fb)=>{const n=Number(val);return Number.isFinite(n)?n:fb;};
  const cleanNum=(val,fb,min,max)=>Math.max(min,Math.min(max,Math.round(numOr(val,fb))));
  const cleanEx=Array.isArray(v.ex)?v.ex.map(x=>String(x||'').trim()).filter(Boolean):[];
  const em=v.emom&&typeof v.emom==='object'?v.emom:{};
  const tb=v.tab&&typeof v.tab==='object'?v.tab:{};
  const am=v.amrap&&typeof v.amrap==='object'?v.amrap:{};
  const rs=v.rest&&typeof v.rest==='object'?v.rest:{};
  return {
    mode,
    ex:cleanEx,
    emom:{d:cleanNum(em.d,def.emom.d,1,20),iv:cleanNum(em.iv,def.emom.iv,10,300),re:cleanNum(em.re,def.emom.re,0,120),rs:cleanNum(em.rs,def.emom.rs,0,300)},
    tab:{d:cleanNum(tb.d,def.tab.d,1,20),w:cleanNum(tb.w,def.tab.w,5,300),re:cleanNum(tb.re,def.tab.re,0,120),rs:cleanNum(tb.rs,def.tab.rs,0,300)},
    amrap:{m:cleanNum(am.m,def.amrap.m,1,60)},
    rest:{s:cleanNum(rs.s,def.rest.s,10,600)}
  };
}
export function sanitizeHistoryBackupEntry(h){
  const dur=Math.max(0,Math.round(Number(h.durationSec)||0));
  const planned=Math.max(0,Math.round(Number(h.plannedSec)||0));
  const xpStatus=typeof h.xpStatus==='string'&&['full','reduced','too_short','incomplete_zero','rest_only'].includes(h.xpStatus)?h.xpStatus:undefined;
  const entry={
    id:String(h.id||(Date.now()+'-'+Math.random().toString(36).slice(2,7))),
    title:String(h.title||'EMOM Training'),
    mode:Object.prototype.hasOwnProperty.call(MODES,h.mode)?String(h.mode):'emom',
    dateISO:String(h.dateISO),
    durationSec:dur,
    durationFormatted:String(h.durationFormatted||fmt(dur)),
    rounds:Math.max(1,Math.round(Number(h.rounds)||1)),
    xpEarned:Math.max(0,Math.round(Number(h.xpEarned)||0)),
    exercises:Array.isArray(h.exercises)?h.exercises.filter(x=>x&&x.name).map(x=>({name:String(x.name),totalWorkSeconds:Math.max(0,Math.round(Number(x.totalWorkSeconds)||0)),sets:Math.max(1,Math.round(Number(x.sets)||1))})):undefined
  };
  if(planned>0)entry.plannedSec=planned;
  if(xpStatus)entry.xpStatus=xpStatus;
  if(typeof h.xpReason==='string'&&h.xpReason)entry.xpReason=h.xpReason;
  if(h.skippedCount!==undefined)entry.skippedCount=Math.max(0,Math.round(Number(h.skippedCount)||0));
  if(h.timerConfig&&typeof h.timerConfig==='object')entry.timerConfig=sanitizeWorkoutBackupItem(h.timerConfig);
  return entry;
}
export function listAppStorageKeys(){
  const keys=new Set();
  try{
    for(const k of Object.keys(localStorage)){
      if(isAppStorageKey(k))keys.add(k);
    }
  }catch(e){}
  try{
    const len=Number(localStorage.length)||0;
    for(let i=0;i<len;i++){
      const k=localStorage.key(i);
      if(isAppStorageKey(k))keys.add(k);
    }
  }catch(e){}
  return [...keys];
}
export function buildFullStorageSnapshot(){
  save();
  saveW();
  const storage={};
  const allKeys=new Set([...KNOWN_APP_STORAGE_KEYS,...listAppStorageKeys()]);
  for(const k of allKeys){
    if(!isAppStorageKey(k))continue;
    try{
      const raw=localStorage.getItem(k);
      if(raw!==null)storage[k]=raw;
    }catch(e){}
  }
  const cleanWorkouts={};
  for(const [k,v] of Object.entries(state.W)){
    if(v&&typeof v==='object'&&v.mode)cleanWorkouts[k]=sanitizeWorkoutBackupItem(v);
  }
  const cleanCfg=sanitizeCfgBackup(state.cfg);
  const audioBackup=extractAudioBackup(cleanCfg);
  const cleanHistory=loadHistory().map(sanitizeHistoryBackupEntry);
  const cleanExt=loadExternalActivities();
  const cleanAch=loadAchievementsState();
  const gamState=GamificationEngine.load();
  const gamExport=GamificationEngine.exportState();
  const lv=GamificationEngine.calcLevelInfo(gamState.totalXp);
  const exportIso=new Date().toISOString();
  const statsSummary={
    totalWorkouts:cleanHistory.length,
    totalDurationSec:cleanHistory.reduce((sum,h)=>sum+(h.durationSec||0),0),
    totalRounds:cleanHistory.reduce((sum,h)=>sum+(h.rounds||0),0),
    totalXpFromHistory:cleanHistory.reduce((sum,h)=>sum+(h.xpEarned||0),0)
  };

  storage['cal-timer2']=JSON.stringify(cleanCfg);
  storage['cal-workouts']=JSON.stringify(cleanWorkouts);
  storage[HISTORY_KEY]=JSON.stringify(cleanHistory);
  storage[EXT_ACT_KEY]=JSON.stringify(cleanExt);
  storage[ACH_UNLOCKED_KEY]=JSON.stringify(cleanAch);
  storage[GamificationEngine.STORAGE_KEY]=JSON.stringify(gamState);
  storage['emom_haptics']=HapticEngine.isEnabled()?'true':'false';
  storage[START_SND_KEY]=cleanCfg.startSnd;
  storage[FINAL_SND_KEY]=cleanCfg.finalSnd;
  storage[TIMER_LAYOUT_KEY]=cleanCfg.layout;

  return {
    app:'EMOM Pro',
    schemaVersion:BACKUP_SCHEMA_VERSION,
    appVersion:APP_VERSION,
    version:APP_VERSION,
    exportDate:exportIso,
    exportedAt:exportIso,
    storage,
    settings:cleanCfg,
    audio:audioBackup,
    design:{
      theme:cleanCfg.theme,
      acc:cleanCfg.acc,
      layout:cleanCfg.layout,
      font:cleanCfg.font,
      num:cleanCfg.num,
      intro:cleanCfg.intro,
      showCues:cleanCfg.showCues,
      showPacingSector:cleanCfg.showPacingSector,
      lang:cleanCfg.lang,
      pc:Object.assign({},cleanCfg.pc)
    },
    gamification:{
      ...gamExport,
      totalXp:gamState.totalXp,
      level:lv.level,
      rank:lv.rank.name,
      streak:gamState.streak
    },
    stats:statsSummary,
    workouts:cleanWorkouts,
    customEx:[...cleanCfg.customEx],
    history:cleanHistory,
    externalActivities:cleanExt,
    achievementsUnlocked:cleanAch,
    startSound:cleanCfg.startSnd,
    finalSound:cleanCfg.finalSnd,
    haptics:HapticEngine.isEnabled()
  };
}

export function parseBackupPayload(rawText){
  let obj;
  try{
    obj=JSON.parse(String(rawText||''));
  }catch(_){
    throw new Error(t('backup.invalidJson'));
  }
  if(!obj||typeof obj!=='object'||Array.isArray(obj)){
    throw new Error(t('backup.invalidObj'));
  }

  const hasSnapshot=obj.storage&&typeof obj.storage==='object'&&!Array.isArray(obj.storage);
  const hasSettings=obj.settings&&typeof obj.settings==='object'&&!Array.isArray(obj.settings);
  const hasAudio=obj.audio&&typeof obj.audio==='object'&&!Array.isArray(obj.audio);
  const hasHist=Array.isArray(obj.history);
  const hasExt=Array.isArray(obj.externalActivities);
  const hasAch=Boolean(obj.achievementsUnlocked&&typeof obj.achievementsUnlocked==='object'&&!Array.isArray(obj.achievementsUnlocked));
  const hasDesign=obj.design&&typeof obj.design==='object'&&!Array.isArray(obj.design);
  const hasSnd=typeof obj.startSound==='string'||typeof obj.finalSound==='string';
  const hasGam=obj.gamification&&typeof obj.gamification==='object'&&!Array.isArray(obj.gamification);
  const hasHaptics=typeof obj.haptics==='boolean';
  const bareRoot=(!hasSnapshot&&!hasSettings&&!hasAudio&&!obj.workouts&&!hasHist&&!hasExt&&!hasAch&&!hasGam&&!hasDesign&&!hasSnd&&!hasHaptics);
  const src=(obj.workouts&&typeof obj.workouts==='object'&&!Array.isArray(obj.workouts))
    ?obj.workouts
    :(bareRoot&&Object.values(obj).some(v=>v&&typeof v==='object'&&!Array.isArray(v)&&v.mode)?obj:null);

  if(!hasSnapshot&&!hasSettings&&!hasAudio&&!src&&!hasHist&&!hasExt&&!hasAch&&!hasDesign&&!hasSnd&&!hasGam&&!hasHaptics){
    throw new Error(t('backup.invalidData'));
  }

  let validEntries=[];
  if(hasSnapshot){
    for(const [k,v] of Object.entries(obj.storage)){
      if(!isAppStorageKey(k)||v===null||v===undefined)continue;
      validEntries.push([k,v]);
    }
    if(!validEntries.length)throw new Error(t('backup.invalidEmpty'));
  }

  return {obj,hasSnapshot,hasSettings,hasAudio,src,hasHist,hasExt,hasAch,hasDesign,hasSnd,hasGam,hasHaptics,validEntries};
}

export function formatBackupDate(rawIso){
  if(!rawIso||typeof rawIso!=='string')return null;
  const d=new Date(rawIso);
  if(Number.isNaN(d.getTime()))return null;
  try{
    return d.toLocaleString(EmomI18n.getDateLocale(),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  }catch(_){
    return rawIso.slice(0,16).replace('T',' ');
  }
}

export function extractBackupPreview(parsed,fileName){
  const {obj,hasSnapshot,hasSettings,hasAudio,src,hasHist,hasExt,hasDesign,hasGam,validEntries}=parsed;
  const entryMap=hasSnapshot?new Map(validEntries):null;
  const readJson=k=>{
    if(!entryMap||!entryMap.has(k))return null;
    const raw=entryMap.get(k);
    try{return typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return null;}
  };

  const verRaw=typeof obj.appVersion==='string'?obj.appVersion:(typeof obj.version==='string'?obj.version:null);
  const rawSchema=obj.schemaVersion;
  const schemaNum=(rawSchema!==null&&rawSchema!==undefined&&rawSchema!==''&&Number.isFinite(Number(rawSchema))&&Math.floor(Number(rawSchema))>0)
    ?Math.floor(Number(rawSchema))
    :null;
  const exportedLabel=formatBackupDate(obj.exportDate||obj.exportedAt)
    ||(hasSnapshot
      ?(schemaNum?t('backup.snapshotSchema',{v:schemaNum}):t('backup.snapshot'))
      :t('backup.older'));
  const versionTxt=verRaw?(schemaNum?`v${verRaw} · Schema v${schemaNum}`:`v${verRaw}`):(schemaNum?`Schema v${schemaNum}`:null);

  const gamObj=hasSnapshot?(readJson(GamificationEngine.STORAGE_KEY)||(hasGam?obj.gamification:null)):(hasGam?obj.gamification:null);
  let xpTxt=null,streakTxt=null;
  if(gamObj&&typeof gamObj==='object'&&!Array.isArray(gamObj)){
    const totalXp=Number.isFinite(Number(gamObj.totalXp))?Math.max(0,Math.floor(Number(gamObj.totalXp))):null;
    let level=Number.isFinite(Number(gamObj.level))?Math.max(1,Math.floor(Number(gamObj.level))):null;
    if(level===null&&totalXp!==null&&typeof GamificationEngine.levelFromXp==='function'){
      try{level=GamificationEngine.levelFromXp(totalXp).level;}catch(_){}
    }
    const locNum=EmomI18n.getDateLocale();
    if(totalXp!==null&&level!==null)xpTxt=`${totalXp.toLocaleString(locNum)} XP · ${t('gam.level')} ${level}`;
    else if(totalXp!==null)xpTxt=`${totalXp.toLocaleString(locNum)} XP`;
    else if(level!==null)xpTxt=`${t('gam.level')} ${level}`;

    const stObj=gamObj.streak&&typeof gamObj.streak==='object'?gamObj.streak:null;
    const curStreak=stObj&&Number.isFinite(Number(stObj.current))?Math.max(0,Math.floor(Number(stObj.current))):null;
    if(curStreak!==null)streakTxt=tp('unit.day',curStreak);
  }

  let workoutCount=null;
  const wObj=hasSnapshot?readJson('cal-workouts'):src;
  if(wObj&&typeof wObj==='object'&&!Array.isArray(wObj)){
    let wc=0;
    for(const [wk,wv] of Object.entries(wObj)){
      if(wk==='__proto__'||wk==='constructor'||wk==='prototype')continue;
      if(wv&&typeof wv==='object'&&wv.mode)wc++;
    }
    workoutCount=wc;
  }

  let histCount=null;
  const hArr=hasSnapshot?readJson(HISTORY_KEY):(hasHist?obj.history:null);
  if(Array.isArray(hArr)){
    histCount=hArr.filter(h=>h&&typeof h==='object'&&h.dateISO).length;
  }
  let extCount=null;
  const eArr=hasSnapshot?(readJson(EXT_ACT_KEY)||(hasExt?obj.externalActivities:null)):(hasExt?obj.externalActivities:null);
  if(Array.isArray(eArr)){
    extCount=eArr.map(sanitizeExternalActivity).filter(Boolean).length;
  }

  const snapCfg=hasSnapshot?readJson('cal-timer2'):null;
  const snapLayoutRaw=entryMap&&entryMap.has(TIMER_LAYOUT_KEY)?String(entryMap.get(TIMER_LAYOUT_KEY)||'').trim():'';
  const dObj=snapCfg||(hasSettings?obj.settings:(hasDesign?obj.design:null));
  let themeLabel=null,accColor=null,layoutLabel=null,langLabel=null;
  if(dObj&&typeof dObj==='object'&&!Array.isArray(dObj)){
    const themeMap={'obsidian-violet':t('theme.obsidian-violet'),'original-purple':t('theme.obsidian-violet'),carbon:t('theme.carbon'),ice:t('theme.ice'),amber:t('theme.amber'),acid:t('theme.acid'),dark:t('theme.obsidian-violet'),light:t('theme.light'),auto:t('theme.auto')};
    const rawTh=typeof dObj.theme==='string'?dObj.theme.trim().toLowerCase():'';
    if(rawTh&&themeMap[rawTh])themeLabel=themeMap[rawTh];
    if(typeof dObj.acc==='string'&&/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(dObj.acc.trim())){
      accColor=dObj.acc.trim().toLowerCase();
    }
    const rawLang=(typeof dObj.lang==='string'&&dObj.lang.trim())
      ?dObj.lang.trim()
      :(hasDesign&&typeof obj.design.lang==='string'&&obj.design.lang.trim()?obj.design.lang.trim():'');
    if(rawLang)langLabel=langDisplayName(rawLang);
  }
  const rawLayCandidate=snapLayoutRaw&&LAYOUTS.some(l=>l[0]===snapLayoutRaw.toLowerCase())
    ?snapLayoutRaw
    :(dObj&&typeof dObj.layout==='string'&&dObj.layout.trim()
      ?dObj.layout
      :(hasDesign&&typeof obj.design.layout==='string'&&obj.design.layout.trim()
        ?obj.design.layout
        :(snapLayoutRaw||'')));
  if(rawLayCandidate){
    const rawLay=rawLayCandidate.trim().toLowerCase();
    const normLay=normalizeTimerLayoutId(rawLay,DEF().layout);
    const layName=t('layout.'+normLay)||normLay;
    layoutLabel=(rawLay!==normLay)?t('backup.fallback',{name:layName,raw:rawLayCandidate.trim()}):layName;
  }

  let audioTxt=null;
  if(snapCfg||hasSettings||hasAudio){
    let previewCfg=Object.assign({},DEF(),snapCfg||{});
    if(hasSettings)previewCfg=Object.assign(previewCfg,obj.settings);
    if(hasAudio)previewCfg=mergeAudioOverlay(previewCfg,obj.audio);
    const cleanA=sanitizeCfgBackup(previewCfg);
    audioTxt=t('backup.audioSummary',{vol:Math.round(cleanA.vol*100),sig:Math.round(cleanA.signalVol*100),cd:Math.round(cleanA.cdLevel*100)});
  }

  return {
    fileName:String(fileName||'backup.json'),
    exportedLabel,
    versionTxt,
    xpTxt,
    streakTxt,
    workoutCount,
    histCount,
    extCount,
    themeLabel,
    accColor,
    layoutLabel,
    langLabel,
    audioTxt,
    keyCount:hasSnapshot?validEntries.length:null
  };
}


export function syncBackupUiControls(){
  applyTheme();
  render();
  wRender();
  GamificationEngine.renderStatusBar();
  GamificationEngine.renderAthleteCard();
  renderHistoryCount();
  renderCalendarSummarySub();
  renderAchievementsCard();
  renderBackupReminder();
  if(!$('#v-set').hidden)renderSet();
  const pairs=[
    ['svol',Math.round((state.cfg.vol==null?1:state.cfg.vol)*100)],
    ['ssigvol',Math.round(clampSignalVol(state.cfg.signalVol)*100)],
    ['scdlvl',Math.round(clampCdLevel(state.cfg.cdLevel)*100)]
  ];
  for(const [id,val] of pairs){
    const sl=$('#'+id),vl=$('#'+id+'-v');
    if(sl){sl.value=String(val);sl.setAttribute('aria-valuetext',val+' %');}
    if(vl)vl.textContent=val+' %';
  }
}

export function applyBackupPayload(parsed){
  try{
    const {obj,hasSnapshot,hasSettings,hasAudio,src,hasHist,hasExt,hasAch,hasDesign,hasGam,hasHaptics,validEntries}=parsed;
    let restoredKeys=0;
    let count=0,histCount=0,extCount=0,gamImported=false,designApplied=false,audioApplied=false;

    if(hasSnapshot){
      try{
        for(const k of listAppStorageKeys()){
          localStorage.removeItem(k);
        }
      }catch(err){}

      let rawCfgFromSnapshot=null;
      let rawLayoutFromSnapshot='';
      let parsedGamFromSnapshot=null;
      let snapshotHadExt=false,snapshotHadAch=false;
      for(const [k,v] of validEntries){
        const rawStr=typeof v==='string'?v:JSON.stringify(v);
        try{
          if(k==='cal-timer2'){
            rawCfgFromSnapshot=JSON.parse(rawStr);
          }else if(k===TIMER_LAYOUT_KEY){
            rawLayoutFromSnapshot=rawStr;
          }else if(k==='cal-workouts'){
            const rawW=JSON.parse(rawStr);
            const nextW={};
            if(rawW&&typeof rawW==='object'&&!Array.isArray(rawW)){
              for(const [wk,wv] of Object.entries(rawW)){
                if(wk==='__proto__'||wk==='constructor'||wk==='prototype')continue;
                if(wv&&typeof wv==='object'&&wv.mode){
                  nextW[wk]=sanitizeWorkoutBackupItem(wv);
                  count++;
                }
              }
            }
            state.W=nextW;
            localStorage.setItem(k,JSON.stringify(nextW));
          }else if(k===HISTORY_KEY){
            const rawH=JSON.parse(rawStr);
            const nextH=Array.isArray(rawH)
              ?rawH.filter(h=>h&&typeof h==='object'&&h.dateISO).map(sanitizeHistoryBackupEntry).sort((a,b)=>new Date(b.dateISO)-new Date(a.dateISO))
              :[];
            histCount=nextH.length;
            localStorage.setItem(k,JSON.stringify(nextH));
          }else if(k===EXT_ACT_KEY){
            const rawE=JSON.parse(rawStr);
            const nextE=Array.isArray(rawE)?rawE.map(sanitizeExternalActivity).filter(Boolean):[];
            saveExternalActivities(nextE);
            extCount=nextE.length;
            snapshotHadExt=true;
          }else if(k===ACH_UNLOCKED_KEY){
            saveAchievementsState(JSON.parse(rawStr));
            snapshotHadAch=true;
          }else if(k===GamificationEngine.STORAGE_KEY){
            parsedGamFromSnapshot=JSON.parse(rawStr);
          }else{
            localStorage.setItem(k,rawStr);
          }
          restoredKeys++;
        }catch(err){
          localStorage.setItem(k,rawStr);
          restoredKeys++;
        }
      }
      if(!snapshotHadExt&&hasExt){
        const nextE=obj.externalActivities.map(sanitizeExternalActivity).filter(Boolean);
        saveExternalActivities(nextE);
        extCount=nextE.length;
      }
      if(!snapshotHadAch&&hasAch){
        saveAchievementsState(obj.achievementsUnlocked);
      }

      let mergedCfg=Object.assign({},DEF());
      if(rawCfgFromSnapshot&&typeof rawCfgFromSnapshot==='object'&&!Array.isArray(rawCfgFromSnapshot)){
        mergedCfg=Object.assign(mergedCfg,rawCfgFromSnapshot,{pc:Object.assign({},mergedCfg.pc,rawCfgFromSnapshot.pc)});
        designApplied=true;audioApplied=true;
      }
      if(hasSettings){
        const baseForSettings=rawCfgFromSnapshot?mergedCfg:Object.assign(mergedCfg,obj.settings,{pc:Object.assign({},mergedCfg.pc,obj.settings.pc)});
        if(!rawCfgFromSnapshot){mergedCfg=baseForSettings;designApplied=true;audioApplied=true;}
        else{
          for(const k of ['signalVol','phaseSplit','roundRestCue','roundCountCue','cdLevel','voiceDucking','audioPunch','showCues','showPacingSector','wakelock','layout','font','num','theme','acc','intro','mode','prep','lang']){
            if((rawCfgFromSnapshot[k]===undefined||mergedCfg[k]===undefined)&&obj.settings[k]!==undefined)mergedCfg[k]=obj.settings[k];
          }
        }
      }
      if(hasAudio){
        if(!rawCfgFromSnapshot&&!hasSettings){
          mergedCfg=mergeAudioOverlay(mergedCfg,obj.audio);
        }else{
          const overlaid=mergeAudioOverlay(mergedCfg,obj.audio);
          for(const k of ['beep','tick','vol','signalVol','startSnd','finalSnd','phaseSplit','roundRestCue','roundCountCue','cdLevel','voiceDucking','audioPunch']){
            if(mergedCfg[k]===undefined&&overlaid[k]!==undefined)mergedCfg[k]=overlaid[k];
          }
        }
        audioApplied=true;
      }
      if(hasDesign&&!rawCfgFromSnapshot&&!hasSettings){
        mergedCfg=Object.assign(mergedCfg,obj.design,{pc:Object.assign({},mergedCfg.pc,obj.design.pc)});
        designApplied=true;
      }
      const normSnapLay=typeof rawLayoutFromSnapshot==='string'?rawLayoutFromSnapshot.trim().toLowerCase():'';
      if(normSnapLay&&LAYOUTS.some(l=>l[0]===normSnapLay)){
        mergedCfg.layout=normSnapLay;
      }
      state.cfg=sanitizeCfgBackup(mergedCfg);
      localStorage.setItem('cal-timer2',JSON.stringify(state.cfg));
      try{
        localStorage.setItem(TIMER_LAYOUT_KEY,state.cfg.layout);
        localStorage.setItem(START_SND_KEY,state.cfg.startSnd);
        localStorage.setItem(FINAL_SND_KEY,state.cfg.finalSnd);
      }catch(err){}

      if(parsedGamFromSnapshot){
        GamificationEngine.replaceState(parsedGamFromSnapshot);
        gamImported=true;
      }else if(hasGam){
        GamificationEngine.replaceState(obj.gamification);
        gamImported=true;
      }else if(hasHist||hasExt){
        GamificationEngine.importState(null,loadHistory());
        gamImported=true;
      }
      if(extCount>0)GamificationEngine.recalculateStreakFromSources();

      try{
        localStorage.setItem('cal-v0113-ui','1');
        localStorage.setItem('cal-v092-emom','1');
        localStorage.setItem('cal-v094-phasesplit','1');
        localStorage.setItem('cal-v095-pacingsector','1');
        localStorage.setItem('cal-v096-theme-default','1');
        localStorage.setItem('cal-v097-obsidian-theme','1');
        localStorage.setItem(VOICE_MIGRATION_KEY,'1');
        localStorage.setItem(VOICE_GENDER_MIGRATION_KEY,'1');
        localStorage.setItem(PRESETS_KEY,'1');
      }catch(err){}

      const hapVal=localStorage.getItem('emom_haptics');
      if(hapVal!==null)HapticEngine.setEnabled(hapVal!=='false'&&hapVal!=='0',true);
    }else{
      if(src){
        for(const [k,v] of Object.entries(src)){
          if(k==='__proto__'||k==='constructor'||k==='prototype')continue;
          if(v&&typeof v==='object'&&v.mode){
            state.W[k]=sanitizeWorkoutBackupItem(v);
            count++;
          }
        }
      }
      let nextCfg=Object.assign({},DEF(),state.cfg,{pc:Object.assign({},DEF().pc,state.cfg.pc)});
      if(hasSettings){
        nextCfg=Object.assign(nextCfg,obj.settings,{pc:Object.assign({},nextCfg.pc,obj.settings.pc)});
        designApplied=true;audioApplied=true;
      }
      if(hasAudio){
        nextCfg=mergeAudioOverlay(nextCfg,obj.audio);
        audioApplied=true;
      }
      if(hasDesign){
        nextCfg=Object.assign(nextCfg,obj.design,{pc:Object.assign({},nextCfg.pc,obj.design.pc)});
        designApplied=true;
      }
      if(obj.startSound&&START_SOUNDS.some(t=>t[0]===obj.startSound)){
        nextCfg.startSnd=obj.startSound;audioApplied=true;
      }
      if(obj.finalSound&&FINAL_SOUNDS.some(t=>t[0]===obj.finalSound)){
        nextCfg.finalSnd=obj.finalSound;audioApplied=true;
      }
      state.cfg=sanitizeCfgBackup(nextCfg);
      if(Array.isArray(obj.customEx)){
        for(const ex of obj.customEx){
          const t=String(ex||'').trim();
          if(t&&!state.cfg.customEx.some(x=>x.toLowerCase()===t.toLowerCase()))state.cfg.customEx.push(t);
        }
      }
      try{
        localStorage.setItem(TIMER_LAYOUT_KEY,state.cfg.layout);
        localStorage.setItem(START_SND_KEY,state.cfg.startSnd);
        localStorage.setItem(FINAL_SND_KEY,state.cfg.finalSnd);
      }catch(err){}
      if(hasHaptics)HapticEngine.setEnabled(obj.haptics,true);
      if(hasHist){
        const cur=loadHistory();
        const seenIds=new Set(cur.map(x=>x.id).filter(Boolean));
        const seenKeys=new Set(cur.map(x=>(x.dateISO||'')+'|'+(x.title||'')));
        for(const h of obj.history){
          if(!h||typeof h!=='object'||!h.dateISO)continue;
          const hk=(h.dateISO||'')+'|'+(h.title||'');
          if((h.id&&seenIds.has(h.id))||seenKeys.has(hk))continue;
          const entry=sanitizeHistoryBackupEntry(h);
          cur.push(entry);
          seenIds.add(entry.id);
          seenKeys.add(hk);
          histCount++;
        }
        if(histCount)saveHistory(cur.sort((a,b)=>new Date(b.dateISO)-new Date(a.dateISO)));
      }
      if(hasExt){
        const curE=loadExternalActivities();
        const seenEIds=new Set(curE.map(x=>x.id).filter(Boolean));
        const seenEKeys=new Set(curE.map(x=>`${x.date}|${x.type}|${x.durationMin}|${x.note}`));
        for(const rawItem of obj.externalActivities){
          const entry=sanitizeExternalActivity(rawItem);
          if(!entry)continue;
          const ek=`${entry.date}|${entry.type}|${entry.durationMin}|${entry.note}`;
          if(seenEIds.has(entry.id)||seenEKeys.has(ek))continue;
          curE.push(entry);
          seenEIds.add(entry.id);
          seenEKeys.add(ek);
          extCount++;
        }
        if(extCount)saveExternalActivities(curE);
      }
      if(hasGam||hasHist||extCount){
        const allHist=loadHistory();
        const st=GamificationEngine.importState(hasGam?obj.gamification:null,allHist);
        if(st)gamImported=true;
        if(extCount>0||loadExternalActivities().length>0)GamificationEngine.recalculateStreakFromSources();
      }
      if(hasAch){
        const curAch=loadAchievementsState();
        const incAch=sanitizeAchievementsState(obj.achievementsUnlocked);
        saveAchievementsState({
          unlocked:Object.assign({},curAch.unlocked,incAch.unlocked),
          seen:Object.assign({},curAch.seen,incAch.seen),
          challenges:Object.assign({},curAch.challenges,incAch.challenges)
        });
      }
      save();
      saveW();
    }

    reconcileAchievementsWithHistory({awardBonus:false});
    markBackupSynced();
    syncBackupUiControls();
    triggerHaptic('success');

    const parts=[
      count?tp('unit.workout',count):'',
      histCount?tp('unit.entry',histCount):'',
      extCount?tp('unit.extActivity',extCount):'',
      gamImported?'XP & Streak':'',
      audioApplied?t('backup.partAudio'):'',
      designApplied?t('backup.partDesign'):''
    ].filter(Boolean).join(', ');
    const summaryMsg=hasSnapshot
      ?t('backup.restoredSnap',{n:restoredKeys})
      :(parts?t('backup.restoredParts',{parts}):t('backup.restored'));
    toast(summaryMsg||t('backup.restored'),1800);
    setTimeout(()=>{try{location.reload();}catch(err){}},650);
  }catch(err){
    toast(t('backup.restoreFail'),3200);
  }
}

export { BACKUP_SCHEMA_VERSION, KNOWN_APP_STORAGE_KEYS, REMOVED_TIMER_LAYOUT_IDS, normalizeTimerLayoutId, BACKUP_LAST_AT_KEY, BACKUP_CHANGES_KEY, BACKUP_REMINDER_DAYS, BACKUP_REMINDER_MIN_CHANGES, isAppStorageKey, cleanHexColor };
