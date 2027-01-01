/**
 * Saved workout CRUD, library card rendering, and quick-load/delete handlers.
 */
import { state } from "../core/state.js";
import { $, esc, fmtRunTot } from "../core/utils.js";
import { DEF, t, modeLabel, exNameLabel, presetDisplayTitle } from "../data/defaults.js";
import { build } from "../timer/mixed-workout.js";
import { startWorkout } from "../timer/timer-engine.js";
import { GamificationEngine } from "../gamification/challenges.js";
import { resolvePresetKey, getPresetDisplayMeta, PRESET_MIX_PLANS, ensurePresetWorkouts } from "./workout-library.js";
import { loadHistory } from "./workout-history.js";
import { renderHistoryCount } from "../ui/modals/history-modal.js";
import { renderCalendarSummarySub } from "../ui/modals/calendar-modal.js";
import { showView } from "../app/navigation.js";
import { render } from "../ui/screens/train-screen.js";
import { toast } from "../ui/components/toast.js";
import { triggerHaptic } from "../audio/haptics.js";
import { getSymbolSvg } from "../ui/components/icons.js";
import { getTrainingDurationSec } from "../timer/timer-display.js";
import { fmt } from "../core/utils.js";
import { tp, names } from "../data/defaults.js";
import { ICONS } from "../ui/components/icons.js";

try{
  const parsedW=JSON.parse(localStorage.getItem('cal-workouts')||'{}');
  state.W=(parsedW&&typeof parsedW==='object'&&!Array.isArray(parsedW))?parsedW:{};
}catch(e){state.W={};}
export const saveW=()=>{try{localStorage.setItem('cal-workouts',JSON.stringify(state.W));}catch(e){}};
export function wCardData(w,name){
  const safeW=(w&&typeof w==='object'&&!Array.isArray(w))?w:{mode:'emom',ex:[]};
  const keep=state.cfg,keepMix=state.activeGenMix;let totalSec=0,ex=[],xp=0;
  try{
    const cw=JSON.parse(JSON.stringify(safeW));
    state.cfg=Object.assign({},keep,cw,{prep:0});
    for(const k of ['emom','tab','amrap','rest'])state.cfg[k]=Object.assign(DEF()[k],cw[k]);
    const canon=resolvePresetKey(name);
    state.activeGenMix=(canon&&PRESET_MIX_PLANS[canon])?PRESET_MIX_PLANS[canon]:null;
    const phW=build();
    totalSec=getTrainingDurationSec(phW);
    ex=names();
    xp=GamificationEngine.estimateWorkoutXp({mode:state.cfg.mode||'emom',phases:phW,totalSec,config:state.cfg}).totalEarned;
  }catch(e){}
  state.cfg=keep;state.activeGenMix=keepMix;
  const m=safeW.mode||'emom';
  const pMeta=getPresetDisplayMeta(name);
  const modeLbl=pMeta?pMeta.label:(modeLabel(m)||'EMOM');
  let pill='';
  if(m==='emom'||m==='tab'){
    const d=(safeW[m]&&safeW[m].d)||1;
    pill=tp('unit.round',d);
  }else if(m==='amrap'){
    const mins=(safeW.amrap&&safeW.amrap.m)||12;
    pill=`${mins} ${t('common.min')}`;
  }else{
    const sec=(safeW.rest&&safeW.rest.s)||60;
    pill=`${sec} ${t('common.secShort')} ${modeLabel('rest')}`;
  }
  return {
    meta:`${modeLbl} · ${fmt(totalSec)} ${t('common.min')}`,
    focusTxt:pMeta?pMeta.focus:'',
    exTxt:ex.length?ex.map(exNameLabel).join(' · '):(m==='rest'?t('work.restTimerSub'):''),
    pill,
    xp
  };
}
export function wRender(){
  const listEl=$('#wlist');
  if(!listEl)return;
  if(!state.W||typeof state.W!=='object'||Array.isArray(state.W))state.W={};
  const ks=Object.keys(state.W).filter(n=>state.W[n]&&typeof state.W[n]==='object'&&!Array.isArray(state.W[n]));
  const cnt=$('#wcount');
  if(cnt)cnt.textContent=tp('unit.session',ks.length);
  listEl.innerHTML=ks.length?ks.map(n=>{
    let d;
    try{
      d=wCardData(state.W[n],n);
    }catch(_){
      d={meta:modeLabel((state.W[n]&&state.W[n].mode)||'emom'),focusTxt:'',exTxt:'',pill:'',xp:0};
    }
    return `<div class="wk-card">
      <div class="wk-top">
        <button type="button" class="wk-load" data-wl="${esc(n)}" title="${esc(t('work.loadTitle'))}">
          <b>${esc(presetDisplayTitle(n))}</b>
          <span class="wk-meta">${esc(d.meta)}</span>
        </button>
        <button type="button" data-wd="${esc(n)}" class="wdel ${state.armed===n?'arm':''}" aria-label="${esc(t('common.delete'))}">${state.armed===n?esc(t('common.confirm')):ICONS.trash}</button>
      </div>
      ${d.focusTxt?`<div class="wk-ex" style="color:var(--fg);opacity:.82">${esc(d.focusTxt)}</div>`:''}
      ${d.exTxt?`<div class="wk-ex">${esc(d.exTxt)}</div>`:''}
      <div class="wk-foot">
        <div class="wk-pills">
          <span class="wk-pill">${esc(d.pill)}</span>
          <span class="wk-xp ${d.xp>0?'':'zero'}">${getSymbolSvg('bolt','bolt')}<span>+\u00a0${d.xp}\u00a0XP</span></span>
        </div>
        <button type="button" class="wk-start" data-ws="${esc(n)}">${esc(t('work.start'))}</button>
      </div>
    </div>`;
  }).join(''):`<div class="card" style="color:var(--mut)">${esc(t('work.empty'))}</div>`;
  renderHistoryCount();
  renderCalendarSummarySub();
}
export function loadW(n,autoStart=false){
  const w=state.W[n];if(!w)return;
  const c=JSON.parse(JSON.stringify(w));
  state.cfg=Object.assign(state.cfg,c);
  for(const k of ['emom','tab','amrap','rest'])state.cfg[k]=Object.assign(DEF()[k],c[k]);
  state.activeWorkoutName=n;
  const canon=resolvePresetKey(n);
  state.activeGenMix=(canon&&PRESET_MIX_PLANS[canon])?JSON.parse(JSON.stringify(PRESET_MIX_PLANS[canon])):null;
  render();showView('train');
  if(autoStart)startWorkout();
  else toast(t('work.loaded',{name:n}));
}
export function delW(n){
  if(state.armed===n){clearTimeout(state.at);state.armed=null;delete state.W[n];saveW();wRender();toast(t('work.deleted'));return;}
  state.armed=n;wRender();clearTimeout(state.at);state.at=setTimeout(()=>{state.armed=null;wRender();},3000);
}
$('#wsave').onclick=()=>{
  const n=$('#wname').value.trim();
  if(!n){toast(t('work.enterName'));return;}
  triggerHaptic('medium');
  const upd=!!state.W[n];
  state.W[n]=JSON.parse(JSON.stringify({mode:state.cfg.mode,ex:state.cfg.ex,emom:state.cfg.emom,tab:state.cfg.tab,amrap:state.cfg.amrap,rest:state.cfg.rest}));
  state.activeWorkoutName=n;
  saveW();wRender();toast(t(upd?'work.updated':'work.saved',{name:n}));
};
