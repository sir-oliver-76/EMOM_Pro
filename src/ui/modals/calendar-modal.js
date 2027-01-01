/**
 * Training calendar modal and external activity entry modal.
 */
import { state } from "../../core/state.js";
import { $, esc, pad, fmtRunTot, toLocalDayKey } from "../../core/utils.js";
import { EXT_TYPES, t, tp, modeLabel, extTypeLabel } from "../../data/defaults.js";
import { loadHistory, loadExternalActivities, saveExternalActivities, sanitizeExternalActivity, syncExternalActivityImpact, getEntryExercises } from "../../workouts/workout-history.js";
import { bumpUnsavedBackupChanges } from "../../core/storage.js";
import { GamificationEngine } from "../../gamification/challenges.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { toast } from "../components/toast.js";
import { EmomI18n } from "../../data/defaults.js";
import { presetDisplayTitle } from "../../data/defaults.js";
import { fmt } from "../../core/utils.js";
import { ICONS } from "../components/icons.js";

export function renderCalendarSummarySub(){
  const el=$('#cal-sub');
  if(!el)return;
  const now=new Date();
  const ym=`${now.getFullYear()}-${pad(now.getMonth()+1)}-`;
  const activeSet=new Set();
  loadHistory().forEach(h=>{
    if(!h||!h.dateISO)return;
    const k=toLocalDayKey(h.dateISO);
    if(k.startsWith(ym))activeSet.add(k);
  });
  loadExternalActivities().forEach(x=>{
    if(x&&x.date&&x.date.startsWith(ym))activeSet.add(x.date);
  });
  const cnt=activeSet.size;
  el.textContent=cnt===0?t('work.calSub'):tp('cal.activeDays',cnt);
}

export const getCalMonthNames=()=>t('cal.months',undefined,'Januar,Februar,März,April,Mai,Juni,Juli,August,September,Oktober,November,Dezember').split(',');
export const getCalWeekdayFull=()=>t('cal.weekdaysFull',undefined,'Sonntag,Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag').split(',');
export const getCalWeekdayShort=()=>t('cal.weekdaysShort',undefined,'Mo,Di,Mi,Do,Fr,Sa,So').split(',');

export function fmtDeDayLabel(key){
  const p=String(key||'').split('-').map(Number);
  if(p.length!==3||p.some(Number.isNaN))return key;
  const d=new Date(p[0],p[1]-1,p[2]);
  const wfs=getCalWeekdayFull(),ms=getCalMonthNames();
  if(EmomI18n.getLocale()==='de')return `${wfs[d.getDay()]||''}, ${p[2]}. ${ms[p[1]-1]||''} ${p[0]}`;
  return `${wfs[d.getDay()]||''}, ${ms[p[1]-1]||''} ${p[2]}, ${p[0]}`;
}
export function fmtDeShortDate(key){
  const p=String(key||'').split('-').map(Number);
  if(p.length!==3||p.some(Number.isNaN))return key;
  try{
    return new Date(p[0],p[1]-1,p[2]).toLocaleDateString(EmomI18n.getDateLocale(),{day:'2-digit',month:'2-digit',year:'numeric'});
  }catch(_){
    return `${pad(p[2])}.${pad(p[1])}.${p[0]}`;
  }
}
export function renderCalendarModal(){
  const sheet=$('#cal-msheet');
  if(!sheet)return;
  const now=new Date();
  const curY=now.getFullYear(),curM=now.getMonth(),todayKey=toLocalDayKey(now);
  const y=state.calState.year,m=state.calState.month;
  const calMonths=getCalMonthNames(),calWkShort=getCalWeekdayShort();
  const ymPrefix=`${y}-${pad(m+1)}-`;
  const daysInMonth=new Date(y,m+1,0).getDate();
  const firstDow=(new Date(y,m,1).getDay()+6)%7;

  if(!state.calState.selected||!state.calState.selected.startsWith(ymPrefix)||state.calState.selected>todayKey){
    if(y===curY&&m===curM)state.calState.selected=todayKey;
    else if(y<curY||(y===curY&&m<curM))state.calState.selected=`${ymPrefix}01`;
    else state.calState.selected='';
  }

  const appByDay=new Map();
  loadHistory().forEach(h=>{
    if(!h||!h.dateISO)return;
    const k=toLocalDayKey(h.dateISO);
    if(!k||!k.startsWith(ymPrefix))return;
    const rec=appByDay.get(k)||{sec:0,items:[]};
    rec.sec+=Math.max(0,Number(h.durationSec)||0);
    rec.items.push(h);
    appByDay.set(k,rec);
  });
  const extByDay=new Map();
  loadExternalActivities().forEach(x=>{
    if(!x||!x.date||!x.date.startsWith(ymPrefix))return;
    const rec=extByDay.get(x.date)||{min:0,items:[]};
    rec.min+=Math.max(1,Number(x.durationMin)||0);
    rec.items.push(x);
    extByDay.set(x.date,rec);
  });

  let activeDaysMonth=0,appSecMonth=0,extMinMonth=0;
  for(let day=1;day<=daysInMonth;day++){
    const k=`${ymPrefix}${pad(day)}`;
    const a=appByDay.get(k),ex=extByDay.get(k);
    if(a)appSecMonth+=a.sec;
    if(ex)extMinMonth+=ex.min;
    if((a||ex)&&k<=todayKey)activeDaysMonth++;
  }
  const appMinMonth=appSecMonth>0?Math.max(1,Math.round(appSecMonth/60)):0;

  let cellsHtml='';
  for(let i=0;i<firstDow;i++)cellsHtml+='<span class="cal-pad" aria-hidden="true"></span>';
  for(let day=1;day<=daysInMonth;day++){
    const k=`${ymPrefix}${pad(day)}`;
    const isFuture=k>todayKey;
    const isToday=k===todayKey;
    const isSel=k===state.calState.selected;
    const a=appByDay.get(k),ex=extByDay.get(k);
    const appMin=a&&a.sec>0?Math.max(1,Math.round(a.sec/60)):0;
    const extMin=ex?ex.min:0;
    const hasApp=!!a,hasExt=!!ex;
    let kindCls='rest';
    if(hasApp&&hasExt)kindCls='both';
    else if(hasApp)kindCls='app';
    else if(hasExt)kindCls='ext';
    const cls=['cal-day',kindCls,isToday?'today':'',isSel?'selected':'',isFuture?'future':''].filter(Boolean).join(' ');
    const minsSum=appMin+extMin;
    const minLbl=(!isFuture&&(hasApp||hasExt))?`${minsSum}m`:'';
    const dotHtml=(hasApp&&hasExt&&!isFuture)?'<span class="cal-both-dot" aria-hidden="true"></span>':'';
    cellsHtml+=`<button type="button" class="${cls}" data-cal-day="${k}"${isFuture?' disabled tabindex="-1" aria-disabled="true"':''} aria-pressed="${isSel?'true':'false'}">${dotHtml}<span class="cal-dnum">${day}</span><span class="cal-dmin">${minLbl}</span></button>`;
  }

  const showTodayBtn=y!==curY||m!==curM||state.calState.selected!==todayKey;
  let detailHtml='';
  if(state.calState.selected&&state.calState.selected<=todayKey){
    const sk=state.calState.selected;
    const sa=appByDay.get(sk),sex=extByDay.get(sk);
    const sAppMin=sa&&sa.sec>0?Math.max(1,Math.round(sa.sec/60)):0;
    const sExtMin=sex?sex.min:0;
    const statusTxt=(sa&&sex)?t('cal.statusBoth'):(sa?t('cal.statusApp'):(sex?t('cal.statusExt'):t('cal.statusRest')));
    const dayHeadTxt=fmtDeDayLabel(sk)+(sk===todayKey?t('cal.todaySuffix'):'');
    const appEntriesHtml=(sa?sa.items:[]).map(item=>{
      const md=item.mode||'emom';
      const r=Number(item.rounds)||1;
      const roundLbl=md==='amrap'?tp('unit.amrapRound',r):(md==='rest'?t('work.restTimerSub'):tp('unit.round',r));
      const dur=item.durationFormatted||fmt(Number(item.durationSec)||0);
      const xp=Math.max(0,Number(item.xpEarned)||0);
      return `<button type="button" class="cal-entry-item cal-entry-btn" data-wdet-id="${esc(item.id||'')}" data-wdet-date="${esc(item.dateISO||'')}" data-wdet-title="${esc(item.title||'')}">
        <div class="cal-entry-main">
          <div class="cal-entry-top">
            <span class="cal-entry-tag">${esc(modeLabel(md)||'EMOM')}</span>
            <span class="cal-entry-title">${esc(presetDisplayTitle(item.title||t('cal.appEntryFallback')))}</span>
          </div>
          <div class="cal-entry-meta">${esc(dur)} ${esc(t('common.min'))} · ${esc(roundLbl)}${xp>0?` · +${xp}\u00a0XP`:''}</div>
        </div>
        <i class="chev" aria-hidden="true"></i>
      </button>`;
    }).join('');
    const extEntriesHtml=(sex?sex.items:[]).map(item=>`
      <div class="cal-entry-item ext">
        <div class="cal-entry-main">
          <div class="cal-entry-top">
            <span class="cal-entry-tag ext">${esc(t('cal.extShort'))}</span>
            <span class="cal-entry-title">${esc(extTypeLabel(item.type))}</span>
          </div>
          <div class="cal-entry-meta">${item.durationMin} ${esc(t('common.min'))}${item.note?` · ${esc(item.note)}`:''}</div>
        </div>
        <button type="button" class="btn-trash cal-del-btn" data-cal-del="${esc(item.id)}" aria-label="${esc(t('cal.delExtAria'))}">${ICONS.trash}</button>
      </div>`).join('');
    const entriesBody=(appEntriesHtml||extEntriesHtml)?(appEntriesHtml+extEntriesHtml):`<div class="cal-empty-day">${esc(t('cal.restDayEmpty'))}</div>`;
    detailHtml=`<div class="cal-detail">
      <div class="cal-det-head">
        <div>
          <div class="cal-det-date">${esc(dayHeadTxt)}</div>
          <div class="cal-det-status">${esc(t('cal.statusLabel',{status:statusTxt}))}</div>
        </div>
        <button type="button" class="cal-add-btn" id="cal-add-ext">${esc(t('cal.addExt'))}</button>
      </div>
      <div class="cal-det-mins">
        <span>${esc(t('cal.appTraining'))}: <b>${sAppMin} ${esc(t('common.min'))}</b></span>
        <span class="ext-val">${esc(t('cal.extActivities'))}: <b>${sExtMin} ${esc(t('common.min'))}</b></span>
      </div>
      <div class="cal-entries">${entriesBody}</div>
    </div>`;
  }else{
    detailHtml=`<div class="cal-detail"><div class="cal-empty-day">${esc(t('cal.futureMonth'))}</div></div>`;
  }

  sheet.innerHTML=`
    <div class="rank-gal-head">
      <div>
        <h2 id="cal-mtitle">${esc(t('cal.title'))}</h2>
        <div class="rank-gal-sub">${esc(t('cal.sub'))}</div>
      </div>
      <button type="button" class="rank-gal-x" id="cal-close" aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <div class="cal-nav">
      <button type="button" class="cal-nav-btn" id="cal-prev" aria-label="${esc(t('cal.prevMonth'))}">‹</button>
      <div class="cal-month-wrap">
        <b class="cal-month-title">${esc(calMonths[m]||'')} ${y}</b>
        ${showTodayBtn?`<button type="button" class="cal-today-btn" id="cal-today">${esc(t('cal.today'))}</button>`:''}
      </div>
      <button type="button" class="cal-nav-btn" id="cal-next" aria-label="${esc(t('cal.nextMonth'))}">›</button>
    </div>
    <div class="stat-kpis">
      <div class="stat-kpi"><b>${activeDaysMonth}</b><small>${esc(t('cal.activeDaysLabel'))}</small></div>
      <div class="stat-kpi"><b>${appMinMonth} ${esc(t('common.min'))}</b><small>${esc(t('cal.appTraining'))}</small></div>
      <div class="stat-kpi"><b>${extMinMonth} ${esc(t('common.min'))}</b><small>${esc(t('cal.extShort'))}</small></div>
    </div>
    <div class="cal-weekdays" aria-hidden="true">${calWkShort.map(d=>`<span>${esc(d)}</span>`).join('')}</div>
    <div class="cal-grid" role="grid" aria-label="${esc(calMonths[m]||'')} ${y}">${cellsHtml}</div>
    <div class="cal-legend" aria-hidden="true">
      <span class="cal-leg-i"><i class="cal-leg-dot app"></i>${esc(t('cal.appTraining'))}</span>
      <span class="cal-leg-i"><i class="cal-leg-dot ext"></i>${esc(t('cal.extShort'))}</span>
      <span class="cal-leg-i"><i class="cal-leg-dot both"></i>${esc(t('cal.legendBoth'))}</span>
    </div>
    ${detailHtml}`;
}
export function openCalendarModal(){
  const modal=$('#cal-modal');
  if(!modal)return;
  const now=new Date();
  state.calState={year:now.getFullYear(),month:now.getMonth(),selected:toLocalDayKey(now)};
  renderCalendarModal();
  modal.hidden=false;
  triggerHaptic('tick');
}
export function closeCalendarModal(){
  const modal=$('#cal-modal');
  if(modal&&!modal.hidden){modal.hidden=true;triggerHaptic('medium');}
}
export function openExtModal(dateKey){
  const modal=$('#ext-modal'),sheet=$('#ext-msheet');
  if(!modal||!sheet)return;
  const targetDate=toLocalDayKey(dateKey||state.calState.selected||Date.now());
  state.extModalState={date:targetDate,chip:'Joggen'};
  const chipsHtml=EXT_TYPES.map(et=>`<button type="button" class="stat-chip ${state.extModalState.chip===et?'on':''}" data-ext-chip="${esc(et)}">${esc(extTypeLabel(et))}</button>`).join('');
  sheet.innerHTML=`
    <div class="rank-gal-head">
      <div>
        <h2 id="ext-mtitle">${esc(t('cal.extTitle'))}</h2>
        <div class="rank-gal-sub">${esc(t('cal.extSub',{date:fmtDeShortDate(targetDate)}))}</div>
      </div>
      <button type="button" class="rank-gal-x" id="ext-close" aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <div class="ext-field">
      <span class="ext-lbl">${esc(t('cal.activity'))}</span>
      <div class="ext-chips">${chipsHtml}</div>
      <input type="text" id="ext-type-input" maxlength="60" placeholder="${esc(t('cal.customPh'))}">
    </div>
    <div class="ext-field">
      <label class="ext-lbl" for="ext-dur-input">${esc(t('cal.durMin'))}</label>
      <input type="number" id="ext-dur-input" min="1" max="1440" step="1" inputmode="numeric" value="30">
    </div>
    <div class="ext-field">
      <label class="ext-lbl" for="ext-note-input">${esc(t('cal.noteOpt'))}</label>
      <input type="text" id="ext-note-input" maxlength="160" placeholder="${esc(t('cal.notePh'))}">
    </div>
    <div class="imp-actions">
      <button type="button" class="imp-cancel" id="ext-cancel">${esc(t('common.cancel'))}</button>
      <button type="button" class="gam-btn" id="ext-save">${esc(t('common.save'))}</button>
    </div>`;
  const extInp=$('#ext-type-input');
  if(extInp){
    extInp.addEventListener('input',()=>{
      const hasCustom=Boolean(extInp.value.trim());
      document.querySelectorAll('#ext-modal [data-ext-chip]').forEach(b=>b.classList.toggle('on',!hasCustom&&b.dataset.extChip===state.extModalState.chip));
    });
  }
  modal.hidden=false;
  triggerHaptic('tick');
}
export function closeExtModal(){
  const modal=$('#ext-modal');
  if(modal&&!modal.hidden){modal.hidden=true;triggerHaptic('light');}
}
export function saveExtActivityFromModal(){
  const customType=($('#ext-type-input')?$('#ext-type-input').value:'').trim();
  const type=(customType||state.extModalState.chip||'Sonstiges').slice(0,60);
  const durRaw=$('#ext-dur-input')?Number($('#ext-dur-input').value):0;
  const durationMin=Math.round(durRaw);
  if(!Number.isFinite(durationMin)||durationMin<1){
    toast(t('cal.errMinDur'));
    return;
  }
  const note=($('#ext-note-input')?$('#ext-note-input').value:'').trim().slice(0,160);
  const entry=sanitizeExternalActivity({
    id:Date.now()+'-'+Math.random().toString(36).slice(2,7),
    date:state.extModalState.date,
    type,
    durationMin,
    note
  });
  if(!entry){toast(t('cal.errInvalid'));return;}
  const list=loadExternalActivities();
  list.unshift(entry);
  saveExternalActivities(list);
  bumpUnsavedBackupChanges(1);
  closeExtModal();
  syncExternalActivityImpact();
  triggerHaptic('success');
  toast(t('cal.saved'));
}
export function deleteExternalActivityById(id){
  if(!id)return;
  const list=loadExternalActivities();
  const next=list.filter(x=>x.id!==id);
  if(next.length===list.length)return;
  saveExternalActivities(next);
  bumpUnsavedBackupChanges(1);
  syncExternalActivityImpact();
  triggerHaptic('medium');
  toast(t('cal.deleted'));
}
