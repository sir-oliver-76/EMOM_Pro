/**
 * Core timer engine: phase transitions, countdown tick loop, pause/skip/stop,
 * completion recording, and active workout HUD controls.
 */
import { state } from "../core/state.js";
import { emit } from "../core/events.js";
import { $, esc, fmt, fmtPad, fmtRunTot, fitSingleLine } from "../core/utils.js";
import { save, t, modeLabel, phaseLabel, exNameLabel, exCueLabel, TIMER_LAYOUT_KEY } from "../data/defaults.js";
import { findEx } from "../data/exercises.js";
import { build } from "./mixed-workout.js";
import {
  renderWarpLayers, syncWarpHud, renderEclipseRing, syncEclipseHud,
  renderTelemetryTicks, isDotMatrixLayout, renderDotMatrixTime, updateTimeDisplay,
  setRingProgress, syncRunQuickAudio, syncRunModeLabel, syncRunCueLine,
  getTrainingDurationSec, getTrainingElapsedSec, renderRunQuickSheet, syncRunPhaseColor
} from "./timer-display.js";
import {
  unlockAudio, playStartSound, playFinalSound, playStartPhaseTone,
  playPhaseTone, playCompleteTone, setMute, beep, clampCdLevel,
  cancelScheduledAudio
} from "../audio/audio-manager.js";
import { speakCue, cancelSpeech, warmVoiceClips } from "../audio/voice.js";
import { triggerHaptic } from "../audio/haptics.js";
import { WakeLockManager, lock, unlock } from "../platform/wake-lock.js";
import { GamificationEngine } from "../gamification/challenges.js";
import { loadAchievementsState, saveAchievementsState, evaluateAchievementsAndChallenges } from "../gamification/achievements.js";
import { appendHistory } from "../workouts/workout-history.js";
import { bumpUnsavedBackupChanges } from "../core/storage.js";
import { applyTheme } from "../ui/theme.js";
import { toast } from "../ui/components/toast.js";
import { render } from "../ui/screens/train-screen.js";
import { showView } from "../app/navigation.js";
import { renderCalendarSummarySub } from "../ui/modals/calendar-modal.js";
import { renderAchievementsCard } from "../ui/modals/achievements-modal.js";
import { renderBackupReminder } from "../ui/modals/backup-modal.js";
import { startSndId, primeSilentAudioBuffer } from "../audio/audio-manager.js";
import { sanitizeWorkoutBackupItem } from "../core/storage.js";
import { pickWorkoutTip } from "../ui/screens/train-screen.js";
import { selectThemePreset } from "../ui/theme.js";
import { computeWorkoutExercises } from "../workouts/workout-history.js";
import { names } from "../data/defaults.js";
import { VOICE_DISABLED } from "../data/defaults.js";

import { getAudioContext } from "../audio/audio-manager.js";

const AUDIO_LOOKAHEAD_MS = 140;
let workoutRunId = 0;
let _lastAudioKeepAliveAt = 0;
let _lastSuspendResumeAt = 0;
let finishCuePlayedForRun = -1;
let rafId = null;
let lastDisplayedFrac = 0;
let sweepAnim = null;
let phaseEndTimer = null;
let scheduledAudioSecs = new Set();
let preSchedEndForIdx = -1;
let preSchedStartForIdx = -1;

function clearPhaseEndTimer(){
  if(phaseEndTimer!==null){
    clearTimeout(phaseEndTimer);
    phaseEndTimer=null;
  }
}

function phaseToneParams(i){
  const p=state.ph[i];
  if(!p)return {phaseKind:'work',isInitial:false,isNewRound:false,round:1};
  const isInitial=(i===0&&p.t!=='prep')||(i===1&&state.ph[0]&&state.ph[0].t==='prep');
  const isRoundRest=p.t==='rest'&&p.label==='SATZPAUSE';
  const phaseKind=isRoundRest?'roundRest':(p.t==='rest'?'rest':'work');
  const isNewRound=p.t==='work'&&p.j===1&&(p.n||1)>1&&(p.r||1)>=1;
  const round=p.r||1;
  return {phaseKind,isInitial,isNewRound,round};
}

function prefersReducedMotion(){
  try{
    return Boolean(typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }catch(_){
    return false;
  }
}

function clearSweep(){
  sweepAnim=null;
}

function beginTachoSweep(fromFrac,targetFrac,phaseMs,nowPerf){
  if(prefersReducedMotion()||phaseMs<=0){
    clearSweep();
    return;
  }
  const startF=Math.max(0,Math.min(1,Number.isFinite(fromFrac)?fromFrac:0));
  const targetF=Math.max(0,Math.min(1,Number.isFinite(targetFrac)?targetFrac:1));
  const delta=Math.abs(targetF-startF);
  if(delta<0.025){
    clearSweep();
    return;
  }
  const baseDur=Math.round(360*(0.58+0.42*Math.min(1,delta)));
  const durationMs=Math.min(baseDur,Math.max(150,Math.round(phaseMs*0.25)));
  sweepAnim={from:startF,startPerf:Number.isFinite(nowPerf)?nowPerf:performance.now(),durationMs};
}

function computeDisplayFrac(realFrac,nowPerf){
  if(!sweepAnim)return realFrac;
  const elapsed=Math.max(0,nowPerf-sweepAnim.startPerf);
  if(elapsed>=sweepAnim.durationMs){
    sweepAnim=null;
    return realFrac;
  }
  const p=elapsed/sweepAnim.durationMs;
  const eased=1-Math.pow(1-p,4);
  return Math.max(0,Math.min(1,sweepAnim.from+(realFrac-sweepAnim.from)*eased));
}

function stopVisualLoop(){
  if(rafId!==null&&typeof cancelAnimationFrame==='function'){
    cancelAnimationFrame(rafId);
  }
  rafId=null;
}

function startVisualLoop(){
  stopVisualLoop();
  if(typeof requestAnimationFrame!=='function')return;
  const step=()=>{
    rafId=null;
    if(!state.timerRunning||state.paused||state.finished)return;
    tick();
    if(state.timerRunning&&!state.paused&&!state.finished){
      rafId=requestAnimationFrame(step);
    }
  };
  rafId=requestAnimationFrame(step);
}

function clampRemMs(p,rawRemMs){
  const capMs=Math.max(0,(Number(p&&p.d)||0)*1000);
  if(!Number.isFinite(rawRemMs))return capMs;
  return Math.max(0,Math.min(capMs,rawRemMs));
}

function renderTimerFrame(p,rawRemMs,{forceText=false,nowPerf=performance.now()}={}){
  if(!p)return {remMs:0,remSec:0,sec:0,done:0};
  const remMs=clampRemMs(p,rawRemMs);
  const remSec=remMs/1000;
  const durSec=Math.max(0,Number(p.d)||0);
  const frac=durSec>0?remSec/durSec:0;
  const displayFrac=computeDisplayFrac(frac,nowPerf);
  const done=getTrainingElapsedSec(state.ph,state.idx,remSec);
  lastDisplayedFrac=displayFrac;
  setRingProgress(displayFrac,state.total>0?(state.total-done)/state.total:0);
  const barEl=$('#bar');
  const sg=barEl&&barEl.children?barEl.children[state.idx]:null;
  if(sg&&sg.firstChild){
    sg.firstChild.style.width=(Math.max(0,Math.min(100,(1-frac)*100))).toFixed(3)+'%';
  }
  const sec=durSec>0?Math.max(0,Math.min(durSec,Math.ceil(remMs/1000))):0;
  if(forceText||sec!==state.lastSec){
    updateTimeDisplay(fmt(sec));
    const remTotalSec=Math.max(0,Math.ceil(state.total-done));
    const totEl=$('#tot');
    if(totEl){
      totEl.textContent=fmtRunTot(remTotalSec);
      totEl.setAttribute('aria-label',t('timer.totalLeft',{time:fmt(remTotalSec)}));
    }
    syncEclipseHud(remSec,done);
    syncWarpHud(remSec,done);
  }
  return {remMs,remSec,sec,done};
}

export function resetTimerSessionState(){
  stopVisualLoop();
  clearSweep();
  clearPhaseEndTimer();
  scheduledAudioSecs.clear();
  preSchedEndForIdx=-1;
  preSchedStartForIdx=-1;
  cancelScheduledAudio();
  lastDisplayedFrac=0;
  clearInterval(state.iv);state.iv=null;state.timerRunning=false;
  if(typeof state.stArm!=='undefined'&&state.stArm){clearTimeout(state.stArm);state.stArm=null;}
  state.ph=[];state.idx=0;state.end=0;state.remMs=0;state.lastSec=null;state.total=0;state.rounds=0;
  state.paused=false;state.finished=false;state.justStartedInitial=false;state.workoutTiming=null;
  const runEl=$('#run');if(runEl)runEl.classList.remove('is-paused');
}
export function flushAudioCue(cuePromise,minFlushMs=80){
  const waitMs=ms=>new Promise(r=>setTimeout(r,ms));
  return Promise.race([Promise.resolve(cuePromise).catch(()=>false),waitMs(220)]).then(()=>waitMs(minFlushMs));
}
export function flushPhaseTiming(completedNaturally){
  if(!state.workoutTiming)return;
  const p=state.ph[state.idx];
  const nowPerf=performance.now();
  const nowWall=Date.now();
  if(p&&p.t!=='prep'){
    const phaseCapMs=Math.max(0,(Number(p.d)||0)*1000);
    const remainingCapMs=Math.max(0,phaseCapMs-(state.workoutTiming.phaseAccumulatedMs||0));
    let perfSeg=0,wallSeg=0;
    if(completedNaturally){
      perfSeg=remainingCapMs;
      wallSeg=remainingCapMs;
    }else{
      if(state.workoutTiming.phaseActiveSince!==null){
        perfSeg=Math.max(0,Math.min(remainingCapMs,nowPerf-state.workoutTiming.phaseActiveSince));
      }
      if(state.workoutTiming.unpausedSinceWall!==null){
        wallSeg=Math.max(0,Math.min(remainingCapMs,nowWall-state.workoutTiming.unpausedSinceWall));
      }
    }
    state.workoutTiming.phaseAccumulatedMs=(state.workoutTiming.phaseAccumulatedMs||0)+perfSeg;
    state.workoutTiming.activeElapsedMs+=perfSeg;
    state.workoutTiming.wallUnpausedMs+=wallSeg;
  }
  state.workoutTiming.phaseActiveSince=null;
  state.workoutTiming.unpausedSinceWall=null;
}

export function startPhase(i,opts){
  clearPhaseEndTimer();
  scheduledAudioSecs.clear();
  preSchedEndForIdx=-1;
  state.idx=i;const p=state.ph[i];
  const nowPerf=performance.now();
  const anchorPerf=(opts&&Number.isFinite(opts.anchorPerf))?opts.anchorPerf:nowPerf;
  const phaseMs=Math.max(0,(Number(p&&p.d)||0)*1000);
  renderTelemetryTicks(p.d);
  [...$('#bar').children].forEach((u,k)=>{u.firstChild.style.width=k<i?'100%':'0';});
  state.end=anchorPerf+phaseMs;state.remMs=Math.max(0,state.end-nowPerf);state.lastSec=null;
  if(state.workoutTiming){
    state.workoutTiming.phaseAccumulatedMs=0;
    if(p.t!=='prep'&&!state.paused){
      state.workoutTiming.phaseActiveSince=nowPerf;
      state.workoutTiming.unpausedSinceWall=Date.now();
    }else{
      state.workoutTiming.phaseActiveSince=null;
      state.workoutTiming.unpausedSinceWall=null;
    }
  }
  const runEl=$('#run');
  runEl.className=p.t;
  runEl.classList.toggle('is-paused',state.paused);
  syncRunPhaseColor();
  beginTachoSweep(lastDisplayedFrac,1,phaseMs,nowPerf);
  renderTimerFrame(p,state.remMs,{forceText:true,nowPerf});
  $('#lab').textContent=phaseLabel(p.label);
  syncRunModeLabel(p);
  syncRunQuickAudio();
  const exCard=$('#run-ex-card'),exEl=$('#ex');
  if(exEl){
    exEl.textContent=p.ex||'';
    fitSingleLine(exEl);
  }
  if(exCard){
    exCard.hidden=false;
    exCard.classList.toggle('is-empty',!p.ex);
  }
  syncRunCueLine(p);
  $('#info').textContent=state.cfg.mode==='amrap'?t('timer.roundsCount',{n:state.rounds}):(p.info||'');
  const em=p.t!=='work';
  const nxEl=$('#nx');
  nxEl.className='';
  if(p.nx){
    const rawLbl=(p.t==='prep'?t('timer.firstEx'):em?t('timer.next'):t('timer.after'))||'';
    const cleanLbl=rawLbl.replace(/[:\s]+$/,'').trim();
    nxEl.innerHTML=`<span class="nx-lbl">${esc(cleanLbl)}</span><span class="nx-ex">${esc(p.nx)}</span>`;
  }else{
    nxEl.innerHTML='';
  }
  fitSingleLine(nxEl);
  const cleanSpokenEx=(str)=>String(str||'').replace(/\s*·\s*/g,', ').trim();
  const segments=[];
  let fallbackFull='';
  if(p.t==='prep'){
    const nxRaw=String(p.nx||'').trim();
    const nxSpoken=cleanSpokenEx(nxRaw);
    fallbackFull=t('voice.prep')+(nxSpoken?' '+t('voice.firstEx',{ex:nxSpoken}):'');
    segments.push({key:'prep',fallback:t('voice.prep'),fallbackFull:t('voice.prep')});
    if(nxRaw){
      segments.push({key:'firstEx',exText:nxRaw,fallbackFull:t('voice.firstEx',{ex:nxSpoken})});
    }
  }else if(p.t==='rest'){
    const isSet=p.label==='SATZPAUSE';
    const restKey=isSet?'setRest':'rest';
    const restFb=isSet?t('voice.setRest'):t('voice.rest');
    const nxRaw=String(p.nx||'').trim();
    const nxSpoken=cleanSpokenEx(nxRaw);
    fallbackFull=restFb+(nxSpoken?'. '+t('voice.next',{ex:nxSpoken}):'');
    segments.push({key:restKey,fallback:restFb,fallbackFull:restFb});
    if(nxRaw){
      segments.push({key:'next',exText:nxRaw,fallbackFull:t('voice.next',{ex:nxSpoken})});
    }
  }else if(state.cfg.mode==='amrap'){
    const exRaw=String(p.ex||'').trim();
    const exSpoken=cleanSpokenEx(exRaw);
    fallbackFull=t('voice.amrapGo',{ex:exSpoken});
    segments.push({key:'go',exText:exRaw,fallbackFull});
  }else{
    const exRaw=String(p.ex||'').trim();
    const exSpoken=cleanSpokenEx(exRaw);
    const roundStr=p.last?t('voice.lastEx'):(p.j===1&&p.n>1?t('voice.roundN',{r:p.r}):'');
    fallbackFull=(roundStr+exSpoken)||t('voice.go');
    if(p.last){
      segments.push({key:'lastEx',exText:exRaw,fallbackFull});
    }else if(p.j===1&&p.n>1){
      if(p.r>=1&&p.r<=10){
        segments.push({key:'r'+p.r,exText:exRaw,fallbackFull});
      }else{
        const rTxt=t('voice.roundN',{r:p.r}).trim();
        if(rTxt)segments.push({text:rTxt});
        if(exRaw)segments.push({exText:exRaw});
      }
    }else if(exRaw){
      segments.push({exText:exRaw});
    }else{
      segments.push({key:'go',fallback:t('voice.go'),fallbackFull:t('voice.go')});
    }
  }
  const {phaseKind,isInitial,isNewRound,round}=phaseToneParams(i);
  const alreadyPreScheduled=preSchedStartForIdx===i;
  preSchedStartForIdx=-1;
  if(isInitial){
    state.justStartedInitial=true;
    if(!alreadyPreScheduled)playStartPhaseTone(phaseKind,{isInitial:true,isNewRound,round});
  }else if(p.t!=='prep'){
    state.justStartedInitial=false;
    if(!alreadyPreScheduled)playStartPhaseTone(phaseKind,{isInitial:false,isNewRound,round});
  }else{
    state.justStartedInitial=false;
  }
  if(!VOICE_DISABLED)speakCue(segments,fallbackFull);
}

function scheduleUpcomingAudio(p,rem,nowPerf){
  if(!p||rem<=0)return;
  const durSec=Math.max(0,Math.round(Number(p.d)||0));
  const maxS=Math.min(durSec,Math.floor((rem+25)/1000));
  const minS=Math.max(1,Math.ceil((rem-AUDIO_LOOKAHEAD_MS)/1000));
  for(let s=maxS;s>=minS;s--){
    if(scheduledAudioSecs.has(s))continue;
    if(s===durSec&&p.t!=='prep')continue;
    const targetPerf=state.end-s*1000;
    const delta=targetPerf-nowPerf;
    if(delta>AUDIO_LOOKAHEAD_MS||delta<-120)continue;
    const whenPerf=delta>0?targetPerf:undefined;
    if(s<=3){
      scheduledAudioSecs.add(s);
      playStartPhaseTone('countdown',{sec:s,whenPerf});
    }else if(state.cfg.tick&&p.t!=='prep'&&s<durSec){
      scheduledAudioSecs.add(s);
      beep(1500,.03,'tick',false,whenPerf);
    }
  }
  if(rem<=AUDIO_LOOKAHEAD_MS&&preSchedEndForIdx!==state.idx){
    preSchedEndForIdx=state.idx;
    if(state.idx+1<state.ph.length){
      const nextIdx=state.idx+1;
      const {phaseKind,isInitial,isNewRound,round}=phaseToneParams(nextIdx);
      preSchedStartForIdx=nextIdx;
      playStartPhaseTone(phaseKind,{isInitial,isNewRound,round,whenPerf:state.end});
    }else if(state.cfg.beep&&finishCuePlayedForRun!==workoutRunId){
      finishCuePlayedForRun=workoutRunId;
      playFinalSound(undefined,false,{whenPerf:state.end});
    }
  }
  if(rem<=220&&phaseEndTimer===null){
    const myRun=workoutRunId,myIdx=state.idx;
    phaseEndTimer=setTimeout(()=>{
      phaseEndTimer=null;
      if(!state.paused&&!state.finished&&workoutRunId===myRun&&state.idx===myIdx)tick();
    },Math.max(1,Math.ceil(rem)));
  }
}

export function tick(){
  if(state.paused||state.finished)return;
  const nowPerf=performance.now();
  const _ac = getAudioContext();
  if(state.cfg.beep&&_ac){
    if(_ac.state==='suspended'&&nowPerf-_lastSuspendResumeAt>=1000){
      _lastSuspendResumeAt=nowPerf;
      try{_ac.resume().catch(()=>{});}catch(e){}
    }else if(_ac.state==='running'&&nowPerf-_lastAudioKeepAliveAt>=15000){
      _lastAudioKeepAliveAt=nowPerf;
      primeSilentAudioBuffer(_ac);
    }
  }
  const p=state.ph[state.idx];
  if(!p)return;
  const rem=state.end-nowPerf;
  if(rem<=0){next();return;}
  scheduleUpcomingAudio(p,rem,nowPerf);
  const {sec}=renderTimerFrame(p,rem,{nowPerf});
  if(sec===state.lastSec)return;
  const firstTick=state.lastSec===null;
  const skipFirst=firstTick&&(state.justStartedInitial||p.t!=='prep');
  if(firstTick)state.justStartedInitial=false;
  state.lastSec=sec;
  if(!scheduledAudioSecs.has(sec)){
    if(sec<=3&&!skipFirst){
      scheduledAudioSecs.add(sec);
      playStartPhaseTone('countdown',{sec});
    }else if(state.cfg.tick&&p.t!=='prep'&&!firstTick&&!skipFirst){
      scheduledAudioSecs.add(sec);
      beep(1500,.03,'tick');
    }
  }
  if(sec===10&&p.d>=20&&p.t!=='prep'){
    const k10=p.t==='rest'?'almostNext':'last10';
    const fb10=t('voice.'+k10);
    speakCue([{key:k10,fallback:fb10,fallbackFull:fb10}],fb10);
  }
  if(sec===30&&p.d>=90&&p.t==='work'){
    const fb30=t('voice.last30');
    speakCue([{key:'last30',fallback:fb30,fallbackFull:fb30}],fb30);
  }
  if(sec===60&&p.d>=150&&p.t==='work'){
    const fb60=t('voice.last60');
    speakCue([{key:'last60',fallback:fb60,fallbackFull:fb60}],fb60);
  }
  if(state.cfg.mode==='amrap'&&p.d>=240&&sec===Math.round(p.d/2)){
    const fbHalf=t('voice.halfway');
    speakCue([{key:'halfway',fallback:fbHalf,fallbackFull:fbHalf}],fbHalf);
  }
}
export function next(wasSkipped){
  if(state.finished)return;
  clearPhaseEndTimer();
  const prevEnd=state.end;
  const cur=state.ph[state.idx];
  flushPhaseTiming(!wasSkipped);
  if(wasSkipped){
    cancelScheduledAudio();
    if(preSchedEndForIdx===state.idx&&state.idx+1>=state.ph.length){
      finishCuePlayedForRun=-1;
    }
    preSchedEndForIdx=-1;
    preSchedStartForIdx=-1;
  }
  if(wasSkipped&&state.workoutTiming&&cur&&cur.t!=='prep'){
    state.workoutTiming.skipCount+=1;
    const phaseCapMs=Math.max(0,(Number(cur.d)||0)*1000);
    state.workoutTiming.skippedSec+=Math.max(0,(phaseCapMs-(state.workoutTiming.phaseAccumulatedMs||0))/1000);
  }
  if(state.idx+1<state.ph.length){
    let anchorPerf;
    if(!wasSkipped&&prevEnd>0){
      const drift=performance.now()-prevEnd;
      if(drift>=0&&drift<250)anchorPerf=prevEnd;
    }
    startPhase(state.idx+1,{anchorPerf});
  }else{
    finish();
  }
}
export async function finish(){
  if(state.finished)return;
  const myRun=workoutRunId;
  clearPhaseEndTimer();
  stopVisualLoop();
  clearSweep();
  lastDisplayedFrac=0;
  clearInterval(state.iv);state.iv=null;state.finished=true;state.timerRunning=false;
  cancelSpeech();
  setRingProgress(0,0);
  updateTimeDisplay('0:00');
  if(state.stArm){clearTimeout(state.stArm);state.stArm=null;}
  let cuePromise=Promise.resolve(false);
  if(state.cfg.beep&&finishCuePlayedForRun!==myRun){
    finishCuePlayedForRun=myRun;
    cuePromise=playFinalSound();
  }
  await flushAudioCue(cuePromise,80);
  if(myRun!==workoutRunId)return;
  unlock();
  const actualSec=state.workoutTiming
    ?Math.max(0,Math.min(Math.round(state.workoutTiming.activeElapsedMs/1000),Math.round(state.workoutTiming.wallUnpausedMs/1000)))
    :state.total;
  const skipCount=state.workoutTiming?state.workoutTiming.skipCount:0;
  const skippedSec=state.workoutTiming?Math.round(state.workoutTiming.skippedSec):0;
  state.workoutTiming=null;
  const gamResult=GamificationEngine.recordCompletedWorkout({
    mode:state.cfg.mode,
    phases:state.ph,
    totalSec:state.total,
    actualSec,
    skipCount,
    skippedSec,
    config:state.cfg,
    rounds:state.rounds
  });
  const activeSec=gamResult.workoutSec;
  const plannedSec=gamResult.plannedSec||state.total;
  const modeFallback=state.cfg.mode==='emom'?t('timer.modeFallbackEmom'):state.cfg.mode==='tab'?t('timer.modeFallbackTab'):state.cfg.mode==='amrap'?t('timer.modeFallbackAmrap'):t('timer.modeFallbackRest');
  const wRounds=state.cfg.mode==='amrap'?state.rounds:(state.cfg.mode==='rest'?1:((state.cfg[state.cfg.mode]&&state.cfg[state.cfg.mode].d)||1));
  const validForStats=gamResult.xpStatus==='full'||gamResult.xpStatus==='reduced';
  state._workoutFinishBumpLock=Boolean(gamResult&&gamResult.meetsMinDuration);
  try{
    appendHistory({
      id:Date.now()+'-'+Math.random().toString(36).slice(2,7),
      title:state.activeWorkoutName||modeFallback,
      mode:state.cfg.mode,
      dateISO:new Date().toISOString(),
      durationSec:activeSec,
      plannedSec,
      durationFormatted:fmt(activeSec),
      rounds:wRounds,
      xpEarned:gamResult.totalEarned||0,
      xpStatus:gamResult.xpStatus,
      xpReason:gamResult.xpReason||'',
      skippedCount:skipCount,
      exercises:validForStats?computeWorkoutExercises(state.ph,state.cfg.mode,state.rounds):[],
      timerConfig:sanitizeWorkoutBackupItem({
        mode:state.cfg.mode,
        ex:state.cfg.mode==='rest'?[]:names(),
        emom:Object.assign({},state.cfg.emom),
        tab:Object.assign({},state.cfg.tab),
        amrap:Object.assign({},state.cfg.amrap),
        rest:Object.assign({},state.cfg.rest)
      })
    });
  }finally{
    state._workoutFinishBumpLock=false;
  }
  if(typeof evaluateAchievementsAndChallenges==='function')evaluateAchievementsAndChallenges({awardBonus:true});
  GamificationEngine.renderStatusBar();
  GamificationEngine.renderAthleteCard();
  renderCalendarSummarySub();
  renderAchievementsCard();
  renderBackupReminder();
  const notFulfilled=gamResult.xpStatus==='too_short'||gamResult.xpStatus==='incomplete_zero';
  const doneKey=notFulfilled?'doneShort':'done';
  const doneFb=t('voice.'+doneKey);
  speakCue([{key:doneKey,fallback:doneFb,fallbackFull:doneFb}],doneFb);
  triggerHaptic('success');
  $('#run').hidden=true;$('#run').className='';
  document.documentElement.classList.remove('run-open');
  const qShDone=$('#run-qsheet');if(qShDone)qShDone.hidden=true;
  const exCardDone=$('#run-ex-card');if(exCardDone){exCardDone.hidden=true;exCardDone.classList.remove('is-empty');}
  const cueElDone=$('#excue');if(cueElDone)cueElDone.textContent='';
  if(typeof showView==='function')showView('train');
  GamificationEngine.openSummaryModal(gamResult);
}
export function stopAll(){
  workoutRunId++;
  resetTimerSessionState();
  setRingProgress(0,0);
  updateTimeDisplay('0:00');
  const totElStop=$('#tot');if(totElStop)totElStop.textContent='';
  const barElStop=$('#bar');if(barElStop)barElStop.innerHTML='<i></i>';
  unlock();
  if(!VOICE_DISABLED)cancelSpeech();
  $('#run').hidden=true;$('#run').className='';$('#pause').style.display='';$('#pause').textContent=t('timer.pause');$('#skip').textContent=t('timer.skip');$('#stop').textContent=t('timer.stop');$('#plus').hidden=true;
  document.documentElement.classList.remove('run-open');
  const qShStop=$('#run-qsheet');if(qShStop)qShStop.hidden=true;
  const exCardStop=$('#run-ex-card');if(exCardStop){exCardStop.hidden=true;exCardStop.classList.remove('is-empty');}
  const cueElStop=$('#excue');if(cueElStop)cueElStop.textContent='';
  pickWorkoutTip(true);
  render();
}

export function setPause(v){
  if(state.finished)return;
  const cur=state.ph[state.idx];
  if(v&&!state.paused){
    flushPhaseTiming(false);
    clearPhaseEndTimer();
    cancelScheduledAudio();
    stopVisualLoop();
    clearSweep();
    state.paused=true;
    state.remMs=cur?clampRemMs(cur,state.end-performance.now()):Math.max(0,state.end-performance.now());
    for(const s of [...scheduledAudioSecs]){
      if(state.remMs>s*1000-20)scheduledAudioSecs.delete(s);
    }
    if(state.remMs>5){
      preSchedEndForIdx=-1;
      preSchedStartForIdx=-1;
    }
    $('#pause').textContent=t('timer.resume');
    const runEl=$('#run');if(runEl)runEl.classList.add('is-paused');
    syncRunPhaseColor();
    if(cur)renderTimerFrame(cur,state.remMs,{forceText:true});
    if(!VOICE_DISABLED)cancelSpeech();
    WakeLockManager.releaseWakeLock();
  }else if(!v&&state.paused){
    unlockAudio();
    const nowPerf=performance.now();
    state.paused=false;
    state.remMs=cur?clampRemMs(cur,state.remMs):Math.max(0,state.remMs);
    state.end=nowPerf+state.remMs;
    $('#pause').textContent=t('timer.pause');
    const runEl=$('#run');if(runEl)runEl.classList.remove('is-paused');
    syncRunPhaseColor();
    if(cur)renderTimerFrame(cur,state.remMs,{forceText:true});
    if(state.workoutTiming&&cur&&cur.t!=='prep'){
      state.workoutTiming.phaseActiveSince=nowPerf;
      state.workoutTiming.unpausedSinceWall=Date.now();
    }
    startVisualLoop();
    WakeLockManager.acquireWakeLock();
  }
}
export async function startWorkout(){
  const myRun=++workoutRunId;
  resetTimerSessionState();
  const unlockP=unlockAudio();
  triggerHaptic('medium');
  if(!VOICE_DISABLED){
    try{speechSynthesis.getVoices();}catch(e){}
    warmVoiceClips(state.cfg.voiceGender,names());
  }
  const _ac2 = getAudioContext();
  if(!_ac2||_ac2.state!=='running'){
    await Promise.race([unlockP,new Promise(r=>setTimeout(r,120))]);
    if(myRun!==workoutRunId)return;
  }
  _lastAudioKeepAliveAt=performance.now();
  state.ph=build();state.total=getTrainingDurationSec(state.ph);const barTotal=state.ph.reduce((a,x)=>a+x.d,0);state.rounds=0;state.paused=false;state.finished=false;state.justStartedInitial=false;
  state.workoutTiming={
    startedAtWall:Date.now(),
    unpausedSinceWall:null,
    wallUnpausedMs:0,
    phaseActiveSince:null,
    phaseAccumulatedMs:0,
    activeElapsedMs:0,
    skipCount:0,
    skippedSec:0
  };
  $('#bar').innerHTML=state.ph.map(p=>`<u class="${p.t}" style="flex:${p.d}"><i></i></u>`).join('');
  const rmEl=$('#round-markers');
  if(rmEl){
    let acc=0,marks='';
    for(let i=0;i<state.ph.length;i++){
      const p=state.ph[i];
      if(barTotal>0&&i>0&&p.t==='work'&&p.j===1&&p.r>1){
        const pct=(acc/barTotal)*100;
        marks+=`<i class="rm-tick" style="left:${pct.toFixed(3)}%"></i>`;
      }
      acc+=p.d;
    }
    rmEl.innerHTML=marks;
    rmEl.hidden=!marks;
  }
  $('#pause').textContent=t('timer.pause');setMute();
  $('#pause').style.display='';$('#skip').textContent=t('timer.skip');$('#stop').textContent=t('timer.stop');
  $('#plus').hidden=state.cfg.mode!=='amrap';
  $('#run').className='';
  $('#run').hidden=false;
  document.documentElement.classList.add('run-open');
  state.timerRunning=true;
  startPhase(0);
  state.iv=setInterval(tick,50);
  tick();
  startVisualLoop();
  WakeLockManager.acquireWakeLock();
}

export function bindTimerControls() {
$('#pause').onclick=()=>{unlockAudio();triggerHaptic('medium');setPause(!state.paused);};
$('#skip').onclick=()=>{if(state.finished)return;unlockAudio();triggerHaptic('medium');const wasPaused=state.paused;if(wasPaused){state.paused=false;const runEl=$('#run');if(runEl)runEl.classList.remove('is-paused');syncRunPhaseColor();}$('#pause').textContent=t('timer.pause');WakeLockManager.acquireWakeLock();next(true);if(wasPaused&&state.timerRunning&&!state.finished)startVisualLoop();};
$('#stop').onclick=()=>{
  triggerHaptic('medium');
  if(state.finished||state.stArm){
    clearTimeout(state.stArm);state.stArm=null;
    if(!state.finished&&state.cfg.mode!=='rest'&&state.workoutTiming){
      const liveMs=(state.workoutTiming.activeElapsedMs||0)+(state.workoutTiming.phaseActiveSince?Math.max(0,performance.now()-state.workoutTiming.phaseActiveSince):0);
      if(liveMs>=5000){
        try{
          const st=loadAchievementsState();
          st.counters=Object.assign({aborted:0},st.counters||{});
          st.counters.aborted=Math.max(0,(Number(st.counters.aborted)||0))+1;
          saveAchievementsState(st);
          if(typeof evaluateAchievementsAndChallenges==='function')evaluateAchievementsAndChallenges({awardBonus:false});
          if(typeof renderAchievementsCard==='function')renderAchievementsCard();
        }catch(_){}
      }
    }
    stopAll();
    return;
  }
  const b=$('#stop');b.textContent=t('common.confirm').toUpperCase();
  state.stArm=setTimeout(()=>{state.stArm=null;if(!state.finished)b.textContent=t('timer.stop');},2500);
};
$('#plus').onclick=()=>{unlockAudio();triggerHaptic('medium');state.rounds++;$('#info').textContent=t('timer.roundsCount',{n:state.rounds});syncRunModeLabel(state.ph[state.idx]);if(state.cfg.layout==='eclipse'||state.cfg.layout==='warp'){const rm=state.paused?state.remMs:(state.end-performance.now());const rs=Math.max(0,rm/1000);const dn=getTrainingElapsedSec(state.ph,state.idx,rs);syncEclipseHud(rs,dn);syncWarpHud(rs,dn);}beep(1000,.1);};
$('#run-qaudio').onclick=()=>{
  unlockAudio();triggerHaptic('medium');
  state.cfg.beep=state.cfg.beep===false;
  syncRunQuickAudio();save();
  if(!$('#run-qsheet').hidden)renderRunQuickSheet();
  if(state.cfg.beep)playStartSound('countdown',startSndId(),true,{sec:2});
  toast(t(state.cfg.beep?'timer.beepOn':'timer.beepOff'));
};
$('#run-qset').onclick=()=>{
  triggerHaptic('tick');
  renderRunQuickSheet();
  $('#run-qsheet').hidden=false;
};
$('#run-qsheet').addEventListener('click',e=>{
  if(e.target.id==='run-qsheet'||e.target.closest('#run-qclose')){
    triggerHaptic('tick');$('#run-qsheet').hidden=true;return;
  }
  const btn=e.target.closest('button');if(!btn)return;
  const d=btn.dataset;
  if(d.qtog){
    triggerHaptic('medium');
    if(d.qtog==='beep'){
      unlockAudio();
      state.cfg.beep=state.cfg.beep===false;
      syncRunQuickAudio();
      if(state.cfg.beep)playStartSound('countdown',startSndId(),true,{sec:2});
    }else if(d.qtog==='showPacingSector'){
      state.cfg.showPacingSector=state.cfg.showPacingSector===false;
      applyTheme();
      clearSweep();
      const cur=state.ph[state.idx];
      if(cur&&cur.d){
        const remMsNow=state.paused?state.remMs:(state.end-performance.now());
        renderTimerFrame(cur,remMsNow,{forceText:true});
      }
    }else if(d.qtog==='showCues'){
      state.cfg.showCues=state.cfg.showCues===false;
      applyTheme();
      syncRunCueLine(state.ph[state.idx]);
      const exEl=$('#ex');if(exEl){exEl.style.fontSize='';fitSingleLine(exEl);}
    }
    save();renderRunQuickSheet();
    return;
  }
  if(d.qth){
    triggerHaptic('medium');
    selectThemePreset(d.qth);
    save();renderRunQuickSheet();
    return;
  }
  if(d.qlay){
    triggerHaptic('medium');
    state.cfg.layout=d.qlay;
    try{localStorage.setItem(TIMER_LAYOUT_KEY,state.cfg.layout);}catch(err){}
    applyTheme();renderRunQuickSheet();
    clearSweep();
    const cur=state.ph[state.idx];
    if(cur&&cur.d){
      renderTelemetryTicks(cur.d);
      const remMsNow=state.paused?state.remMs:(state.end-performance.now());
      renderTimerFrame(cur,remMsNow,{forceText:true});
    }
    setTimeout(()=>{fitSingleLine($('#ex'));fitSingleLine($('#nx'));},30);
    return;
  }
  if(d.qnum){
    triggerHaptic('medium');
    state.cfg.num=d.qnum;
    applyTheme();save();renderRunQuickSheet();
    return;
  }
});
document.addEventListener('keydown',e=>{if(e.code==='Space'&&state.iv&&e.target.tagName!=='INPUT'){e.preventDefault();setPause(!state.paused);}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&state.timerRunning&&!state.paused&&!state.finished){tick();startVisualLoop();}});
}
