/**
 * Main workout builder screen: tabs, parameter steppers, exercise list, drag reorder, and tips.
 */
import { state } from "../../core/state.js";
import { $, esc, fmt, pad } from "../../core/utils.js";
import { MODES, LIMITS, DEF, save, names, t, tp, modeLabel, exNameLabel, exCueLabel } from "../../data/defaults.js";
import { findEx } from "../../data/exercises.js";
import { build } from "../../timer/mixed-workout.js";
import { startWorkout } from "../../timer/timer-engine.js";
import { GamificationEngine } from "../../gamification/challenges.js";
import { renderGeneratorCard, applyGeneratedWorkout } from "../../workouts/workout-generator.js";
import { renderQuickPresets, applyQuickPreset } from "../../workouts/workout-library.js";
import { openPick } from "../../workouts/custom-exercises.js";
import { normalizeEquipSelection } from "../../data/exercises.js";
import { exIcon, getSymbolSvg, ICONS } from "../components/icons.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { unlockAudio } from "../../audio/audio-manager.js";
import { triggerPwaInstall } from "../../platform/notifications.js";
import { toast } from "../components/toast.js";
import { renderSet } from "./settings-screen.js";
import { loadW, delW } from "../../workouts/saved-workouts.js";
import { say } from "../../audio/voice.js";
import { showView } from "../../app/navigation.js";
import { applyTheme } from "../theme.js";
import { applyLanguageChange } from "../../app/app.js";
import { startSndId, finalSndId, clampSignalVol, clampCdLevel, playStartSound, playFinalSound, setVolumePct, setCdLevelPct, setSignalVolPct } from "../../audio/audio-manager.js";
import { loadVoices, previewVoiceClip } from "../../audio/voice.js";
import { getTrainingDurationSec } from "../../timer/timer-display.js";
import { getCheckBadgeHtml } from "../components/icons.js";
import { toggleSet } from "./settings-screen.js";
import { getPresetAccentHex, selectThemePreset } from "../theme.js";
import { setEx, saveAndSetEx, delCustomEx } from "../../workouts/custom-exercises.js";
import { VOICE_DISABLED, VOICE_GENDER_MIGRATION_KEY, START_SND_KEY, FINAL_SND_KEY, TIMER_LAYOUT_KEY } from "../../data/defaults.js";

export function render(){
  $('#tabs').innerHTML=Object.keys(MODES).map(k=>`<button data-m="${k}" class="${k===state.cfg.mode?'on':''}">${esc(modeLabel(k))}</button>`).join('');
  const c=state.cfg[state.cfg.mode],E=names(),hd=$('#hdesc');
  if(hd){
    const line=(...parts)=>`<span class="hero-line">${parts.join('')}</span>`;
    const emptyLine='<span class="hero-line hero-line-empty" aria-hidden="true">&nbsp;</span>';
    const unit=txt=>`<span class="hero-unit">${esc(txt)}</span>`;
    const sep='<span class="hero-sep" aria-hidden="true">·</span>';
    let lines=[];
    if(state.cfg.mode==='emom'){
      const line1=line(unit(tp('unit.exercise',E.length)),sep,unit(tp('unit.round',c.d)));
      const line2=line(unit(t('train.heroWorkShort',{s:c.iv})),sep,unit(c.re>0?t('train.heroRestShort',{s:c.re}):t('train.heroRestOff')));
      const line3=line(unit(c.rs>0?t('train.heroSetRestShort',{s:c.rs}):t('train.heroSetRestOff')));
      lines=[line1,line2,line3];
    }else if(state.cfg.mode==='tab'&&state.activeGenMix){
      const mix=state.activeGenMix;
      const line1=line(unit(`${modeLabel('mix')}: ${tp('unit.exercise',E.length)}`),sep,unit(tp('unit.round',mix.d)));
      const line2=line(unit(`${modeLabel('emom')} ${mix.emom.iv}/${mix.emom.re}${t('common.secShort')}`),sep,unit(`${modeLabel('tab')} ${mix.tab.w}/${mix.tab.re}${t('common.secShort')}`));
      const line3=line(unit(mix.rs>0?t('train.heroSetRestShort',{s:mix.rs}):t('train.heroSetRestOff')));
      lines=[line1,line2,line3];
    }else if(state.cfg.mode==='tab'){
      const line1=line(unit(tp('unit.exercise',E.length)),sep,unit(tp('unit.round',c.d)));
      const line2=line(unit(t('train.heroWorkShort',{s:c.w})),sep,unit(c.re>0?t('train.heroRestShort',{s:c.re}):t('train.heroRestOff')));
      const line3=line(unit(c.rs>0?t('train.heroSetRestShort',{s:c.rs}):t('train.heroSetRestOff')));
      lines=[line1,line2,line3];
    }else if(state.cfg.mode==='amrap'){
      const line1=line(unit(tp('unit.exercise',E.length)),sep,unit(t('train.heroMaxRounds')));
      const line2=line(unit(tp('unit.minute',c.m)));
      lines=[line1,line2,emptyLine];
    }else{
      const line1=line(unit(t('train.heroOneShot')));
      const line2=line(unit(t('train.heroSetRestShort',{s:c.s})));
      lines=[line1,line2,emptyLine];
    }
    hd.innerHTML=lines.join('');
  }

  let h='<section class="card">';
  if(state.cfg.mode==='emom'||state.cfg.mode==='tab'){
    const wk=state.cfg.mode==='emom'?'iv':'w';
    const wlbl=state.cfg.mode==='emom'?t('train.workEmom'):t('train.workTab');
    h+=`<div class="pgrid">
      <div class="pbox">${ICONS.loop}<span>${esc(t('train.rounds'))}</span><b>${c.d}</b><div class="pstep"><button data-k="d" data-d="-1">−</button><button data-k="d" data-d="1">+</button></div></div>
      <div class="pbox">${ICONS.clock}<span>${esc(wlbl)}</span><b>${c[wk]} ${esc(t('common.secShort'))}</b><div class="pstep"><button data-k="${wk}" data-d="-1">−</button><button data-k="${wk}" data-d="1">+</button></div></div>
      <div class="pbox">${ICONS.pause}<span>${esc(t('train.restBetweenEx'))}</span><b>${c.re===0?esc(t('common.off')):c.re+' '+esc(t('common.secShort'))}</b><div class="pstep"><button data-k="re" data-d="-1">−</button><button data-k="re" data-d="1">+</button></div></div>
    </div>`;
    h+=`<div class="rs-row">
      <div class="rs-left"><div class="rs-ico">${ICONS.pause}</div><span>${esc(t('train.restBetweenRounds'))}</span></div>
      <div class="st"><button data-k="rs" data-d="-1">−</button><b>${c.rs===0?esc(t('common.off')):c.rs+' '+esc(t('common.secShort'))}</b><button data-k="rs" data-d="1">+</button></div>
    </div>`;
  }else if(state.cfg.mode==='amrap'){
    h+=`<div class="pgrid p1"><div class="pbox">${ICONS.clock}<span>${esc(t('train.totalMin'))}</span><b>${c.m} ${esc(t('common.min').toLowerCase())}</b><div class="pstep"><button data-k="m" data-d="-1">−</button><button data-k="m" data-d="1">+</button></div></div></div>`;
  }else{
    h+=`<div class="pgrid p1"><div class="pbox">${ICONS.pause}<span>${esc(t('train.setRest'))}</span><b>${c.s} ${esc(t('common.secShort'))}</b><div class="pstep"><button data-k="s" data-d="-1">−</button><button data-k="s" data-d="1">+</button></div></div></div>`;
    h+='<div class="pre">'+[30,60,90,120,180].map(s=>`<button data-p="${s}">${s} s</button>`).join('')+'</div>';
  }
  h+='</section>';

  if(state.cfg.mode!=='rest'){
    h+=`<div class="ex-head"><b>${esc(state.cfg.mode==='amrap'?t('train.circuitEx'):t('train.yourEx'))}</b><button class="add-pill" data-add="1"><i>+</i>${esc(t('train.addEx'))}</button></div>`;
    h+='<div class="ex-list" id="ex-list">'+state.cfg.ex.map((e,i)=>{
      const exMeta=findEx(e);
      const easierEx=exMeta&&exMeta.easier?findEx(exMeta.easier):null;
      const harderEx=exMeta&&exMeta.harder?findEx(exMeta.harder):null;
      const showProg=Boolean(exMeta);
      return `<div class="ex-item" data-idx="${i}">
        <div class="ex-main">
          <span class="ex-num">${i+1}</span>
          <span class="ex-sil">${exIcon(e)}</span>
          <button class="exb" data-pick="${i}">${esc(exNameLabel(e))||esc(t('train.pickEx'))}</button>
          <div class="ex-act">
            <button class="btn-trash" data-x="${i}" aria-label="${esc(t('common.delete'))}">${ICONS.trash}</button>
            <span class="drag-handle" role="button" tabindex="0" aria-label="${esc(t('common.move'))}">${ICONS.grip}</span>
          </div>
        </div>
        ${showProg?`<div class="ex-prog">
          <button type="button" class="ex-prog-btn" data-stepex="${i}" data-dir="-1"${easierEx?` title="${esc(exNameLabel(easierEx.name))}"`:` disabled aria-disabled="true"`}>${esc(t('train.easier'))}</button>
          <button type="button" class="ex-prog-btn" data-stepex="${i}" data-dir="1"${harderEx?` title="${esc(exNameLabel(harderEx.name))}"`:` disabled aria-disabled="true"`}>${esc(t('train.harder'))}</button>
          <span class="ex-lvl">${esc(t('train.levelTag',{lvl:exMeta.lvl}))}</span>
        </div>`:''}
      </div>`;
    }).join('')+'</div>';
  }

  const phPreview=build();
  const tot=getTrainingDurationSec(phPreview);
  const xpEst=GamificationEngine.estimateWorkoutXp({mode:state.cfg.mode,phases:phPreview,totalSec:tot,config:state.cfg});
  const checks=[];
  if(state.cfg.mode==='tab'&&state.activeGenMix){
    checks.push(tp('train.chkExPerRound',E.length));
    checks.push(`${modeLabel('emom')} ${state.activeGenMix.emom.iv}/${state.activeGenMix.emom.re} s`);
    checks.push(`${modeLabel('tab')} ${state.activeGenMix.tab.w}/${state.activeGenMix.tab.re} s`);
    if(state.activeGenMix.rs>0)checks.push(t('train.chkSetRest',{s:state.activeGenMix.rs}));
    checks.push(tp('unit.round',state.activeGenMix.d));
  }else if(state.cfg.mode==='emom'||state.cfg.mode==='tab'){
    checks.push(tp('train.chkExPerRound',E.length));
    checks.push(t('train.chkLoad',{s:state.cfg.mode==='emom'?c.iv:c.w}));
    if(c.re>0)checks.push(t('train.chkRest',{s:c.re}));
    if(c.rs>0)checks.push(t('train.chkSetRest',{s:c.rs}));
    checks.push(tp('unit.round',c.d));
  }else if(state.cfg.mode==='amrap'){
    checks.push(t('train.chkCircuit',{n:E.length}),t('train.chkTimeLimit',{m:c.m}));
  }else{
    checks.push(t('train.chkRecovery',{s:c.s}));
  }

  let xpNote=t('train.xpNoteBonus');
  if(xpEst.isRestOnly)xpNote=t('train.xpNoteRest');
  else if(!xpEst.meetsMinDuration)xpNote=t('train.xpNoteMin');
  else if(xpEst.totalEarned===0&&xpEst.capReached)xpNote=t('train.xpNoteCap');
  else if(xpEst.firstOfDayBonus>0)xpNote=t('train.xpNoteFirst');

  h+=`<div class="sum-card">
    <div class="sum-left">
      <svg class="sum-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M10 2h4"/></svg>
      <div>
        <div class="sum-lbl">${esc(t('train.totalDuration'))}</div>
        <div class="sum-val">${fmt(tot)}</div>
        <div class="sum-unit">${esc(t('common.minutes'))}</div>
      </div>
    </div>
    <div class="sum-div"></div>
    <ul class="sum-chk">${checks.map(txt=>`<li>${getCheckBadgeHtml('is-accent')}<span>${esc(txt)}</span></li>`).join('')}</ul>
    <div class="sum-xp-bar">
      <div class="sum-xp-meta">
        <b>${esc(t('train.xpReward'))}</b>
        <small>${esc(xpNote)}</small>
      </div>
      <span class="sum-xp-pill ${xpEst.totalEarned>0?'':'zero'}">${getSymbolSvg('bolt','bolt')}<span>+\u00a0${xpEst.totalEarned}\u00a0XP</span></span>
    </div>
  </div>`;

  h+=`<button class="big" id="go"><span>▶</span><span>${esc(t('train.start'))}</span></button>`;
  h+=`<p class="tip">ⓘ ${esc(t('train.tipPrefix'))} ${esc(pickWorkoutTip(false))}</p>`;
  $('#cfg').innerHTML=h;
  $('#go').onclick=startWorkout;
  renderQuickPresets();
  save();
}

export const WORKOUT_TIPS=[
  'Bleib in Bewegung und nutze die Pausen aktiv!',
  'Plane feste Rest Days ein – Erholung und Superkompensation machen dich stärker.',
  'Saubere Technik geht immer vor Tempo – Qualität schlägt jede Hektik.',
  'Starte nicht mit Vollgas in Runde 1 – wähle ein gleichmäßiges Pacing bis zum Schluss.',
  'Halte in jeder Minute mindestens 15–20 Sekunden Pufferzeit zum Durchatmen frei.',
  'Atme kontrolliert aus bei Belastung und halte deine Rumpfspannung stabil.',
  'Wärme Gelenke und Schultern kurz auf, bevor du in intensive Sätze gehst.',
  'Konstante Wiederholungszahlen in allen Runden bringen mehr als ein zu schneller Start.',
  'Steigere Umfang oder Gewicht schrittweise von Woche zu Woche statt auf einmal.',
  'Achte auch unter Ermüdung auf volle Bewegungsamplitude und saubere Ausführung.'
];
// state.lastTipIdx and curTipIdx live in state
try{
  const savedTip=parseInt(localStorage.getItem('emom-last-tip')||'-1',10);
  if(Number.isInteger(savedTip)&&savedTip>=0&&savedTip<WORKOUT_TIPS.length)state.lastTipIdx=savedTip;
}catch(e){}
export function pickWorkoutTip(forceChange=true){
  if(!forceChange&&state.curTipIdx>=0&&state.curTipIdx<WORKOUT_TIPS.length)return t('tip.w'+state.curTipIdx,undefined,WORKOUT_TIPS[state.curTipIdx]);
  if(WORKOUT_TIPS.length<=1){state.curTipIdx=0;return t('tip.w0',undefined,WORKOUT_TIPS[0]||'');}
  let next;
  do{next=Math.floor(Math.random()*WORKOUT_TIPS.length);}while(next===state.lastTipIdx);
  state.lastTipIdx=next;
  state.curTipIdx=next;
  try{localStorage.setItem('emom-last-tip',String(next));}catch(e){}
  return t('tip.w'+next,undefined,WORKOUT_TIPS[next]);
}

export function adj(k,d){
  state.activeGenMix=null;
  const f=LIMITS[state.cfg.mode][k];
  if(!f)return;
  state.cfg[state.cfg.mode][k]=Math.max(f[0],Math.min(f[1],state.cfg[state.cfg.mode][k]+d*f[2]));
}

/* Flüssige Finger- & Maus-Sortierung über den Drei-Striche-Griff */
(function(){
  let drag=null;

  function beginDrag(handle,clientY,pid){
    const list=$('#ex-list');
    if(!list)return;
    const items=[...list.querySelectorAll('.ex-item')];
    const from=items.indexOf(handle.closest('.ex-item'));
    if(from<0)return;
    const rects=items.map(el=>el.getBoundingClientRect());
    const step=rects.length>1?rects[1].top-rects[0].top:rects[0].height+8;
    drag={pid,from,to:from,startY:clientY,items,rects,step};
    items[from].classList.add('dragging');
  }

  function moveDrag(clientY){
    if(!drag)return;
    const dy=clientY-drag.startY;
    const el=drag.items[drag.from];
    el.style.transform=`translateY(${dy}px) scale(1.02)`;
    const center=drag.rects[drag.from].top+drag.rects[drag.from].height/2+dy;
    let to=drag.from;
    for(let i=0;i<drag.rects.length;i++){
      const mid=drag.rects[i].top+drag.rects[i].height/2;
      if(i<drag.from&&center<mid){to=i;break;}
      if(i>drag.from&&center>mid){to=i;}
    }
    if(to!==drag.to){
      drag.to=to;
      drag.items.forEach((it,i)=>{
        if(i===drag.from)return;
        let shift=0;
        if(drag.from<to&&i>drag.from&&i<=to)shift=-drag.step;
        else if(drag.from>to&&i>=to&&i<drag.from)shift=drag.step;
        it.style.transform=shift?`translateY(${shift}px)`:'';
        const num=it.querySelector('.ex-num');
        if(num)num.textContent=String(i+(shift>0?1:shift<0?-1:0)+1);
      });
      const activeNum=el.querySelector('.ex-num');
      if(activeNum)activeNum.textContent=String(to+1);
    }
  }

  function finishDrag(){
    if(!drag)return;
    const {from,to,items}=drag;
    drag=null;
    items.forEach(it=>{it.classList.remove('dragging');it.style.transform='';});
    if(from!==to){
      const [moved]=state.cfg.ex.splice(from,1);
      state.cfg.ex.splice(to,0,moved);
      save();
      render();
    }
  }

  function onTouchMoveDrag(e){
    if(!drag||drag.pid!=='touch'||!e.touches.length)return;
    e.preventDefault();
    moveDrag(e.touches[0].clientY);
  }
  function onTouchEndDrag(){
    document.removeEventListener('touchmove',onTouchMoveDrag);
    document.removeEventListener('touchend',onTouchEndDrag);
    document.removeEventListener('touchcancel',onTouchEndDrag);
    if(drag&&drag.pid==='touch')finishDrag();
  }

  document.addEventListener('touchstart',e=>{
    const h=e.target.closest('.drag-handle');
    if(!h||e.touches.length!==1)return;
    e.preventDefault();
    beginDrag(h,e.touches[0].clientY,'touch');
    document.addEventListener('touchmove',onTouchMoveDrag,{passive:false});
    document.addEventListener('touchend',onTouchEndDrag);
    document.addEventListener('touchcancel',onTouchEndDrag);
  },{passive:false});

  document.addEventListener('mousedown',e=>{
    const h=e.target.closest('.drag-handle');
    if(!h||e.button!==0)return;
    e.preventDefault();
    beginDrag(h,e.clientY,'mouse');
  });

  document.addEventListener('mousemove',e=>{
    if(!drag||drag.pid!=='mouse')return;
    e.preventDefault();
    moveDrag(e.clientY);
  });

  document.addEventListener('mouseup',()=>{if(drag&&drag.pid==='mouse')finishDrag();});
})();

export function resetMainScroll(){
  const m=$('#setup');
  if(m&&m.scrollTop)m.scrollTo({top:0,behavior:'auto'});
  window.scrollTo({top:0,behavior:'auto'});
}


export function bindTrainScreenControls() {
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='sback'){triggerHaptic('medium');state.sp.page='main';renderSet();resetMainScroll();return;}
  const d=b.dataset;
  if(d.genmode){triggerHaptic('tick');state.genCfg.mode=d.genmode;state.genOpen=true;renderGeneratorCard();return;}
  if(d.genpace){triggerHaptic('tick');state.genCfg.pace=d.genpace;state.genOpen=true;renderGeneratorCard();return;}
  if(d.genlvl!==undefined){triggerHaptic('tick');state.genCfg.level=+d.genlvl;state.genOpen=true;renderGeneratorCard();return;}
  if(d.geneq){
    triggerHaptic('tick');
    const cur=normalizeEquipSelection(state.genCfg.equipment);
    const key=d.geneq;
    if(cur.includes(key)){
      if(cur.length>1)state.genCfg.equipment=cur.filter(x=>x!==key);
      else toast(t('gen.equipMin'));
    }else{
      state.genCfg.equipment=normalizeEquipSelection([...cur,key]);
    }
    state.genOpen=true;renderGeneratorCard();return;
  }
  if(d.gengoal){triggerHaptic('tick');state.genCfg.goal=d.gengoal;state.genOpen=true;renderGeneratorCard();return;}
  if(d.genmin!==undefined){triggerHaptic('tick');state.genCfg.minutes=+d.genmin;state.genOpen=true;renderGeneratorCard();return;}
  if(d.gengo){triggerHaptic('medium');applyGeneratedWorkout();showView('train');return;}
  if(d.qpre){triggerHaptic('medium');applyQuickPreset(d.qpre);showView('train');return;}
  if(d.pwainstall){triggerHaptic('medium');triggerPwaInstall();return;}
  if(d.stepex!==undefined){
    e.stopPropagation();
    if(b.disabled||b.getAttribute('aria-disabled')==='true')return;
    const idx=Number.parseInt(d.stepex,10),dir=Number.parseInt(d.dir,10);
    if(!Number.isInteger(idx)||idx<0||idx>=state.cfg.ex.length||(dir!==-1&&dir!==1))return;
    const cur=findEx(state.cfg.ex[idx]);
    const nextId=cur?(dir<0?cur.easier:cur.harder):null;
    const nextEx=nextId?findEx(nextId):null;
    if(nextEx&&cur&&nextEx.id!==cur.id){
      triggerHaptic('medium');
      state.cfg.ex[idx]=nextEx.name;
      state.activeWorkoutName='';
      render();
      toast(exNameLabel(nextEx.name));
    }
    return;
  }
  if(d.m){triggerHaptic('tick');state.activeGenMix=null;if(state.cfg.mode!==d.m){state.activeWorkoutName='';if(d.m==='emom')state.cfg.emom=Object.assign({},DEF().emom);}state.cfg.mode=d.m;pickWorkoutTip(true);render();}
  else if(d.k){triggerHaptic('medium');adj(d.k,+d.d);render();}
  else if(d.p){triggerHaptic('medium');state.cfg.rest.s=+d.p;render();}
  else if(d.x!==undefined){triggerHaptic('medium');state.cfg.ex.splice(+d.x,1);render();}
  else if(d.add){triggerHaptic('tick');openPick(-1);}
  else if(d.pick!==undefined){triggerHaptic('tick');openPick(+d.pick);}
  else if(d.chip!==undefined){triggerHaptic('medium');setEx(d.chip);}
  else if(d.delcust!==undefined){triggerHaptic('medium');delCustomEx(+d.delcust);}
  else if(d.ok){triggerHaptic('medium');setEx($('#cust').value);}
  else if(d.saveex){triggerHaptic('medium');saveAndSetEx($('#cust').value);}
  else if(d.view){triggerHaptic('tick');showView(d.view);}
  else if(d.go){if(VOICE_DISABLED&&(d.go==='voice'||d.go==='rate'))return;triggerHaptic('tick');state.sp.page=d.go;renderSet();if(d.go==='voice')loadVoices(renderSet);resetMainScroll();}
  else if(d.st){triggerHaptic('tick');state.sp.tab=d.st;renderSet();}
  else if(d.tg)toggleSet(d.tg);
  else if(d.act==='dreset'){
    triggerHaptic('medium');
    const x=DEF();
    state.cfg.theme=x.theme;state.cfg.acc=x.acc;state.cfg.num=x.num;state.cfg.intro=x.intro;state.cfg.showCues=x.showCues;state.cfg.showPacingSector=x.showPacingSector;state.cfg.layout=x.layout;state.cfg.font=x.font;state.cfg.pc=x.pc;
    try{localStorage.removeItem(TIMER_LAYOUT_KEY);}catch(err){}
    applyTheme();renderSet();save();toast(t('settings.designResetToast'));
  }
  else if(d.lang){triggerHaptic('medium');applyLanguageChange(d.lang);}
  else if(d.vgender!==undefined){if(VOICE_DISABLED)return;unlockAudio();triggerHaptic('medium');state.cfg.voiceGender=d.vgender==='w'?'w':'m';state.cfg.voiceGenderTouched=true;try{localStorage.setItem(VOICE_GENDER_MIGRATION_KEY,'1');}catch(_){}save();renderSet();previewVoiceClip(state.cfg.voiceGender);}
  else if(d.vtest!==undefined){if(VOICE_DISABLED)return;unlockAudio();triggerHaptic('medium');previewVoiceClip(d.vtest);}
  else if(d.vk!==undefined){if(VOICE_DISABLED)return;unlockAudio();triggerHaptic('medium');state.cfg.voiceName=d.vk;save();renderSet();say(t('voice.preview'),true);}
  else if(d.pr!==undefined){triggerHaptic('medium');state.cfg.prep=+d.pr;save();renderSet();}
  else if(d.fn){triggerHaptic('medium');state.cfg.font=d.fn;applyTheme();save();renderSet();}
  else if(d.wl!==undefined){triggerHaptic('medium');loadW(d.wl,false);}
  else if(d.ws!==undefined){triggerHaptic('medium');loadW(d.ws,true);}
  else if(d.wd!==undefined){triggerHaptic('medium');delW(d.wd);}
  else if(d.th){triggerHaptic('medium');selectThemePreset(d.th);renderSet();save();}
  else if(d.thcustom){
    triggerHaptic('medium');
    if(!state.cfg.acc)state.cfg.acc=getPresetAccentHex();
    applyTheme();renderSet();save();
  }
  else if(d.nm){triggerHaptic('medium');state.cfg.num=d.nm;applyTheme();renderSet();save();}
  else if(d.accmode){
    triggerHaptic('medium');
    if(d.accmode==='theme'){state.cfg.acc='';}
    else if(!state.cfg.acc){state.cfg.acc=getPresetAccentHex();}
    applyTheme();renderSet();save();
  }
  else if(d.sw){triggerHaptic('medium');state.cfg.acc=d.sw;applyTheme();renderSet();save();}
  else if(d.rt){triggerHaptic('medium');state.cfg.rate=+d.rt;renderSet();save();}
  else if(d.sn){unlockAudio();triggerHaptic('medium');state.cfg.startSnd=startSndId(d.sn);renderSet();save();playStartSound('preview',state.cfg.startSnd,true);}
  else if(d.sstart){unlockAudio();triggerHaptic('medium');state.cfg.startSnd=startSndId(d.sstart);try{localStorage.setItem(START_SND_KEY,state.cfg.startSnd);}catch(err){}renderSet();save();playStartSound('preview',state.cfg.startSnd,true);}
  else if(d.sfinal){unlockAudio();triggerHaptic('medium');state.cfg.finalSnd=finalSndId(d.sfinal);try{localStorage.setItem(FINAL_SND_KEY,state.cfg.finalSnd);}catch(err){}renderSet();save();playFinalSound(state.cfg.finalSnd,true);}
  else if(d.stest){
    unlockAudio();
    triggerHaptic('medium');
    const parts=d.stest.split(':');
    if(parts[0]==='start')playStartSound('preview',parts[1],true);
    else if(parts[0]==='final')playFinalSound(parts[1],true);
  }
  else if(d.tp){unlockAudio();triggerHaptic('medium');playStartSound('preview',d.tp,true);}
  else if(d.lay){triggerHaptic('medium');state.cfg.layout=d.lay;try{localStorage.setItem(TIMER_LAYOUT_KEY,state.cfg.layout);}catch(err){}applyTheme();renderSet();}
  else if(d.volstep!==undefined){
    unlockAudio();
    triggerHaptic('medium');
    const cur=Math.round((state.cfg.vol==null?1:state.cfg.vol)*100);
    setVolumePct(cur+(+d.volstep),true);
  }
  else if(d.sigvolstep!==undefined){
    unlockAudio();
    triggerHaptic('medium');
    const cur=Math.round(clampSignalVol(state.cfg.signalVol)*100);
    setSignalVolPct(cur+(+d.sigvolstep),true);
  }
  else if(d.cdlvlstep!==undefined){
    unlockAudio();
    triggerHaptic('medium');
    const cur=Math.round(clampCdLevel(state.cfg.cdLevel)*100);
    setCdLevelPct(cur+(+d.cdlvlstep),true);
  }
});

/* Audio + Sprache */
}
