/**
 * Timer HUD display renderers: Ember/Warp, Eclipse, Dot Matrix, Telemetry ring, and quick sheet.
 */
import { state } from "../core/state.js";
import { $, esc, fmtRunTot, fmtPad, pad } from "../core/utils.js";
import { t, modeLabel, phaseLabel, exNameLabel, exCueLabel } from "../data/defaults.js";
import { findEx } from "../data/exercises.js";
import { getEffectiveAccentHex, applyTheme } from "../ui/theme.js";
import { save } from "../data/defaults.js";
import { LAYOUTS } from "../ui/theme.js";
import { triggerHaptic } from "../audio/haptics.js";
import { normHex6 } from "../core/utils.js";
import { NUMS } from "../ui/theme.js";

export function fitSingleLine(el){
  if(!el)return;
  el.style.fontSize='';
  if(!el.textContent)return;
  requestAnimationFrame(()=>{
    if(!el||!el.clientWidth)return;
    let sz=parseFloat(getComputedStyle(el).fontSize);
    while(el.scrollWidth>el.clientWidth&&sz>12){
      sz=Math.max(12,sz-1.5);
      el.style.fontSize=sz+'px';
    }
  });
}
export const WP_PROG_CIRC=2*Math.PI*46;
export function renderWarpLayers(){
  const wg=$('#ring-warp');if(!wg)return;
  if(state.cfg.layout!=='warp'){
    if(wg.dataset.lay!=='none'||wg.childNodes.length){wg.innerHTML='';wg.dataset.lay='none';}
    return;
  }
  if(wg.dataset.lay==='warp'&&wg.childNodes.length)return;
  wg.dataset.lay='warp';
  const parts=[];
  // Deep obsidian dial disc
  parts.push('<circle cx="50" cy="50" r="43.5" fill="url(#wp-core-grad)"/>');
  // 120 crisp outer radial micro-ticks (every 10th slightly longer)
  for(let k=0;k<120;k++){
    const a=(k/120)*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    const maj=k%10===0;
    const r1=49.5,r2=maj?51.4:50.6;
    const sw=maj?0.42:0.24;
    parts.push('<line class="wp-outer-tick'+(maj?' maj':'')+'" x1="'+(50+r1*c).toFixed(2)+'" y1="'+(50+r1*s).toFixed(2)+'" x2="'+(50+r2*c).toFixed(2)+'" y2="'+(50+r2*s).toFixed(2)+'" stroke-width="'+sw+'"/>');
  }
  // Thin outer ring + two glowing flare arcs on the left side matching the PNG
  parts.push('<circle class="wp-outer-ring" cx="50" cy="50" r="48.6"/>');
  const flareArc=(a1Deg,a2Deg)=>{
    const r=48.6,a1=a1Deg*Math.PI/180,a2=a2Deg*Math.PI/180;
    return '<path class="wp-flare" d="M '+(50+r*Math.cos(a1)).toFixed(2)+' '+(50+r*Math.sin(a1)).toFixed(2)+' A '+r+' '+r+' 0 0 1 '+(50+r*Math.cos(a2)).toFixed(2)+' '+(50+r*Math.sin(a2)).toFixed(2)+'"/>';
  };
  parts.push(flareArc(40,62));
  parts.push(flareArc(150,200));
  // Dark metallic bezel channel holding the thick glowing progress arc
  parts.push('<circle class="wp-bezel" cx="50" cy="50" r="46"/>');
  parts.push('<circle class="wp-bezel-rim" cx="50" cy="50" r="48.4"/>');
  // Thin glowing inner circle + 8 clean glowing inner ticks
  parts.push('<circle class="wp-inner-ring" cx="50" cy="50" r="40.2"/>');
  for(let k=0;k<8;k++){
    const a=(k*Math.PI)/4,c=Math.cos(a),s=Math.sin(a);
    parts.push('<line class="wp-inner-tick" x1="'+(50+35.8*c).toFixed(2)+'" y1="'+(50+35.8*s).toFixed(2)+'" x2="'+(50+38.4*c).toFixed(2)+'" y2="'+(50+38.4*s).toFixed(2)+'"/>');
  }
  // Multi-layer glowing progress arc (blur halo + hot stroke + bright inner core)
  parts.push('<circle id="wp-prog-glow" cx="50" cy="50" r="46" stroke-dasharray="'+WP_PROG_CIRC.toFixed(2)+'"/>');
  parts.push('<circle id="wp-prog" cx="50" cy="50" r="46" stroke-dasharray="'+WP_PROG_CIRC.toFixed(2)+'"/>');
  parts.push('<circle id="wp-prog-core" cx="50" cy="50" r="46" stroke-dasharray="'+WP_PROG_CIRC.toFixed(2)+'"/>');
  wg.innerHTML=parts.join('');
}
export function syncWarpHud(remSecNow,doneNow){
  if(state.cfg.layout!=='warp')return;
  const p=state.ph[state.idx];
  const phEl=$('#wp-phase-lbl'),exEl=$('#wp-ex-lbl'),totEl=$('#wp-tot-lbl');
  const isWork=Boolean(p&&p.t==='work');
  const isRest=Boolean(p&&p.t==='rest');
  const isPrep=Boolean(p&&p.t==='prep');
  if(phEl){
    if(state.finished||state.paused||isRest)phEl.textContent=t('phase.rest')||'PAUSE';
    else if(isPrep)phEl.textContent=t('phase.prep')||'BEREIT';
    else phEl.textContent=t('phase.work')||'LOS';
  }
  if(exEl){
    let exTxt='';
    if(p){
      if(isWork&&!state.paused)exTxt=(p.ex||'').trim();
      else{
        const nextEx=(p.nx||(isWork?p.ex:'')||'').trim();
        if(nextEx){
          const prefix=(t('timer.after')||'Danach: ').trim().replace(/:?s*$/,':');
          exTxt=(isWork&&state.paused)?nextEx:(prefix+' '+nextEx);
        }
      }
    }
    exEl.textContent=exTxt.toUpperCase();
  }
  if(totEl){
    const dSec=Number.isFinite(doneNow)?doneNow:getTrainingElapsedSec(state.ph,state.idx,Number.isFinite(remSecNow)?remSecNow:(p?p.d:0));
    totEl.textContent=(ecTxt('total',undefined,'GESAMT'))+': '+fmtPad(Math.max(0,Math.ceil(state.total-dSec)));
  }
}
export const EC_PROG_CIRC=2*Math.PI*46;
export function ecTxt(key,vars,fb){
  const v=t('eclipse.'+key,vars);
  return (v&&v!=='eclipse.'+key)?v:(fb||'');
}
export function renderEclipseRing(){
  const g=$('#ring-eclipse');if(!g)return;
  if(state.cfg.layout!=='eclipse'){
    if(g.dataset.lay!=='none'||g.childNodes.length){g.innerHTML='';g.dataset.lay='none';}
    return;
  }
  if(g.dataset.lay==='eclipse'&&g.childNodes.length)return;
  g.dataset.lay='eclipse';
  const parts=[];
  // Smooth matte dark recessed dial disc matching enlarged r="46" ring
  parts.push('<circle cx="50" cy="50" r="43.5" fill="url(#ec-core-grad)"/>');
  // Subtle outer hairline circle framing the enlarged bezel (overflow:visible)
  parts.push('<circle class="ec-outer-line" cx="50" cy="50" r="51.8"/>');
  // Dark metallic bezel channel holding the thick glowing progress arc at r="46" (exact match to Ring layout)
  parts.push('<circle class="ec-bezel" cx="50" cy="50" r="46"/>');
  parts.push('<circle class="ec-bezel-outer" cx="50" cy="50" r="48.5"/>');
  parts.push('<circle class="ec-inner-rim" cx="50" cy="50" r="43.5"/>');
  // 8 subtle matte-gray radial ticks inside the dial (cardinal ticks slightly longer)
  for(let k=0;k<8;k++){
    const a=(k*Math.PI)/4,c=Math.cos(a),s=Math.sin(a);
    const maj=k%2===0;
    const r1=maj?37.4:38.6,r2=41.2;
    parts.push('<line class="ec-inner-tick'+(maj?' maj':'')+'" x1="'+(50+r1*c).toFixed(2)+'" y1="'+(50+r1*s).toFixed(2)+'" x2="'+(50+r2*c).toFixed(2)+'" y2="'+(50+r2*s).toFixed(2)+'"/>');
  }
  // Smooth glowing neon progress arc seated cleanly at r="46"
  parts.push('<circle id="ec-prog-glow" cx="50" cy="50" r="46" stroke-dasharray="'+EC_PROG_CIRC.toFixed(2)+'"/>');
  parts.push('<circle id="ec-prog" cx="50" cy="50" r="46" stroke-dasharray="'+EC_PROG_CIRC.toFixed(2)+'"/>');
  parts.push('<circle id="ec-prog-core" cx="50" cy="50" r="46" stroke-dasharray="'+EC_PROG_CIRC.toFixed(2)+'"/>');
  g.innerHTML=parts.join('');
}
export function syncEclipseHud(remSecNow,doneNow){
  if(state.cfg.layout!=='eclipse')return;
  const p=state.ph[state.idx];
  const phEl=$('#ec-phase-lbl'),exEl=$('#ec-ex-lbl'),totEl=$('#ec-tot-lbl');
  const isWork=Boolean(p&&p.t==='work');
  const isRest=Boolean(p&&p.t==='rest');
  const isPrep=Boolean(p&&p.t==='prep');
  if(phEl){
    let phTxt='';
    if(state.finished)phTxt=t('phase.rest')||'PAUSE';
    else if(state.paused||isRest)phTxt=t('phase.rest')||'PAUSE';
    else if(isPrep)phTxt=t('phase.prep')||'BEREIT';
    else phTxt=t('phase.work')||'LOS';
    phEl.textContent=phTxt;
  }
  if(exEl){
    let exTxt='';
    if(p){
      if(isWork&&!state.paused){
        exTxt=(p.ex||'').trim();
      }else if(isRest||isPrep||state.paused){
        const nextEx=(p.nx||(isWork?p.ex:'')||'').trim();
        if(nextEx){
          const prefix=(t('timer.after')||'Danach: ').trim().replace(/:?s*$/,':');
          exTxt=(isWork&&state.paused)?nextEx:(prefix+' '+nextEx);
        }
      }
    }
    exEl.textContent=exTxt.toUpperCase();
  }
  if(totEl){
    const dSec=Number.isFinite(doneNow)?doneNow:getTrainingElapsedSec(state.ph,state.idx,Number.isFinite(remSecNow)?remSecNow:(p?p.d:0));
    const totLabel=ecTxt('total',null,'GESAMT');
    totEl.textContent=totLabel+': '+fmtPad(Math.max(0,Math.ceil(state.total-dSec)));
  }
}
export function renderTelemetryTicks(durSec){
  renderWarpLayers();
  renderEclipseRing();
  const g=$('#ring-ticks');if(!g)return;
  const isMatrix=state.cfg.layout==='dotmatrixdepth'||state.cfg.layout==='ringmatrix';
  if(!isMatrix){
    if(g.dataset.lay!=='none'||g.childNodes.length){g.innerHTML='';g.dataset.lay='none';g.dataset.sec='0';}
    return;
  }
  const lay=state.cfg.layout;
  if(g.dataset.lay===lay&&g.childNodes.length)return;
  g.dataset.lay=lay;g.dataset.sec='60';
  const isMix=lay==='ringmatrix';
  const parts=[];
  for(let k=0;k<60;k++){
    const ang=(k/60)*Math.PI*2;
    const c=Math.cos(ang),s=Math.sin(ang);
    const maj=k%5===0;
    const r1=isMix?(maj?48.4:48.7):(maj?48.3:48.6);
    const r2=isMix?(maj?50.4:49.9):(maj?50.6:50.1);
    const sw=isMix?(maj?0.72:0.46):(maj?0.85:0.58);
    parts.push(`<line${maj?' class="maj"':''} x1="${(50+r1*c).toFixed(2)}" y1="${(50+r1*s).toFixed(2)}" x2="${(50+r2*c).toFixed(2)}" y2="${(50+r2*s).toFixed(2)}" stroke-width="${sw}"/>`);
  }
  g.innerHTML=parts.join('');
}
export const DOT_MATRIX_FONT=Object.freeze({
  '0':[
    '0111110',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '0111110'
  ],
  '1':[
    '0001100',
    '0011100',
    '0111100',
    '0001100',
    '0001100',
    '0001100',
    '0001100',
    '0001100',
    '0111111'
  ],
  '2':[
    '0111110',
    '1100011',
    '0000011',
    '0000110',
    '0001100',
    '0011000',
    '0110000',
    '1100011',
    '1111111'
  ],
  '3':[
    '0111110',
    '1100011',
    '0000011',
    '0000110',
    '0011110',
    '0000011',
    '0000011',
    '1100011',
    '0111110'
  ],
  '4':[
    '0000110',
    '0001110',
    '0011110',
    '0110110',
    '1100110',
    '1111111',
    '0000110',
    '0000110',
    '0000110'
  ],
  '5':[
    '1111111',
    '1100000',
    '1100000',
    '1111110',
    '0000011',
    '0000011',
    '0000011',
    '1100011',
    '0111110'
  ],
  '6':[
    '0011110',
    '0110000',
    '1100000',
    '1111110',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '0111110'
  ],
  '7':[
    '1111111',
    '1100011',
    '0000011',
    '0000110',
    '0001100',
    '0011000',
    '0011000',
    '0011000',
    '0011000'
  ],
  '8':[
    '0111110',
    '1100011',
    '1100011',
    '1100011',
    '0111110',
    '1100011',
    '1100011',
    '1100011',
    '0111110'
  ],
  '9':[
    '0111110',
    '1100011',
    '1100011',
    '1100011',
    '0111111',
    '0000011',
    '0000110',
    '0001100',
    '0111000'
  ],
  ':':[
    '00',
    '00',
    '11',
    '11',
    '00',
    '11',
    '11',
    '00',
    '00'
  ]
});
export function isDotMatrixLayout(lay){
  return lay==='dotmatrixdepth'||lay==='ringmatrix';
}
export function renderDotMatrixTime(text){
  const str=String(text||'0:00');
  const pitch=8,r=3.25,gap=5,rows=9;
  let x=2;
  const parts=[];
  for(let ci=0;ci<str.length;ci++){
    const ch=str[ci];
    const glyph=DOT_MATRIX_FONT[ch]||DOT_MATRIX_FONT['0'];
    const cols=glyph[0].length;
    for(let ry=0;ry<rows;ry++){
      const row=glyph[ry];
      for(let rx=0;rx<cols;rx++){
        const cx=(x+rx*pitch+r).toFixed(1);
        const cy=(2+ry*pitch+r).toFixed(1);
        const on=row[rx]==='1';
        parts.push(`<circle class="${on?'dm-on':'dm-off'}" cx="${cx}" cy="${cy}" r="${r}"/>`);
      }
    }
    x+=cols*pitch+gap;
  }
  const totalW=Math.max(10,x-gap+2);
  const totalH=rows*pitch+2;
  return `<svg class="dm-svg" viewBox="0 0 ${totalW} ${totalH}" role="img" aria-label="${esc(str)}" preserveAspectRatio="xMidYMid meet">${parts.join('')}</svg>`;
}
const RING_TIME_WIDTH_RATIO={
  ring:0.74,
  combo:0.74,
  carbonring:0.72,
  warp:0.72,
  eclipse:0.74
};
let _timeFitKey='';
let _timeFitRaf=0;
let _timeFitBound=false;
function ensureTimeFitListeners(){
  if(_timeFitBound||typeof window==='undefined')return;
  _timeFitBound=true;
  window.addEventListener('resize',()=>{_timeFitKey='';fitTimeDisplay(true);},{passive:true});
  if(document.fonts&&document.fonts.ready){
    document.fonts.ready.then(()=>{_timeFitKey='';fitTimeDisplay(true);}).catch(()=>{});
  }
  if(document.fonts&&typeof document.fonts.addEventListener==='function'){
    document.fonts.addEventListener('loadingdone',()=>{_timeFitKey='';fitTimeDisplay(true);});
  }
}
export function fitTimeDisplay(force=false){
  ensureTimeFitListeners();
  const el=$('#time');
  if(!el)return;
  const lay=state.cfg.layout||'ring';
  if(isDotMatrixLayout(lay)){
    el.style.fontSize='';
    _timeFitKey='';
    return;
  }
  const tw=$('#tw')||el.parentElement;
  const twW=tw?tw.clientWidth:0;
  if(!twW){_timeFitKey='';return;}
  const txt=el.textContent||'';
  if(!txt){el.style.fontSize='';_timeFitKey='';return;}
  const ratio=Object.prototype.hasOwnProperty.call(RING_TIME_WIDTH_RATIO,lay)?RING_TIME_WIDTH_RATIO[lay]:0.92;
  const maxW=Math.max(60,twW*ratio);
  const key=`${lay}|${state.cfg.font||''}|${state.cfg.num||''}|${txt.length}|${Math.round(maxW)}`;
  if(!force&&key===_timeFitKey){
    // Guard against proportional fonts post-frame so countdown ticks never stall on sync layout.
    if(!_timeFitRaf&&typeof requestAnimationFrame==='function'){
      _timeFitRaf=requestAnimationFrame(()=>{
        _timeFitRaf=0;
        const curEl=$('#time');
        if(!curEl||!curEl.textContent)return;
        try{
          const rng=document.createRange();
          rng.selectNodeContents(curEl);
          if(rng.getBoundingClientRect().width>maxW+0.5)fitTimeDisplay(true);
        }catch(_){}
      });
    }
    return;
  }
  el.style.fontSize='';
  const basePx=parseFloat(getComputedStyle(el).fontSize)||48;
  const rng=document.createRange();
  rng.selectNodeContents(el);
  const rawW=rng.getBoundingClientRect().width;
  if(rawW>maxW&&maxW>0){
    let sz=Math.max(18,Math.floor(basePx*(maxW/rawW)*0.94*10)/10);
    el.style.fontSize=sz+'px';
    let guard=0;
    while(guard<8){
      rng.selectNodeContents(el);
      if(rng.getBoundingClientRect().width<=maxW)break;
      sz=Math.max(18,Math.round((sz-1)*10)/10);
      el.style.fontSize=sz+'px';
      guard++;
    }
  }
  _timeFitKey=key;
}
export function updateTimeDisplay(text){
  const el=$('#time');if(!el)return;
  const s=String(text||'0:00');
  if(isDotMatrixLayout(state.cfg.layout)){
    if(el.dataset.dmVal!==s||!el.querySelector('.dm-svg')){
      el.innerHTML=renderDotMatrixTime(s);
      el.dataset.dmVal=s;
      el.setAttribute('aria-label',s);
    }
    el.style.fontSize='';
    _timeFitKey='';
  }else{
    if(el.dataset.dmVal){delete el.dataset.dmVal;el.removeAttribute('aria-label');}
    el.textContent=s;
    fitTimeDisplay(false);
  }
}
export function setRingProgress(fracRemaining,totalFracRemaining){
  const lay=state.cfg.layout||'ring';
  const rem=Math.max(0,Math.min(1,Number.isFinite(fracRemaining)?fracRemaining:0));
  const emptyVis=rem<=0.0005?'hidden':'';
  if(lay==='eclipse'){
    const offset=(EC_PROG_CIRC*(1-rem)).toFixed(3);
    const ecP=$('#ec-prog'),ecG=$('#ec-prog-glow'),ecC=$('#ec-prog-core');
    if(ecP){ecP.style.strokeDashoffset=offset;ecP.style.visibility=emptyVis;}
    if(ecG){ecG.style.strokeDashoffset=offset;ecG.style.visibility=emptyVis;}
    if(ecC){ecC.style.strokeDashoffset=offset;ecC.style.visibility=emptyVis;}
    return;
  }
  if(lay==='warp'){
    const wOff=(WP_PROG_CIRC*(1-rem)).toFixed(3);
    const wpP=$('#wp-prog'),wpG=$('#wp-prog-glow'),wpC=$('#wp-prog-core');
    if(wpP){wpP.style.strokeDashoffset=wOff;wpP.style.visibility=emptyVis;}
    if(wpG){wpG.style.strokeDashoffset=wOff;wpG.style.visibility=emptyVis;}
    if(wpC){wpC.style.strokeDashoffset=wOff;wpC.style.visibility=emptyVis;}
    return;
  }
  if(lay==='bar'||lay==='oled'){
    const pbf=$('#pbar-fill');
    if(pbf){pbf.style.width=(rem*100).toFixed(3)+'%';pbf.style.visibility=emptyVis;}
    return;
  }
  if(lay==='minimal'||lay==='classic')return;

  const rf=$('#rf');
  const ringOff=(289.03*(1-rem)).toFixed(3);
  if(rf){rf.style.strokeDashoffset=ringOff;rf.style.visibility=emptyVis;}
  if(lay==='carbonring'){
    const rfCarb=$('#rf-carbon');
    if(rfCarb){rfCarb.style.strokeDashoffset=ringOff;rfCarb.style.visibility=emptyVis;}
  }
  const showPacing=state.cfg.showPacingSector!==false&&rem>0.001;
  const sr=44.0;
  const rp=$('#rp'),rt=$('#rp-tick');
  if(rp){
    if(!showPacing){
      rp.setAttribute('d','');
    }else if(rem>=0.999){
      rp.setAttribute('d',`M ${(50+sr).toFixed(1)} 50 A ${sr} ${sr} 0 1 1 ${(50-sr).toFixed(1)} 50 A ${sr} ${sr} 0 1 1 ${(50+sr).toFixed(1)} 50 Z`);
    }else{
      const ang=rem*Math.PI*2;
      const x=(50+sr*Math.cos(ang)).toFixed(2);
      const y=(50+sr*Math.sin(ang)).toFixed(2);
      const large=rem>0.5?1:0;
      rp.setAttribute('d',`M 50 50 L ${(50+sr).toFixed(1)} 50 A ${sr} ${sr} 0 ${large} 1 ${x} ${y} Z`);
    }
  }
  if(rt){
    if(!showPacing||rem>=0.999){
      rt.setAttribute('opacity','0');
    }else{
      const ang=rem*Math.PI*2;
      rt.setAttribute('x1','50');
      rt.setAttribute('y1','50');
      rt.setAttribute('x2',(50+sr*Math.cos(ang)).toFixed(2));
      rt.setAttribute('y2',(50+sr*Math.sin(ang)).toFixed(2));
      rt.setAttribute('opacity','1');
    }
  }
}
export function syncRunQuickAudio(){
  const b=$('#run-qaudio');if(!b)return;
  const on=state.cfg.beep!==false;
  b.classList.toggle('is-off',!on);
  b.setAttribute('aria-pressed',String(on));
  b.setAttribute('aria-label',on?t('timer.audioOnAria'):t('timer.audioOffAria'));
  b.innerHTML=on
    ?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
    :'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M22 9 16 15M16 9l6 6"/></svg>';
}
export function syncRunModeLabel(p){
  const el=$('#run-mode');if(!el)return;
  if(state.cfg.mode==='amrap'){el.textContent=state.rounds>0?`${modeLabel('amrap')} · ${state.rounds} ${t('timer.roundShort')}`:modeLabel('amrap');return;}
  if(state.cfg.mode==='rest'){el.textContent=t('phase.rest');return;}
  const base=(modeLabel(state.cfg.mode)||state.cfg.mode||'EMOM').toUpperCase();
  if(p&&p.t==='work'&&(p.n||1)>1){el.textContent=`${base} · ${t('timer.roundShort')} ${p.r||1}/${p.n}`;return;}
  if(p&&p.t==='prep'){el.textContent=`${base} · ${t('phase.prep')}`;return;}
  if(p&&p.t==='rest'){el.textContent=`${base} · ${p.label==='SATZPAUSE'?t('phase.setRest'):t('phase.rest')}`;return;}
  el.textContent=base;
}
export function syncRunCueLine(p){
  const cueEl=$('#excue');if(!cueEl)return;
  const cur=p||state.ph[state.idx];
  const cueObj=(cur&&state.cfg.showCues!==false&&cur.t==='work'&&cur.ex)?findEx(cur.ex):null;
  cueEl.textContent=cueObj?exCueLabel(cueObj):'';
}
export function getTrainingDurationSec(phases){
  return Array.isArray(phases)
    ?phases.reduce((a,x)=>a+(x&&x.t!=='prep'?Math.max(0,Number(x.d)||0):0),0)
    :0;
}
export function getTrainingElapsedSec(phases,curIdx,curPhaseRemSec){
  if(!Array.isArray(phases)||!phases.length)return 0;
  let done=0;
  const maxIdx=Math.min(Math.max(0,curIdx),phases.length);
  for(let k=0;k<maxIdx;k++){
    const item=phases[k];
    if(item&&item.t!=='prep')done+=Math.max(0,Number(item.d)||0);
  }
  const cur=phases[curIdx];
  if(cur&&cur.t!=='prep'){
    const d=Math.max(0,Number(cur.d)||0);
    const rem=Math.max(0,Math.min(d,Number(curPhaseRemSec)||0));
    done+=(d-rem);
  }
  return done;
}
export function renderRunQuickSheet(){
  const box=$('#run-qbox');if(!box)return;
  const qLayouts=[['ring',t('layout.ringShort')],['bar',t('layout.barShort')],['combo',t('layout.comboShort')],['minimal',t('layout.minimalShort')],['classic',t('layout.classicShort')],['oled',t('layout.oledShort')],['carbonring',t('layout.carbonringShort')],['dotmatrixdepth',t('layout.dotmatrixdepthShort')],['ringmatrix',t('layout.ringmatrixShort')],['warp',t('layout.warpShort')],['eclipse',t('layout.eclipseShort')]];
  const qtog=(k,lbl,on)=>`<div class="run-qrow"><span>${esc(lbl)}</span><button type="button" class="tg ${on?'on':''}" data-qtog="${k}" role="switch" aria-checked="${Boolean(on)}" aria-label="${esc(lbl)}"></button></div>`;
  box.innerHTML=`<div class="run-qhd"><b>${esc(t('timer.quickTitle'))}</b><button type="button" class="rank-gal-x" id="run-qclose" aria-label="${esc(t('common.close'))}">✕</button></div>`
    +`<div class="run-qtogs">`
    +qtog('beep',t('timer.quickBeeps'),state.cfg.beep!==false)
    +qtog('showPacingSector',t('timer.quickPacing'),state.cfg.showPacingSector!==false)
    +qtog('showCues',t('timer.quickCues'),state.cfg.showCues!==false)
    +`</div>`
    +`<div><span class="run-qsec-lbl">${esc(t('timer.quickLayout'))}</span><div class="run-qpills">${qLayouts.map(([k,n])=>`<button type="button" class="run-qpill ${state.cfg.layout===k?'on':''}" data-qlay="${k}"><span>${esc(n)}</span></button>`).join('')}</div></div>`
    +`<div><span class="run-qsec-lbl">${esc(t('timer.quickNum'))}</span><div class="run-qpills">${NUMS.map(([k])=>`<button type="button" class="run-qpill ${state.cfg.num===k?'on':''}" data-qnum="${k}"><span>${esc(t('num.'+k))}</span></button>`).join('')}</div></div>`;
}

export function syncRunPhaseColor(){
  const runEl=$('#run');if(!runEl)return;
  const rs=getComputedStyle(document.documentElement);
  const toRgb=(hex,fallback)=>{
    const h=normHex6(hex);if(!h)return fallback;
    const n=parseInt(h.slice(1),16);
    return ((n>>16)&255)+','+((n>>8)&255)+','+(n&255);
  };
  const accRgb=rs.getPropertyValue('--accent-rgb').trim()||'139,112,224';
  const rgb=runEl.classList.contains('is-paused')?'124,133,148'
    :runEl.classList.contains('work')?toRgb(rs.getPropertyValue('--c-work').trim(),'31,163,84')
    :runEl.classList.contains('rest')?toRgb(rs.getPropertyValue('--c-rest').trim(),'201,62,86')
    :runEl.classList.contains('prep')?toRgb(rs.getPropertyValue('--c-prep').trim(),'212,144,34')
    :accRgb;
  runEl.style.setProperty('--pc-rgb',rgb);
}

export const refitActiveRun=()=>{
  const runEl=$('#run');
  if(!runEl||runEl.hidden)return;
  fitSingleLine($('#ex'));
  fitSingleLine($('#nx'));
};
