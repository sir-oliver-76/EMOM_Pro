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
  playPhaseTone, playCompleteTone, setMute, beep, clampCdLevel
} from "../audio/audio-manager.js";
import { say, cancelSpeech } from "../audio/voice.js";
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

let workoutRunId = 0;
let _lastAudioKeepAliveAt = 0;
let finishCuePlayedForRun = -1;

export function resetTimerSessionState(){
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

export function startPhase(i){
  state.idx=i;const p=state.ph[i];
  const priorDone=getTrainingElapsedSec(state.ph,i,p?p.d:0);
  renderTelemetryTicks(p.d);
  setRingProgress(1,state.total>0?(state.total-priorDone)/state.total:1);
  updateTimeDisplay(fmt(p.d));
  [...$('#bar').children].forEach((u,k)=>{u.firstChild.style.width=k<i?'100%':'0';});
  state.end=performance.now()+p.d*1000;state.lastSec=null;
  if(state.workoutTiming){
    state.workoutTiming.phaseAccumulatedMs=0;
    if(p.t!=='prep'&&!state.paused){
      state.workoutTiming.phaseActiveSince=performance.now();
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
  syncEclipseHud(p.d,priorDone);syncWarpHud(p.d,priorDone);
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
  let s;
  if(p.t==='prep')s=t('voice.prep')+(p.nx?' '+t('voice.firstEx',{ex:p.nx}):'');
  else if(p.t==='rest')s=(p.label==='SATZPAUSE'?t('voice.setRest'):t('voice.rest'))+(p.nx?'. '+t('voice.next',{ex:p.nx}):'');
  else if(state.cfg.mode==='amrap')s=t('voice.amrapGo',{ex:p.ex});
  else s=((p.last?t('voice.lastEx'):(p.j===1&&p.n>1?t('voice.roundN',{r:p.r}):''))+p.ex)||t('voice.go');
  const isInitialStart=(i===0&&p.t!=='prep')||(i===1&&state.ph[0]&&state.ph[0].t==='prep');
  const isRoundRest=p.t==='rest'&&p.label==='SATZPAUSE';
  const phaseKind=isRoundRest?'roundRest':(p.t==='rest'?'rest':'work');
  const isNewRound=p.t==='work'&&p.j===1&&(p.n||1)>1&&(p.r||1)>=1;
  const roundNum=p.r||1;
  if(isInitialStart){
    state.justStartedInitial=true;
    playStartPhaseTone(phaseKind,{isInitial:true,isNewRound,round:roundNum});
  }else if(p.t!=='prep'){
    state.justStartedInitial=false;
    playStartPhaseTone(phaseKind,{isInitial:false,isNewRound,round:roundNum});
  }else{
    state.justStartedInitial=false;
  }
  if(!VOICE_DISABLED)say(s);
}
export function tick(){
  if(state.paused||state.finished)return;
  const _ac = getAudioContext();
  if(state.cfg.beep&&_ac&&(performance.now()-_lastAudioKeepAliveAt>=15000)){
    _lastAudioKeepAliveAt=performance.now();
    if(_ac.state==='suspended'){try{_ac.resume().catch(()=>{});}catch(e){}}
    else if(_ac.state==='running')primeSilentAudioBuffer(_ac);
  }
  const p=state.ph[state.idx];
  if(!p)return;
  const rem=state.end-performance.now();
  if(rem<=0){next();return;}
  const sec=Math.ceil(rem/1000);
  const done=getTrainingElapsedSec(state.ph,state.idx,rem/1000);
  setRingProgress(rem/1000/p.d,state.total>0?(state.total-done)/state.total:0);
  const sg=$('#bar').children[state.idx];if(sg)sg.firstChild.style.width=((p.d-rem/1000)/p.d*100)+'%';
  if(sec===state.lastSec)return;
  const firstTick=state.lastSec===null;
  const skipFirst=firstTick&&(state.justStartedInitial||p.t!=='prep');
  if(firstTick)state.justStartedInitial=false;
  state.lastSec=sec;
  updateTimeDisplay(fmt(sec));
  const remTotalSec=Math.max(0,Math.ceil(state.total-done));
  const totEl=$('#tot');
  if(totEl){
    totEl.textContent=fmtRunTot(remTotalSec);
    totEl.setAttribute('aria-label',t('timer.totalLeft',{time:fmt(remTotalSec)}));
  }
  syncEclipseHud(rem/1000,done);syncWarpHud(rem/1000,done);
  if(sec<=3&&!skipFirst)playStartPhaseTone('countdown',{sec});
  else if(state.cfg.tick&&p.t!=='prep'&&!firstTick&&!skipFirst)beep(1500,.03,'tick');
  if(sec===10&&p.d>=20&&p.t!=='prep')say(p.t==='rest'?t('voice.almostNext'):t('voice.last10'));
  if(sec===30&&p.d>=90&&p.t==='work')say(t('voice.last30'));
  if(sec===60&&p.d>=150&&p.t==='work')say(t('voice.last60'));
  if(state.cfg.mode==='amrap'&&p.d>=240&&sec===Math.round(p.d/2))say(t('voice.halfway'));
}
export function next(wasSkipped){
  if(state.finished)return;
  const cur=state.ph[state.idx];
  flushPhaseTiming(!wasSkipped);
  if(wasSkipped&&state.workoutTiming&&cur&&cur.t!=='prep'){
    state.workoutTiming.skipCount+=1;
    const phaseCapMs=Math.max(0,(Number(cur.d)||0)*1000);
    state.workoutTiming.skippedSec+=Math.max(0,(phaseCapMs-(state.workoutTiming.phaseAccumulatedMs||0))/1000);
  }
  if(state.idx+1<state.ph.length)startPhase(state.idx+1);
  else finish();
}
export async function finish(){
  if(state.finished)return;
  const myRun=workoutRunId;
  clearInterval(state.iv);state.iv=null;state.finished=true;state.timerRunning=false;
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
  say(notFulfilled?t('voice.doneShort'):t('voice.done'));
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
  unlock();
  if(!VOICE_DISABLED)try{speechSynthesis.cancel();}catch(e){}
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
  if(v&&!state.paused){
    flushPhaseTiming(false);
    state.paused=true;state.remMs=state.end-performance.now();$('#pause').textContent=t('timer.resume');
    const runEl=$('#run');if(runEl)runEl.classList.add('is-paused');
    syncRunPhaseColor();
    syncEclipseHud(state.remMs/1000,getTrainingElapsedSec(state.ph,state.idx,Math.max(0,state.remMs/1000)));syncWarpHud(state.remMs/1000,getTrainingElapsedSec(state.ph,state.idx,Math.max(0,state.remMs/1000)));
    if(!VOICE_DISABLED)try{speechSynthesis.cancel();}catch(e){}
    WakeLockManager.releaseWakeLock();
  }else if(!v&&state.paused){
    unlockAudio();
    state.paused=false;state.end=performance.now()+state.remMs;$('#pause').textContent=t('timer.pause');
    const runEl=$('#run');if(runEl)runEl.classList.remove('is-paused');
    syncRunPhaseColor();
    syncEclipseHud(state.remMs/1000,getTrainingElapsedSec(state.ph,state.idx,Math.max(0,state.remMs/1000)));syncWarpHud(state.remMs/1000,getTrainingElapsedSec(state.ph,state.idx,Math.max(0,state.remMs/1000)));
    const cur=state.ph[state.idx];
    if(state.workoutTiming&&cur&&cur.t!=='prep'){
      state.workoutTiming.phaseActiveSince=performance.now();
      state.workoutTiming.unpausedSinceWall=Date.now();
    }
    WakeLockManager.acquireWakeLock();
  }
}
export async function startWorkout(){
  const myRun=++workoutRunId;
  resetTimerSessionState();
  const unlockP=unlockAudio();
  triggerHaptic('medium');
  if(!VOICE_DISABLED)try{speechSynthesis.getVoices();}catch(e){}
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
  state.iv=setInterval(tick,100);tick();
  WakeLockManager.acquireWakeLock();
}

export function bindTimerControls() {
$('#pause').onclick=()=>{unlockAudio();triggerHaptic('medium');setPause(!state.paused);};
$('#skip').onclick=()=>{if(state.finished)return;unlockAudio();triggerHaptic('medium');if(state.paused){state.paused=false;const runEl=$('#run');if(runEl)runEl.classList.remove('is-paused');syncRunPhaseColor();}$('#pause').textContent=t('timer.pause');WakeLockManager.acquireWakeLock();next(true);};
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
      const cur=state.ph[state.idx];
      if(cur&&cur.d){
        const remMsNow=state.paused?state.remMs:(state.end-performance.now());
        setRingProgress(Math.max(0,remMsNow/1000/cur.d));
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
    const cur=state.ph[state.idx];
    if(cur&&cur.d){
      renderTelemetryTicks(cur.d);
      const remMsNow=state.paused?state.remMs:(state.end-performance.now());
      const remSecNow=Math.max(0,remMsNow/1000);
      const doneNow=getTrainingElapsedSec(state.ph,state.idx,remSecNow);
      setRingProgress(remSecNow/cur.d,state.total>0?(state.total-doneNow)/state.total:0);
      updateTimeDisplay(fmt(Math.max(0,Math.ceil(remSecNow))));
      syncEclipseHud(remSecNow,doneNow);syncWarpHud(remSecNow,doneNow);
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
}
