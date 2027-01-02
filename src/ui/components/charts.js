/**
 * Analytics buckets, SVG curve builder, interactive chart scrubbing, and extended workout metrics.
 */
import { state } from "../../core/state.js";
import { $, esc, fmtRunTot, toLocalDayKey, diffLocalDays } from "../../core/utils.js";
import { t, exNameLabel, fmtLocaleNumStr, fmtLocaleDec } from "../../data/defaults.js";
import { sanitizeWorkoutBackupItem } from "../../core/storage.js";
import { getEntryExercises } from "../../workouts/workout-history.js";
import { fmtStatDur } from "../modals/stats-modal.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { EmomI18n } from "../../data/defaults.js";

export const getStatPeriods=()=>[['year',t('stats.periodYear')],['month',t('stats.periodMonth')],['week',t('stats.periodWeek')],['all',t('stats.periodAll')]];
export const getStatMonthsShort=()=>t('stats.monthsShort',undefined,'J,F,M,A,M,J,J,A,S,O,N,D').split(',');
export const getStatMonthsFull=()=>t('stats.monthsFull',undefined,'Jan,Feb,Mär,Apr,Mai,Jun,Jul,Aug,Sep,Okt,Nov,Dez').split(',');
export const getStatDaysShort=()=>t('stats.daysShort',undefined,'Mo,Di,Mi,Do,Fr,Sa,So').split(',');

export function renderStatActiveOverlay(model){
  if(!model||state.statTip.idx===null||state.statTip.idx<0||state.statTip.idx>=model.buckets.length){
    return {guideHtml:'',tipVisible:false,tipStyle:'',tipHtml:'',activeX:null,activeY:null,tipCol:'var(--acc)'};
  }
  const {W,PT,ch,baseY,maxVal,allSeries,bucketBest,singleColor}=model;
  const i=state.statTip.idx;
  const bb=bucketBest[i];
  if(!bb)return {guideHtml:'',tipVisible:false,tipStyle:'',tipHtml:'',activeX:null,activeY:null,tipCol:'var(--acc)'};

  let activePt=null;
  if(state.statTip.seriesIdx!==null&&allSeries[state.statTip.seriesIdx]){
    const s=allSeries[state.statTip.seriesIdx];
    const v=s.vals[i];
    activePt={i,x:bb.x,y:baseY-(v/maxVal)*ch,v,col:s.color,name:s.name,fullLbl:bb.fullLbl};
  }else{
    activePt={i,x:bb.x,y:bb.y,v:bb.v,col:bb.col||(singleColor||'var(--acc)'),name:bb.name,fullLbl:bb.fullLbl};
  }

  let guideHtml='';
  if(allSeries.length>1){
    const visibleDots=allSeries
      .map(s=>({x:bb.x,y:baseY-(s.vals[i]/maxVal)*ch,v:s.vals[i],col:s.color,name:s.name}))
      .filter(d=>d.v>0);
    const topY=visibleDots.length?Math.min(...visibleDots.map(d=>d.y)):baseY;
    const guideCol=activePt.v>0?activePt.col:'var(--acc)';
    guideHtml=`<line id="stat-guide-line" x1="${bb.x.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${bb.x.toFixed(1)}" y2="${baseY.toFixed(1)}" stroke="${guideCol}" stroke-opacity=".65" stroke-width="1.4" stroke-dasharray="3 3" pointer-events="none"/>`;
    if(visibleDots.length){
      const others=visibleDots.filter(d=>d.name!==activePt.name);
      const topDot=visibleDots.find(d=>d.name===activePt.name)||visibleDots[0];
      guideHtml+=others.map(d=>`<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="5" fill="${d.col}" fill-opacity=".22" pointer-events="none"/><circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="3.2" fill="${d.col}" stroke="#fff" stroke-width="1.4" pointer-events="none"/>`).join('');
      guideHtml+=`<circle cx="${topDot.x.toFixed(1)}" cy="${topDot.y.toFixed(1)}" r="7.5" fill="${topDot.col}" fill-opacity=".25" pointer-events="none"/><circle cx="${topDot.x.toFixed(1)}" cy="${topDot.y.toFixed(1)}" r="4.4" fill="${topDot.col}" stroke="#fff" stroke-width="1.8" pointer-events="none"/>`;
      activePt.y=topY;
    }else{
      guideHtml+=`<circle cx="${bb.x.toFixed(1)}" cy="${baseY.toFixed(1)}" r="6.5" fill="var(--acc)" fill-opacity=".2" pointer-events="none"/><circle cx="${bb.x.toFixed(1)}" cy="${baseY.toFixed(1)}" r="4" fill="var(--acc)" stroke="#fff" stroke-width="1.6" pointer-events="none"/>`;
    }
  }else{
    const ptCol=activePt.col||'var(--acc)';
    guideHtml=`<line id="stat-guide-line" x1="${activePt.x.toFixed(1)}" y1="${activePt.y.toFixed(1)}" x2="${activePt.x.toFixed(1)}" y2="${baseY.toFixed(1)}" stroke="${ptCol}" stroke-opacity=".65" stroke-width="1.4" stroke-dasharray="3 3" pointer-events="none"/>
      <circle cx="${activePt.x.toFixed(1)}" cy="${activePt.y.toFixed(1)}" r="7.5" fill="${ptCol}" fill-opacity=".24" pointer-events="none"/>
      <circle cx="${activePt.x.toFixed(1)}" cy="${activePt.y.toFixed(1)}" r="4.4" fill="${ptCol}" stroke="#fff" stroke-width="1.8" pointer-events="none"/>`;
  }

  const clampedX=Math.max(48,Math.min(W-48,activePt.x));
  const leftPct=(clampedX/W*100).toFixed(2);
  const tipTopPx=Math.max(30,Math.round(activePt.y)-10);
  const minsNum=activePt.v>0?Math.max(1,Math.round(activePt.v)):0;
  const lblSuffix=activePt.name&&allSeries.length>1&&activePt.v>0?`${activePt.fullLbl} · ${exNameLabel(activePt.name)}`:activePt.fullLbl;
  const tipCol=activePt.v>0?activePt.col:'var(--acc)';
  const tipHtml=`<i aria-hidden="true"></i><b>${minsNum} ${esc(t('stats.minUnit'))}</b><span>${esc(lblSuffix)}</span>`;
  const tipStyle=`left:clamp(68px,${leftPct}%,calc(100% - 68px));top:${tipTopPx}px;--tip-c:${tipCol}`;
  return {guideHtml,tipVisible:true,tipStyle,tipHtml,activeX:activePt.x,activeY:activePt.y,tipCol,tipTopPx};
}

export function updateStatScrubVisuals(){
  const model=state.statChartModel;
  const guideLayer=$('#stat-guide-layer');
  const tipEl=$('#stat-tooltip');
  const wrapEl=$('#stat-chart-wrap');
  if(!model||!guideLayer||!tipEl)return;
  const ov=renderStatActiveOverlay(model);
  guideLayer.innerHTML=ov.guideHtml;
  if(!ov.tipVisible){
    tipEl.hidden=true;
    return;
  }
  tipEl.innerHTML=ov.tipHtml;
  tipEl.style.setProperty('--tip-c',ov.tipCol);
  tipEl.style.top=ov.tipTopPx+'px';
  tipEl.hidden=false;
  const wrapW=wrapEl?wrapEl.clientWidth:0;
  if(wrapW>0&&ov.activeX!==null){
    const desiredPx=(ov.activeX/model.W)*wrapW;
    const half=(tipEl.offsetWidth||100)/2;
    const clampedPx=Math.max(half+4,Math.min(wrapW-half-4,desiredPx));
    tipEl.style.left=clampedPx.toFixed(1)+'px';
  }else{
    tipEl.setAttribute('style',ov.tipStyle);
  }
}

export function handleChartScrub(clientX){
  const model=state.statChartModel;
  const svgEl=$('#stat-svg');
  if(!model||!svgEl||!model.bucketBest||!model.bucketBest.length)return;
  const rect=svgEl.getBoundingClientRect();
  if(!rect.width)return;
  const vb=svgEl.viewBox&&svgEl.viewBox.baseVal;
  const vbW=(vb&&vb.width)?vb.width:model.W;
  const relX=((clientX-rect.left)/rect.width)*vbW;
  let nearestIdx=0,bestDist=Infinity;
  for(let i=0;i<model.bucketBest.length;i++){
    const dist=Math.abs(model.bucketBest[i].x-relX);
    if(dist<bestDist){bestDist=dist;nearestIdx=i;}
  }
  if(nearestIdx!==state.statTip.idx){
    state.statTip={auto:false,idx:nearestIdx,seriesIdx:model.bucketBest[nearestIdx].sIdx};
    triggerHaptic(model.peakIdx!==null&&nearestIdx===model.peakIdx?'success':'tick');
    updateStatScrubVisuals();
  }
}

export function attachStatChartScrub(){
  const svgEl=$('#stat-svg');
  if(!svgEl)return;
  let scrubbing=false,ptrId=null;
  svgEl.onpointerdown=e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    scrubbing=true;
    ptrId=e.pointerId;
    try{svgEl.setPointerCapture(e.pointerId);}catch(err){}
    handleChartScrub(e.clientX);
  };
  svgEl.onpointermove=e=>{
    if(!scrubbing||(ptrId!==null&&e.pointerId!==ptrId))return;
    handleChartScrub(e.clientX);
  };
  const endScrub=e=>{
    if(!scrubbing||(ptrId!==null&&e.pointerId!==ptrId))return;
    scrubbing=false;
    try{if(svgEl.hasPointerCapture&&svgEl.hasPointerCapture(e.pointerId))svgEl.releasePointerCapture(e.pointerId);}catch(err){}
    ptrId=null;
  };
  svgEl.onpointerup=endScrub;
  svgEl.onpointercancel=endScrub;
}

export function statBuckets(period,now){
  const y=now.getFullYear(),m=now.getMonth();
  const sMonths=getStatMonthsShort(),fMonths=getStatMonthsFull(),sDays=getStatDaysShort();
  const isDe=EmomI18n.getLocale()==='de';
  if(period==='year'||period==='all'){
    const out=[];
    const startOffset=period==='year'?2:11;
    for(let i=startOffset;i>=0;i--){
      const dt=new Date(y,m-i,1);
      const ty=dt.getFullYear(),tm=dt.getMonth();
      out.push({
        label:(period==='year'?fMonths[tm]:sMonths[tm])||'',
        fullLabel:`${fMonths[tm]||''} '${String(ty).slice(-2)}`,
        sec:0,
        match:d=>d.getFullYear()===ty&&d.getMonth()===tm
      });
    }
    return out;
  }
  if(period==='month'){
    const daysInMonth=new Date(y,m+1,0).getDate();
    const out=[];
    for(let day=1;day<=daysInMonth;day++){
      const showLbl=(day===1||day===8||day===15||day===22||day===daysInMonth)?String(day):'';
      out.push({
        label:showLbl,
        fullLabel:isDe?`${day}. ${fMonths[m]||''}`:`${fMonths[m]||''} ${day}`,
        sec:0,
        match:d=>d.getFullYear()===y&&d.getMonth()===m&&d.getDate()===day
      });
    }
    return out;
  }
  const dow=(now.getDay()+6)%7;
  const monday=new Date(y,m,now.getDate()-dow);
  return sDays.map((lbl,idx)=>{
    const dt=new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+idx);
    const shortDt=isDe?`${dt.getDate()}.${dt.getMonth()+1}.`:`${dt.getMonth()+1}/${dt.getDate()}`;
    return {
      label:lbl,
      fullLabel:`${lbl} ${shortDt}`,
      sec:0,
      match:d=>d.getFullYear()===dt.getFullYear()&&d.getMonth()===dt.getMonth()&&d.getDate()===dt.getDate()
    };
  });
}
export function statInPeriod(d,period,now){
  if(period==='all')return true;
  if(period==='year'){
    const start=new Date(now.getFullYear(),now.getMonth()-2,1);
    return d>=start;
  }
  if(period==='month')return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
  const dow=(now.getDay()+6)%7;
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-dow);
  const end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+7);
  return d>=start&&d<end;
}
export const STAT_SERIES_COLORS=['#38bdf8','#22c55e','#f59e0b','#a855f7','#f43f5e','#14b8a6','#eab308','#ec4899'];
export function smoothStatPath(pts,PT,baseY){
  if(!pts.length)return '';
  let d=`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
    const cp1x=p1.x+(p2.x-p0.x)/6;
    const cp1y=Math.min(baseY,Math.max(PT,p1.y+(p2.y-p0.y)/6));
    const cp2x=p2.x-(p3.x-p1.x)/6;
    const cp2y=Math.min(baseY,Math.max(PT,p2.y-(p3.y-p1.y)/6));
    d+=` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}
export function buildStatCurveSVG(buckets,seriesList,singleColor){
  const W=340,H=150,PL=10,PR=10,PT=22,PB=26;
  const cw=W-PL-PR,ch=H-PT-PB,baseY=H-PB;
  const allSeries=(seriesList&&seriesList.length)?seriesList:[];
  const totalVals=buckets.map(b=>b.sec/60);
  const seriesVals=allSeries.map(s=>s.vals);
  const maxVal=Math.max(10,...totalVals,...seriesVals.flat());

  const makePts=vals=>buckets.map((b,i)=>{
    const x=buckets.length>1?PL+(i/(buckets.length-1))*cw:PL+cw/2;
    const y=baseY-(vals[i]/maxVal)*ch;
    return {x,y,v:vals[i],lbl:b.label,fullLbl:b.fullLabel||b.label};
  });

  const gridYs=[PT,PT+ch*0.5,baseY].map(y=>`<line x1="${PL}" y1="${y.toFixed(1)}" x2="${W-PR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity=".1" stroke-dasharray="3 3"/>`).join('');
  const labelPts=makePts(totalVals);
  const xLabels=labelPts.filter(p=>p.lbl).map(p=>`<text x="${p.x.toFixed(1)}" y="${H-6}" text-anchor="middle" fill="currentColor" fill-opacity=".55" font-size="10" font-weight="700">${esc(p.lbl)}</text>`).join('');

  // Determine bucket representative point (for scrubbing & peak auto-selection)
  const bucketBest=buckets.map((b,i)=>{
    let bestV=totalVals[i],bestCol=singleColor||'var(--acc)',bestSIdx=null,bestName='';
    if(allSeries.length){
      let maxS=-1,maxIdx=-1;
      allSeries.forEach((s,si)=>{
        if(s.vals[i]>maxS){maxS=s.vals[i];maxIdx=si;}
      });
      if(maxIdx>=0&&(maxS>0||allSeries.length===1)){
        bestV=maxS;
        bestCol=allSeries[maxIdx].color;
        bestSIdx=maxIdx;
        bestName=allSeries[maxIdx].name;
      }
    }
    const x=labelPts[i].x;
    const y=baseY-(bestV/maxVal)*ch;
    return {i,x,y,v:bestV,totalV:totalVals[i],col:bestCol,sIdx:bestSIdx,name:bestName,fullLbl:b.fullLabel||b.label};
  });

  let peakIdx=null,peakMaxVal=0;
  bucketBest.forEach(bb=>{
    if(bb.v>peakMaxVal){peakMaxVal=bb.v;peakIdx=bb.i;}
  });
  // Auto-select peak on initial open / filter switch
  if(state.statTip.auto){
    const pkSIdx=peakIdx!==null?bucketBest[peakIdx].sIdx:null;
    state.statTip.idx=peakMaxVal>0?peakIdx:null;
    state.statTip.seriesIdx=peakMaxVal>0?pkSIdx:null;
    state.statTip.auto=false;
  }

  state.statChartModel={W,H,PT,ch,baseY,maxVal,buckets,allSeries,bucketBest,labelPts,singleColor,peakIdx:peakMaxVal>0?peakIdx:null};

  let curvesHtml='';
  if(allSeries.length>1){
    const totD=smoothStatPath(labelPts,PT,baseY);
    const totArea=labelPts.length?`${totD} L ${labelPts[labelPts.length-1].x.toFixed(1)} ${baseY.toFixed(1)} L ${labelPts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`:'';
    curvesHtml+=(totArea?`<path d="${totArea}" fill="url(#stat-grad)" opacity=".42" pointer-events="none"/>`:'');
    curvesHtml+=allSeries.map(s=>{
      const pts=makePts(s.vals);
      const d=smoothStatPath(pts,PT,baseY);
      const dots=pts.map(p=>p.v>0?`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.8" fill="${s.color}" stroke="var(--card2)" stroke-width="1.2" pointer-events="none"/>`:'').join('');
      return `${d?`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`:''}${dots}`;
    }).join('');
  }else{
    const col=singleColor||(allSeries[0]&&allSeries[0].color)||'var(--acc)';
    const pts=makePts(allSeries[0]?allSeries[0].vals:totalVals);
    const lineD=smoothStatPath(pts,PT,baseY);
    const areaD=pts.length?`${lineD} L ${pts[pts.length-1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`:'';
    const dots=pts.map(p=>p.v>0?`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.4" fill="${col}" stroke="var(--card2)" stroke-width="1.5" pointer-events="none"/>`:'').join('');
    curvesHtml=`${areaD?`<path d="${areaD}" fill="url(#stat-grad)" pointer-events="none"/>`:''}${lineD?`<path d="${lineD}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`:''}${dots}`;
  }

  const ov=renderStatActiveOverlay(state.statChartModel);
  const peakRaw=Math.max(0,...totalVals,...seriesVals.flat());
  const peakLabel=peakRaw>0?t('stats.peak',{n:Math.round(peakRaw)}):t('stats.noActivity');
  const gradCol=singleColor||'var(--acc)';
  return `<div class="stat-chart-box">
    <div class="stat-chart-head"><span>${esc(t('stats.chartTitle'))}</span><b>${esc(peakLabel)}</b></div>
    <div class="stat-chart-wrap" id="stat-chart-wrap" style="touch-action: pan-y; user-select: none; -webkit-user-select: none;">
      <div class="stat-tooltip" id="stat-tooltip"${ov.tipVisible?'':' hidden'} style="${ov.tipStyle}">${ov.tipHtml}</div>
      <svg id="stat-svg" class="stat-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="touch-action: pan-y; user-select: none; -webkit-user-select: none;" aria-hidden="true">
        <defs>
          <linearGradient id="stat-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${gradCol}" stop-opacity=".35"/>
            <stop offset="100%" stop-color="${gradCol}" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="${W}" height="${H}" fill="transparent" pointer-events="all"/>
        ${gridYs}
        ${curvesHtml}
        <g id="stat-guide-layer">${ov.guideHtml}</g>
        ${xLabels}
      </svg>
    </div>
  </div>`;
}
export function deriveEntryWorkRest(item){
  if(!item||typeof item!=='object')return null;
  const mode=String(item.mode||'');
  const dur=Math.max(0,Number(item.durationSec)||0);
  if(dur<=0)return null;
  if(mode==='rest')return {workSec:0,restSec:dur,approx:false};
  const tc=item.timerConfig&&typeof item.timerConfig==='object'
    ?sanitizeWorkoutBackupItem(item.timerConfig)
    :(item.title&&state.W[item.title]?sanitizeWorkoutBackupItem(state.W[item.title]):null);
  const exSum=Array.isArray(item.exercises)
    ?item.exercises.reduce((a,e)=>a+Math.max(0,Number(e&&e.totalWorkSeconds)||0),0)
    :0;
  if(mode==='tab'&&tc&&tc.tab){
    const k=Math.max(1,(tc.ex&&tc.ex.length)||(Array.isArray(item.exercises)?item.exercises.length:1));
    const r=Math.max(1,tc.tab.d||Number(item.rounds)||1);
    const pWork=r*k*(tc.tab.w||0);
    const pRest=r*Math.max(0,k-1)*(tc.tab.re||0)+Math.max(0,r-1)*(tc.tab.rs||0);
    const pTot=pWork+pRest;
    if(pTot>0){
      const wSec=exSum>0?Math.min(dur,exSum):Math.round(dur*(pWork/pTot));
      return {workSec:wSec,restSec:Math.max(0,dur-wSec),approx:false};
    }
  }
  if(mode==='emom'&&tc&&tc.emom&&((tc.emom.re||0)>0||(tc.emom.rs||0)>0)){
    const k=Math.max(1,(tc.ex&&tc.ex.length)||(Array.isArray(item.exercises)?item.exercises.length:1));
    const r=Math.max(1,tc.emom.d||Number(item.rounds)||1);
    const pWork=r*k*(tc.emom.iv||0);
    const pRest=r*Math.max(0,k-1)*(tc.emom.re||0)+Math.max(0,r-1)*(tc.emom.rs||0);
    const pTot=pWork+pRest;
    if(pTot>0){
      const wSec=exSum>0?Math.min(dur,exSum):Math.round(dur*(pWork/pTot));
      return {workSec:wSec,restSec:Math.max(0,dur-wSec),approx:true};
    }
  }
  return null;
}

export function computeExtendedStatMetrics(list,now,selectedEx,period){
  const todayKey=toLocalDayKey(now);
  let sessions4w=0,sec4w=0,sessions12w=0,sec12w=0;
  let ratioWork=0,ratioRest=0,derivedCount=0,eligibleCount=0,hasApprox=false;

  for(const item of (list||[])){
    if(!item||!item.dateISO)continue;
    const d=new Date(item.dateISO);
    if(Number.isNaN(d.getTime()))continue;
    const itemKey=toLocalDayKey(d);
    const dayDiff=diffLocalDays(todayKey,itemKey);
    const itemEx=getEntryExercises(item);
    const hit=selectedEx==='__all__'?null:itemEx.find(e=>e.name===selectedEx);
    if(selectedEx!=='__all__'&&!hit)continue;

    const addSec=selectedEx==='__all__'?Math.max(0,Number(item.durationSec)||0):hit.totalWorkSeconds;
    if(dayDiff>=0&&dayDiff<28){
      sessions4w+=1;
      sec4w+=addSec;
    }
    if(dayDiff>=0&&dayDiff<84){
      sessions12w+=1;
      sec12w+=addSec;
    }
    if(statInPeriod(d,period,now)){
      eligibleCount+=1;
      const wr=deriveEntryWorkRest(item);
      if(wr){
        derivedCount+=1;
        ratioWork+=wr.workSec;
        ratioRest+=wr.restSec;
        if(wr.approx)hasApprox=true;
      }
    }
  }

  const fmtDec=v=>fmtLocaleDec(v);
  const freq4=sessions4w/4,freq12=sessions12w/12;
  const minW4=(sec4w/60)/4,minW12=(sec12w/60)/12;
  const approxMode=hasApprox||derivedCount<eligibleCount;

  let ratioMain=t('stats.na'),ratioSub=t('stats.noFixedRest');
  if(eligibleCount===0){
    ratioSub=t('stats.noSessionsInPeriod');
  }else if(derivedCount>0){
    const tot=ratioWork+ratioRest;
    if(ratioRest<=0){
      ratioMain=approxMode?t('stats.approxWork'):t('stats.exactWork');
      ratioSub=approxMode?t('stats.approxCount',{d:derivedCount,e:eligibleCount}):t('stats.noTimerRest',{d:derivedCount});
    }else if(ratioWork<=0){
      ratioMain='0 : 1';
      ratioSub=t('stats.restOnly');
    }else{
      const rVal=fmtLocaleNumStr((ratioWork/ratioRest).toFixed(1));
      const wPct=Math.round((ratioWork/tot)*100);
      const rPct=100-wPct;
      ratioMain=(approxMode?'~ ':'')+`${rVal} : 1`;
      ratioSub=approxMode
        ?t('stats.approxPct',{w:wPct,r:rPct,d:derivedCount,e:eligibleCount})
        :t('stats.exactPct',{w:wPct,r:rPct});
    }
  }

  return {
    sessions4w,sessions12w,
    freq4Str:fmtDec(freq4),freq12Str:fmtDec(freq12),
    minW4Str:fmtDec(minW4),minW12Str:fmtDec(minW12),
    ratioMain,ratioSub
  };
}

