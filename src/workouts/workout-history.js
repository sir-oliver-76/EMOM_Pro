/**
 * Workout history log, external activities CRUD, and workout detail/restart helpers.
 */
import { state } from "../core/state.js";
import { $, esc, toLocalDayKey } from "../core/utils.js";
import { HISTORY_KEY, EXT_ACT_KEY, EXT_TYPES, DEF, t, modeLabel, exNameLabel, extTypeLabel } from "../data/defaults.js";
import { bumpUnsavedBackupChanges } from "../core/storage.js";
import { GamificationEngine } from "../gamification/challenges.js";
import { reconcileAchievementsWithHistory, evaluateAchievementsAndChallenges } from "../gamification/achievements.js";
import { renderAchievementsCard } from "../ui/modals/achievements-modal.js";
import { renderHistoryCount, closeWorkoutDetailModal } from "../ui/modals/history-modal.js";
import { renderCalendarSummarySub } from "../ui/modals/calendar-modal.js";
import { showView } from "../app/navigation.js";
import { render } from "../ui/screens/train-screen.js";
import { startWorkout } from "../timer/timer-engine.js";
import { toast } from "../ui/components/toast.js";
import { triggerHaptic } from "../audio/haptics.js";
import { renderBackupReminder } from "../ui/modals/backup-modal.js";
import { renderCalendarModal } from "../ui/modals/calendar-modal.js";
import { unlockAudio } from "../audio/audio-manager.js";
import { sanitizeWorkoutBackupItem } from "../core/storage.js";
import { fmt } from "../core/utils.js";
import { tp, save, names } from "../data/defaults.js";
import { MODES } from "../data/defaults.js";

export function loadHistory(){
  try{
    const arr=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]');
    if(!Array.isArray(arr))return [];
    return arr.filter(x=>x&&typeof x==='object'&&x.dateISO).sort((a,b)=>new Date(b.dateISO)-new Date(a.dateISO));
  }catch(e){return [];}
}
export function saveHistory(list){
  try{localStorage.setItem(HISTORY_KEY,JSON.stringify(list));}catch(e){}
  renderHistoryCount();
}
export function appendHistory(entry){
  const list=loadHistory();
  list.unshift(entry);
  saveHistory(list);
  if(!state._workoutFinishBumpLock)bumpUnsavedBackupChanges(1);
}
export function sanitizeExternalActivity(raw){
  if(!raw||typeof raw!=='object')return null;
  const date=toLocalDayKey(raw.date||raw.dateISO||'');
  if(!date)return null;
  const dur=Math.round(Number(raw.durationMin));
  if(!Number.isFinite(dur)||dur<1)return null;
  const type=String(raw.type||'').trim().slice(0,60)||'Sonstiges';
  const note=String(raw.note||'').trim().slice(0,160);
  const id=String(raw.id||(Date.now()+'-'+Math.random().toString(36).slice(2,7)));
  return {id,date,type,durationMin:Math.min(1440,dur),note};
}
export function loadExternalActivities(){
  try{
    const arr=JSON.parse(localStorage.getItem(EXT_ACT_KEY)||'[]');
    if(!Array.isArray(arr))return [];
    return arr.map(sanitizeExternalActivity).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  }catch(e){return [];}
}
export function saveExternalActivities(list){
  try{
    const clean=(Array.isArray(list)?list:[]).map(sanitizeExternalActivity).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
    localStorage.setItem(EXT_ACT_KEY,JSON.stringify(clean));
  }catch(e){}
  renderCalendarSummarySub();
}
export function syncExternalActivityImpact(){
  GamificationEngine.recalculateStreakFromSources();
  GamificationEngine.renderStatusBar();
  GamificationEngine.renderAthleteCard();
  renderCalendarSummarySub();
  reconcileAchievementsWithHistory({awardBonus:false});
  renderAchievementsCard();
  renderBackupReminder();
  const cm=$('#cal-modal');
  if(cm&&!cm.hidden)renderCalendarModal();
}
export function findHistoryEntry(id,dateISO,title){
  const list=loadHistory();
  if(id){
    const byId=list.find(h=>h&&String(h.id||'')===String(id));
    if(byId)return byId;
  }
  if(dateISO){
    const byDateTitle=list.find(h=>h&&h.dateISO===dateISO&&(!title||String(h.title||'')===title));
    if(byDateTitle)return byDateTitle;
    const byDate=list.find(h=>h&&h.dateISO===dateISO);
    if(byDate)return byDate;
  }
  return null;
}
export function buildWorkoutRestartConfig(item){
  const def=DEF();
  const md=Object.prototype.hasOwnProperty.call(MODES,item&&item.mode)?String(item.mode):'emom';
  if(item&&item.timerConfig&&typeof item.timerConfig==='object'){
    return sanitizeWorkoutBackupItem(item.timerConfig);
  }
  if(item&&item.title&&state.W[item.title]&&typeof state.W[item.title]==='object'){
    return sanitizeWorkoutBackupItem(state.W[item.title]);
  }
  const exFromItem=Array.isArray(item&&item.exercises)&&item.exercises.length
    ?item.exercises.map(x=>String((x&&x.name)||'').trim()).filter(Boolean)
    :(md==='rest'?[]:names());
  const roundsVal=Math.max(1,Math.min(20,Math.round(Number(item&&item.rounds)||def[md]?.d||3)));
  const targetSec=Math.max(10,Math.round(Number(item&&item.plannedSec)||Number(item&&item.durationSec)||60));
  const outCfg=sanitizeWorkoutBackupItem({
    mode:md,
    ex:exFromItem,
    emom:Object.assign({},def.emom),
    tab:Object.assign({},def.tab),
    amrap:Object.assign({},def.amrap),
    rest:Object.assign({},def.rest)
  });
  if(md==='amrap'){
    outCfg.amrap.m=Math.max(1,Math.min(60,Math.round(targetSec/60)||def.amrap.m));
  }else if(md==='rest'){
    outCfg.rest.s=Math.max(10,Math.min(600,Math.round(targetSec/10)*10||def.rest.s));
  }else if(md==='emom'){
    const exCnt=Math.max(1,outCfg.ex.length||1);
    const perSlot=Math.max(10,Math.min(300,Math.round((targetSec/(roundsVal*exCnt))/5)*5||def.emom.iv));
    outCfg.emom.d=roundsVal;
    outCfg.emom.iv=perSlot;
  }else if(md==='tab'){
    const exCnt=Math.max(1,outCfg.ex.length||1);
    const perSlot=Math.max(5,Math.min(300,Math.round((targetSec/(roundsVal*exCnt))/5)*5||def.tab.w));
    outCfg.tab.d=roundsVal;
    outCfg.tab.w=perSlot;
  }
  return outCfg;
}
export function resolveWorkoutDetailExercises(item){
  const md=Object.prototype.hasOwnProperty.call(MODES,item&&item.mode)?String(item.mode):'emom';
  const tc=item&&item.timerConfig&&typeof item.timerConfig==='object'
    ?sanitizeWorkoutBackupItem(item.timerConfig)
    :(item&&item.title&&state.W[item.title]?sanitizeWorkoutBackupItem(state.W[item.title]):null);
  const r=Math.max(1,Math.round(Number(item&&item.rounds)||1));
  const statsMap=new Map();
  if(Array.isArray(item&&item.exercises)){
    item.exercises.forEach(x=>{
      if(x&&x.name){
        const k=String(x.name).trim();
        if(!statsMap.has(k))statsMap.set(k,{totalWorkSeconds:Math.max(0,Number(x.totalWorkSeconds)||0),sets:Math.max(1,Number(x.sets)||1)});
      }
    });
  }
  if(tc&&Array.isArray(tc.ex)&&tc.ex.length){
    return tc.ex.map(name=>{
      const st=statsMap.get(name);
      let detail='';
      if(md==='emom'){
        const dCnt=tc.emom.d||r;
        const dTxt=tp('unit.round',dCnt);
        detail=tc.emom.re>0?t('wdet.emomDetailRest',{d:dTxt,s:tc.emom.iv,re:tc.emom.re}):t('wdet.emomDetail',{d:dTxt,s:tc.emom.iv});
      }else if(md==='tab'){
        const dCnt=tc.tab.d||r;
        const dTxt=tp('unit.round',dCnt);
        detail=tc.tab.re>0?t('wdet.tabDetailRest',{d:dTxt,s:tc.tab.w,re:tc.tab.re}):t('wdet.tabDetail',{d:dTxt,s:tc.tab.w});
      }else if(md==='amrap'){
        detail=t('wdet.amrapDetail',{r:tp('unit.amrapRound',r),m:tc.amrap.m});
      }else if(st){
        detail=tp('wdet.sets',st.sets);
      }
      return {name,detail};
    });
  }
  if(Array.isArray(item&&item.exercises)&&item.exercises.length){
    return item.exercises.filter(x=>x&&x.name).map(x=>{
      const nm=String(x.name).trim();
      const sets=Math.max(1,Math.round(Number(x.sets)||1));
      const sec=Math.max(0,Math.round(Number(x.totalWorkSeconds)||0));
      const unitTxt=md==='amrap'?tp('unit.amrapRound',sets):tp('unit.round',sets);
      const secTxt=sec>0?(sets>1?t('wdet.approxSet',{s:Math.round(sec/sets)}):t('wdet.totalMin',{t:fmt(sec)})):'';
      return {name:nm,detail:`${unitTxt}${secTxt}`};
    });
  }
  return [];
}
export function restartWorkoutFromDetail(item){
  if(!item)return;
  unlockAudio();
  triggerHaptic('medium');
  const nextCfg=buildWorkoutRestartConfig(item);
  const def=DEF();
  state.cfg.mode=nextCfg.mode;
  if(nextCfg.mode!=='rest'&&nextCfg.ex.length)state.cfg.ex=nextCfg.ex.slice();
  for(const k of ['emom','tab','amrap','rest']){
    state.cfg[k]=Object.assign({},def[k],nextCfg[k]);
  }
  const fallbackTitles=['EMOM Training','Intervall-Training','AMRAP Zirkel','Pausen-Timer'];
  state.activeWorkoutName=(item.title&&!fallbackTitles.includes(item.title))?item.title:'';
  state.activeGenMix=null;
  save();
  const wm=$('#wdet-modal'),hm=$('#hist-modal'),cm=$('#cal-modal');
  state.activeWorkoutDetailEntry=null;
  if(wm)wm.hidden=true;
  if(hm)hm.hidden=true;
  if(cm)cm.hidden=true;
  render();
  showView('train');
  startWorkout();
}
export function computeWorkoutExercises(phases,mode,amrapRounds){
  if(mode==='rest')return [];
  const map=new Map();
  const addEx=(name,sec,sets)=>{
    const nm=String(name||'').trim();
    if(!nm||sec<=0)return;
    const prev=map.get(nm)||{name:nm,totalWorkSeconds:0,sets:0};
    prev.totalWorkSeconds+=Math.round(sec);
    prev.sets+=Math.max(1,Number(sets)||1);
    map.set(nm,prev);
  };
  if(mode==='amrap'){
    const exList=names();
    const workSec=(phases||[]).filter(p=>p.t==='work').reduce((a,p)=>a+(Number(p.d)||0),0);
    if(exList.length&&workSec>0){
      const perEx=Math.round(workSec/exList.length);
      const rCnt=Math.max(1,Number(amrapRounds)||1);
      exList.forEach(nm=>addEx(nm,perEx,rCnt));
    }
    return [...map.values()];
  }
  for(const p of (phases||[])){
    if(p.t==='work'&&p.ex)addEx(p.ex,Number(p.d)||0,1);
  }
  return [...map.values()];
}
export function getEntryExercises(item){
  if(Array.isArray(item.exercises)&&item.exercises.length){
    return item.exercises.filter(x=>x&&x.name).map(x=>({
      name:String(x.name).trim(),
      totalWorkSeconds:Math.max(0,Number(x.totalWorkSeconds)||0),
      sets:Math.max(1,Number(x.sets)||1)
    }));
  }
  if(item.mode!=='rest'){
    const preset=item.title&&state.W[item.title];
    if(preset&&Array.isArray(preset.ex)&&preset.ex.length){
      const exList=preset.ex.map(x=>String(x||'').trim()).filter(Boolean);
      const dur=Math.max(0,Number(item.durationSec)||0);
      if(exList.length&&dur>0){
        const perEx=Math.round(dur/exList.length);
        const sets=Math.max(1,Number(item.rounds)||1);
        return exList.map(name=>({name,totalWorkSeconds:perEx,sets}));
      }
    }
  }
  return [];
}
