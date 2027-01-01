/**
 * Workout history list modal and workout detail modal.
 */
import { state } from "../../core/state.js";
import { $, esc, fmtRunTot } from "../../core/utils.js";
import { EmomI18n, t, tp, modeLabel, exNameLabel, extTypeLabel } from "../../data/defaults.js";
import { loadHistory, loadExternalActivities, resolveWorkoutDetailExercises, getEntryExercises } from "../../workouts/workout-history.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { presetDisplayTitle } from "../../data/defaults.js";
import { exIcon, getSymbolSvg } from "../components/icons.js";
import { pad, fmt } from "../../core/utils.js";
import { MODES } from "../../data/defaults.js";

export function fmtHistoryDate(iso){
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '';
  try{
    const datePart=d.toLocaleDateString(EmomI18n.getDateLocale(),{day:'2-digit',month:'2-digit',year:'numeric'});
    return `${datePart} · ${pad(d.getHours())}:${pad(d.getMinutes())}${t('hist.timeSuffix')}`;
  }catch(_){
    return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}${t('hist.timeSuffix')}`;
  }
}
export function renderHistoryCount(){
  const el=$('#hist-count');
  if(!el)return;
  const n=loadHistory().length;
  el.textContent=tp('unit.session',n);
}

export function openHistoryModal(){
  const modal=$('#hist-modal'),sheet=$('#hist-msheet');
  if(!modal||!sheet)return;
  const list=loadHistory();
  const countTxt=list.length===0?t('hist.none'):tp('unit.sessionDone',list.length);
  const listHtml=list.length?list.map(item=>{
    const m=item.mode||'emom';
    const r=Number(item.rounds)||1;
    const roundLbl=m==='amrap'?tp('unit.amrapRound',r):(m==='rest'?t('train.setRest'):tp('unit.round',r));
    const dur=item.durationFormatted||fmt(Number(item.durationSec)||0);
    const plannedDur=Number(item.plannedSec)||0;
    const xp=Math.max(0,Number(item.xpEarned)||0);
    const st=item.xpStatus||'';
    const metaTxt=(plannedDur>0&&(st==='too_short'||st==='incomplete_zero'||st==='reduced'))
      ?`${t('gam.sumActPlan',{act:dur,plan:fmt(plannedDur)})} · ${roundLbl}`
      :`${dur} ${t('common.min')} · ${roundLbl}`;
    let badgeHtml='';
    if(st==='too_short'||st==='incomplete_zero'){
      badgeHtml=`<span class="hist-badge warn">${esc(item.xpReason||t('hist.reasonZero'))}</span>`;
    }else if(st==='reduced'){
      badgeHtml=`<span class="hist-badge partial">${esc(item.xpReason||t('hist.reasonPartial'))}</span>`;
    }
    return `<button type="button" class="hist-item hist-item-btn" data-wdet-id="${esc(item.id||'')}" data-wdet-date="${esc(item.dateISO||'')}" data-wdet-title="${esc(item.title||'')}">
      <div class="hist-main">
        <div class="hist-title">${esc(item.title||t('timer.modeFallbackEmom'))}</div>
        <div class="hist-date">${esc(fmtHistoryDate(item.dateISO))}</div>
        <div class="hist-meta">${esc(metaTxt)}</div>
        ${badgeHtml}
      </div>
      <div class="hist-item-r">
        <span class="hist-xp ${xp>0?'':'zero'}">${getSymbolSvg('bolt','bolt')}<span>+\u00a0${xp}\u00a0XP</span></span>
        <i class="chev" aria-hidden="true"></i>
      </div>
    </button>`;
  }).join(''):`<div class="hist-empty"><b>${esc(t('hist.emptyTitle'))}</b><small>${esc(t('hist.emptySub'))}</small></div>`;

  sheet.innerHTML=`
    <div class="rank-gal-head">
      <div>
        <h2 id="hist-mtitle">${esc(t('hist.title'))}</h2>
        <div class="rank-gal-sub">${esc(countTxt)}</div>
      </div>
      <button type="button" class="rank-gal-x" id="hist-close" aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <div class="hist-list">${listHtml}</div>`;
  modal.hidden=false;
  triggerHaptic('tick');
}
export function closeHistoryModal(){
  const modal=$('#hist-modal');
  if(modal&&!modal.hidden){modal.hidden=true;triggerHaptic('medium');}
}

export function openWorkoutDetailModal(item){
  const modal=$('#wdet-modal'),sheet=$('#wdet-msheet');
  if(!modal||!sheet||!item)return;
  state.activeWorkoutDetailEntry=item;
  const md=Object.prototype.hasOwnProperty.call(MODES,item.mode)?String(item.mode):'emom';
  const modeLbl=modeLabel(md)||'EMOM';
  const dur=item.durationFormatted||fmt(Number(item.durationSec)||0);
  const planned=Number(item.plannedSec)||0;
  const durVal=(planned>0&&planned!==Number(item.durationSec))?`${dur} / ${fmt(planned)}`:`${dur} ${t('common.min')}`;

  const exList=resolveWorkoutDetailExercises(item);
  const exHtml=exList.length
    ?`<div class="wdet-ex-head">${esc(t('wdet.exercisesCount',{n:exList.length}))}</div><div class="wdet-ex-list">${exList.map((ex,idx)=>`
      <div class="wdet-ex-item">
        <span class="wdet-ex-num">${idx+1}</span>
        <span class="wdet-ex-sil" aria-hidden="true">${exIcon(ex.name)}</span>
        <div class="wdet-ex-body">
          <div class="wdet-ex-name">${esc(exNameLabel(ex.name))}</div>
          ${ex.detail?`<div class="wdet-ex-sub">${esc(ex.detail)}</div>`:''}
        </div>
      </div>`).join('')}</div>`
    :`<div class="wdet-empty">${esc(md==='rest'?t('wdet.emptyRest'):t('wdet.emptyNone'))}</div>`;

  sheet.innerHTML=`
    <div class="rank-gal-head">
      <div>
        <h2 id="wdet-mtitle">${esc(presetDisplayTitle(item.title||modeLbl))}</h2>
        <div class="wdet-top-meta">
          <span class="cal-entry-tag">${esc(modeLbl)}</span>
          <span class="rank-gal-sub" style="margin-top:0">${esc(fmtHistoryDate(item.dateISO))}</span>
        </div>
      </div>
      <button type="button" class="rank-gal-x" id="wdet-close" aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <div class="wdet-dur-card"><small>${esc(t('wdet.totalDuration'))}</small><b>${esc(durVal)}</b></div>
    ${exHtml}
    <button type="button" class="gam-btn" id="wdet-restart">${esc(t('wdet.restart'))}</button>`;
  modal.hidden=false;
  triggerHaptic('tick');
}
export function closeWorkoutDetailModal(){
  const modal=$('#wdet-modal');
  state.activeWorkoutDetailEntry=null;
  if(modal&&!modal.hidden){modal.hidden=true;triggerHaptic('light');}
}
