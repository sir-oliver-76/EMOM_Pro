/**
 * Training statistics modal with period/exercise filters and trend chart rendering.
 */
import { state } from "../../core/state.js";
import { $, esc } from "../../core/utils.js";
import { t, tp, exNameLabel, fmtLocaleNumStr } from "../../data/defaults.js";
import { loadHistory, getEntryExercises } from "../../workouts/workout-history.js";
import {
  getStatPeriods, statBuckets, statInPeriod, STAT_SERIES_COLORS,
  buildStatCurveSVG, attachStatChartScrub, computeExtendedStatMetrics
} from "../components/charts.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { updateStatScrubVisuals } from "../components/charts.js";
import { exIcon, getSymbolSvg } from "../components/icons.js";

export function fmtStatDur(sec){
  const s=Math.max(0,Math.round(Number(sec)||0));
  if(s===0)return `0 ${t('stats.minUnit')}`;
  const mins=s/60;
  if(mins<60)return `${Math.max(1,Math.round(mins))} ${t('stats.minUnit')}`;
  return `${fmtLocaleNumStr((s/3600).toFixed(1))} ${t('stats.hourShort')}`;
}

export function renderStatsModal(){
  const sheet=$('#stat-msheet');
  if(!sheet)return;
  const list=loadHistory();
  const now=new Date();
  const statPeriods=getStatPeriods();
  const periodLbl=state.statFilter.period==='year'?t('stats.last12m'):(statPeriods.find(p=>p[0]===state.statFilter.period)||statPeriods[0])[1];

  const allExTotals=new Map();
  list.forEach(item=>{
    getEntryExercises(item).forEach(ex=>{
      allExTotals.set(ex.name,(allExTotals.get(ex.name)||0)+ex.totalWorkSeconds);
    });
  });
  const extraSet=new Set([...(state.cfg.ex||[]),...(state.cfg.customEx||[]),...Object.values(state.W).flatMap(w=>Array.isArray(w.ex)?w.ex:[])].map(x=>String(x||'').trim()).filter(Boolean));
  const sortedHistEx=[...allExTotals.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]);
  const extraEx=[...extraSet].filter(x=>!allExTotals.has(x));
  const allChipNames=['__all__',...sortedHistEx,...extraEx];
  if(state.statFilter.ex!=='__all__'&&!allChipNames.includes(state.statFilter.ex))state.statFilter.ex='__all__';

  const buckets=statBuckets(state.statFilter.period,now);
  let totalSec=0,totalCount=0,totalXp=0;
  const exMap=new Map();

  for(const item of list){
    const d=new Date(item.dateISO);
    if(Number.isNaN(d.getTime())||!statInPeriod(d,state.statFilter.period,now))continue;
    const itemEx=getEntryExercises(item);
    const totalEntryExSec=itemEx.reduce((a,e)=>a+e.totalWorkSeconds,0);
    const bIdx=buckets.findIndex(bk=>bk.match(d));

    for(const ex of itemEx){
      const prev=exMap.get(ex.name)||{name:ex.name,sec:0,sets:0,sessions:0,bSec:buckets.map(()=>0)};
      prev.sec+=ex.totalWorkSeconds;
      prev.sets+=ex.sets;
      prev.sessions+=1;
      if(bIdx>=0)prev.bSec[bIdx]+=ex.totalWorkSeconds;
      exMap.set(ex.name,prev);
    }

    if(state.statFilter.ex==='__all__'){
      const sec=Math.max(0,Number(item.durationSec)||0);
      totalSec+=sec;
      totalCount+=1;
      totalXp+=Math.max(0,Number(item.xpEarned)||0);
      if(bIdx>=0)buckets[bIdx].sec+=sec;
    }else{
      const hit=itemEx.find(e=>e.name===state.statFilter.ex);
      if(hit){
        totalSec+=hit.totalWorkSeconds;
        totalCount+=hit.sets;
        if(totalEntryExSec>0)totalXp+=Math.round((Number(item.xpEarned)||0)*(hit.totalWorkSeconds/totalEntryExSec));
        if(bIdx>=0)buckets[bIdx].sec+=hit.totalWorkSeconds;
      }
    }
  }

  const exRows=[...exMap.values()].sort((a,b)=>b.sec-a.sec).map((r,idx)=>({
    ...r,
    rank:idx+1,
    color:STAT_SERIES_COLORS[idx%STAT_SERIES_COLORS.length]
  }));
  const visibleRows=state.statFilter.ex==='__all__'?exRows:exRows.filter(r=>r.name===state.statFilter.ex);
  const maxExSec=Math.max(1,...exRows.map(r=>r.sec));

  const chartSeries=(state.statFilter.ex==='__all__'?exRows.slice(0,5):visibleRows).map(r=>({
    name:r.name,
    color:r.color,
    vals:r.bSec.map(s=>s/60)
  }));
  const singleCol=state.statFilter.ex!=='__all__'&&visibleRows[0]?visibleRows[0].color:null;

  const subTitle=state.statFilter.ex==='__all__'?`${periodLbl} · ${t('stats.allEx')}`:`${periodLbl} · ${exNameLabel(state.statFilter.ex)}`;
  const countLabel=state.statFilter.ex==='__all__'?t('stats.sessions'):t('stats.sets');

  const segHtml=`<div class="stat-seg" role="tablist" aria-label="${esc(t('stats.periodAria'))}">${statPeriods.map(([k,lbl])=>`<button type="button" data-sp="${k}" class="${state.statFilter.period===k?'on':''}">${esc(lbl)}</button>`).join('')}</div>`;
  const chipsHtml=`<div class="stat-chips" role="tablist" aria-label="${esc(t('stats.exFilterAria'))}">${allChipNames.map(nm=>{
    const isAll=nm==='__all__';
    return `<button type="button" class="stat-chip ${state.statFilter.ex===nm?'on':''}" data-sx="${esc(nm)}">${esc(isAll?t('stats.allChip'):exNameLabel(nm))}</button>`;
  }).join('')}</div>`;
  const kpiHtml=`<div class="stat-kpis">
    <div class="stat-kpi"><b>${esc(fmtStatDur(totalSec))}</b><small>${esc(t('stats.trainingTime'))}</small></div>
    <div class="stat-kpi"><b>${totalCount}</b><small>${countLabel}</small></div>
    <div class="stat-kpi"><b><span class="stat-kpi-xp">${getSymbolSvg('bolt','bolt')}<span>${totalXp}</span></span></b><small>${esc(t('stats.collectedXp'))}</small></div>
  </div>`;
  const ext=computeExtendedStatMetrics(list,now,state.statFilter.ex,state.statFilter.period);
  const extHtml=`<div class="stat-ext-grid">
    <div class="stat-ext">
      <span class="stat-ext-lbl">${esc(t('stats.freqLabel'))}</span>
      <span class="stat-ext-val">${esc(ext.freq4Str)} · ${esc(ext.freq12Str)} ${esc(t('stats.perWeek'))}</span>
      <span class="stat-ext-sub">${esc(t('stats.freqSub',{s4:ext.sessions4w,s12:ext.sessions12w}))}</span>
    </div>
    <div class="stat-ext">
      <span class="stat-ext-lbl">${esc(t('stats.minPerWeek'))}</span>
      <span class="stat-ext-val">${esc(ext.minW4Str)} · ${esc(ext.minW12Str)} ${esc(t('stats.minUnit'))}</span>
      <span class="stat-ext-sub">${esc(t('stats.avgSub'))}</span>
    </div>
    <div class="stat-ext stat-ext-wide">
      <div>
        <span class="stat-ext-lbl">${esc(t('stats.ratioLabel'))}</span>
        <span class="stat-ext-val">${esc(ext.ratioMain)}</span>
      </div>
      <span class="stat-ext-sub">${esc(ext.ratioSub)}</span>
    </div>
  </div>`;
  const chartHtml=buildStatCurveSVG(buckets,chartSeries,singleCol);
  const listHtml=visibleRows.length?visibleRows.map(r=>{
    const pct=Math.max(4,Math.round((r.sec/maxExSec)*100));
    const hasPos=r.sec>0&&r.rank<=3;
    const rankCls=hasPos?` rank-${r.rank}`:'';
    const badgeCls=hasPos?` r${r.rank}`:'';
    const metaTxt=`${tp('stats.session',r.sessions)} · ${tp('stats.set',r.sets)}`;
    return `<button type="button" class="stat-ex-row${rankCls}${state.statFilter.ex===r.name?' on':''}" data-srow="${esc(r.name)}">
      <span class="stat-rank-badge${badgeCls}" aria-label="${esc(t('stats.rankAria',{r:r.rank}))}">${r.rank}</span>
      <span class="stat-ex-sil" aria-hidden="true">${exIcon(r.name)}</span>
      <span class="stat-ex-body">
        <span class="stat-ex-top">
          <span class="stat-ex-id"><span class="stat-ex-dot" style="background:${r.color}" aria-hidden="true"></span><span class="stat-ex-name">${esc(exNameLabel(r.name))}</span></span>
          <span class="stat-ex-val">${esc(fmtStatDur(r.sec))}</span>
        </span>
        <div class="stat-ex-sub">${esc(metaTxt)}</div>
        <span class="stat-ex-bar"><i style="width:${pct}%;background:${r.color}"></i></span>
      </span>
    </button>`;
  }).join(''):`<div class="hist-empty"><b>${esc(t('stats.emptyTitle'))}</b><small>${esc(t('stats.emptySub'))}</small></div>`;

  const prevChips=$('#stat-msheet .stat-chips');
  const chipsX=prevChips?prevChips.scrollLeft:0;
  const sheetY=sheet.scrollTop||0;

  sheet.innerHTML=`
    <div class="rank-gal-head">
      <div>
        <h2 id="stat-mtitle">${esc(t('stats.title'))}</h2>
        <div class="rank-gal-sub">${esc(subTitle)}</div>
      </div>
      <button type="button" class="rank-gal-x" id="stat-close" aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    ${segHtml}
    ${chipsHtml}
    ${kpiHtml}
    ${extHtml}
    ${chartHtml}
    <div class="stat-ex-head">${esc(t('stats.exHead'))}</div>
    <div class="stat-ex-list">${listHtml}</div>`;
  const nextChips=$('#stat-msheet .stat-chips');
  if(nextChips&&chipsX)nextChips.scrollLeft=chipsX;
  if(sheetY)sheet.scrollTop=sheetY;
  attachStatChartScrub();
  updateStatScrubVisuals();
}
export function openStatModal(){
  const modal=$('#stat-modal');
  if(!modal)return;
  state.statTip={auto:true,idx:null,seriesIdx:null};
  renderStatsModal();
  modal.hidden=false;
  updateStatScrubVisuals();
  triggerHaptic('tick');
}
export function closeStatModal(){
  const modal=$('#stat-modal');
  if(modal&&!modal.hidden){modal.hidden=true;triggerHaptic('medium');}
}
