/**
 * Shared SVG icons, exercise icons, app icon generator, and brand logo cloning.
 */
import { state } from "../../core/state.js";
import { $, esc } from "../../core/utils.js";
import { EX_DB, findEx } from "../../data/exercises.js";
import { exNameLabel } from "../../data/defaults.js";
import { getExEquip } from "../../data/exercises.js";
import { getEffectiveAccentHex } from "../theme.js";
import { t } from "../../data/defaults.js";

export function makeAppIconDataUrl(accent='#9B7BFF'){
  try{
    const acc=/^#[0-9a-f]{6}$/i.test(accent)?accent:'#9B7BFF';
    const r0=parseInt(acc.slice(1,3),16),g0=parseInt(acc.slice(3,5),16),b0=parseInt(acc.slice(5,7),16);
    const rgba=a=>`rgba(${r0},${g0},${b0},${a})`;
    const S=512,SC=3.60,CX=70,CY=70;

    const c=document.createElement('canvas');
    c.width=S;c.height=S;
    const g=c.getContext('2d');

    const bg=g.createLinearGradient(0,0,S,S);
    bg.addColorStop(0,'#171b23');
    bg.addColorStop(1,'#090b10');
    g.fillStyle=bg;
    g.fillRect(0,0,S,S);

    const glow=g.createRadialGradient(S/2,S/2,12,S/2,S/2,S*0.48);
    glow.addColorStop(0,rgba(0.36));
    glow.addColorStop(0.55,rgba(0.12));
    glow.addColorStop(1,rgba(0));
    g.fillStyle=glow;
    g.fillRect(0,0,S,S);

    const applyLogoXform=ctx=>{
      ctx.translate(S/2,S/2);
      ctx.scale(SC,SC);
      ctx.translate(-CX,-CY);
    };

    const poly=(ctx,pts,fill)=>{
      ctx.beginPath();
      ctx.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.closePath();
      ctx.fillStyle=fill;
      ctx.fill();
    };

    const linGrad=(ctx,x0,y0,x1,y1,stops)=>{
      const gr=ctx.createLinearGradient(x0,y0,x1,y1);
      stops.forEach(([o,c])=>gr.addColorStop(o,c));
      return gr;
    };

    /* Offscreen woven carbon-fiber tile */
    const cp=document.createElement('canvas');
    cp.width=28;cp.height=28;
    const cpg=cp.getContext('2d');
    cpg.fillStyle='#101318';
    cpg.fillRect(0,0,28,28);
    cpg.fillStyle='#1a1f27';
    cpg.fillRect(0,0,14,14);
    cpg.fillRect(14,14,14,14);
    cpg.fillStyle='rgba(44,51,64,0.72)';
    cpg.fillRect(0,0,14,6);
    cpg.fillRect(14,14,14,6);
    cpg.fillStyle='rgba(37,43,54,0.58)';
    cpg.fillRect(14,0,6,14);
    cpg.fillRect(0,14,6,14);
    cpg.fillStyle='rgba(7,9,13,0.75)';
    cpg.fillRect(0,11.5,14,2.5);
    cpg.fillRect(14,25.5,14,2.5);
    const carbonPat=g.createPattern(cp,'repeat');

    g.save();
    applyLogoXform(g);
    g.lineCap='round';

    /* Inner woven carbon plate (r = 44.5) */
    g.save();
    g.beginPath();g.arc(CX,CY,44.5,0,Math.PI*2);g.clip();
    g.fillStyle=carbonPat||'#141820';
    g.fillRect(20,20,100,100);
    const cvig=g.createRadialGradient(CX-6,CY-11,4,CX,CY,46);
    cvig.addColorStop(0,'rgba(255,255,255,0.08)');
    cvig.addColorStop(0.56,'rgba(0,0,0,0.08)');
    cvig.addColorStop(1,'rgba(0,0,0,0.70)');
    g.fillStyle=cvig;
    g.fillRect(20,20,100,100);
    g.restore();

    /* Outer track & accent-coupled opposing neon arcs (r = 58.5) */
    g.strokeStyle='rgba(138,148,166,0.28)';
    g.lineWidth=1.2;
    g.beginPath();g.arc(CX,CY,58.5,0,Math.PI*2);g.stroke();

    const drawArcLayers=(startDeg,spanDeg)=>{
      const a0=startDeg*Math.PI/180,a1=(startDeg+spanDeg)*Math.PI/180;
      g.beginPath();g.arc(CX,CY,58.5,a0,a1);g.strokeStyle=rgba(0.28);g.lineWidth=4.4;g.stroke();
      g.beginPath();g.arc(CX,CY,58.5,a0,a1);g.strokeStyle=rgba(0.96);g.lineWidth=2.0;g.stroke();
      g.beginPath();g.arc(CX,CY,58.5,a0,a1);g.strokeStyle='rgba(255,255,255,0.62)';g.lineWidth=0.75;g.stroke();
    };
    drawArcLayers(-90,98);
    drawArcLayers(90,84);

    /* Main 3D brushed accent-coupled metallic bezel ring (r = 51.5) — single monotonic white -> accent -> dark arc matching hero SVG */
    const mixRgb=(a,b,t)=>`rgb(${Math.round(a[0]+(b[0]-a[0])*t)},${Math.round(a[1]+(b[1]-a[1])*t)},${Math.round(a[2]+(b[2]-a[2])*t)})`;
    const accRgb=[r0,g0,b0],whtRgb=[255,255,255],drkRgb=[7,10,15];
    g.strokeStyle='rgba(12,15,21,0.82)';
    g.lineWidth=6.4;
    g.beginPath();g.arc(CX,CY,51.5,0,Math.PI*2);g.stroke();
    g.strokeStyle=rgba(0.22);
    g.lineWidth=4.8;
    g.beginPath();g.arc(CX,CY,51.5,0,Math.PI*2);g.stroke();
    const SEGS=42,A_START=135*Math.PI/180,A_SPAN=-275*Math.PI/180;
    for(let i=0;i<SEGS;i++){
      const t0=i/SEGS,t1=(i+1)/SEGS,tm=(t0+t1)/2;
      const a0=A_START+A_SPAN*t0,a1=A_START+A_SPAN*Math.min(1,t1+0.008);
      let col;
      if(tm<0.36){col=mixRgb(whtRgb,accRgb,Math.pow(tm/0.36,0.82));}
      else if(tm<0.48){col=mixRgb(accRgb,accRgb,0);}
      else{col=mixRgb(accRgb,drkRgb,Math.pow((tm-0.48)/0.52,1.15)*0.80);}
      g.lineCap=(i===0||i===SEGS-1)?'round':'butt';
      g.strokeStyle=col;
      g.lineWidth=4.6;
      g.beginPath();g.arc(CX,CY,51.5,a0,a1,true);g.stroke();
    }
    g.lineCap='round';

    /* Mid titanium bevel & segmented ring (r = 44.5) */
    const platInner=linGrad(g,114,26,26,114,[
      [0,'#dfe6ef'],[0.30,'#6d7685'],[0.56,'#373e49'],[0.82,'#c3ccd8'],[1,'#596270']
    ]);
    g.strokeStyle='rgba(9,12,17,0.88)';
    g.lineWidth=3.2;
    g.beginPath();g.arc(CX,CY,44.5,0,Math.PI*2);g.stroke();
    g.strokeStyle=platInner;
    g.lineWidth=1.8;
    g.beginPath();g.arc(CX,CY,44.5,0,Math.PI*2);g.stroke();
    g.save();
    g.translate(CX,CY);g.rotate(-155*Math.PI/180);
    g.setLineDash([72,28,52,24,64,40]);
    g.strokeStyle='rgba(226,232,240,0.62)';
    g.lineWidth=1.35;
    g.beginPath();g.arc(0,0,44.5,0,Math.PI*2);g.stroke();
    g.restore();

    /* Inner dashed dial ring (r = 38) */
    g.save();
    g.setLineDash([3.2,5.33]);
    g.strokeStyle='rgba(154,165,181,0.34)';
    g.lineWidth=1.15;
    g.beginPath();g.arc(CX,CY,38,0,Math.PI*2);g.stroke();
    g.restore();

    /* Translucent accent-coupled glass pull-up bar */
    g.strokeStyle=rgba(0.30);g.lineWidth=9.4;
    g.beginPath();g.moveTo(35,39.5);g.lineTo(105,39.5);g.stroke();
    g.strokeStyle='rgba(7,9,13,0.68)';g.lineWidth=7.8;
    g.beginPath();g.moveTo(35,39.5);g.lineTo(105,39.5);g.stroke();
    g.strokeStyle='rgba(226,232,240,0.42)';g.lineWidth=6.6;
    g.beginPath();g.moveTo(35,39.5);g.lineTo(105,39.5);g.stroke();
    g.strokeStyle=rgba(0.96);g.lineWidth=4.6;
    g.beginPath();g.moveTo(35,39.5);g.lineTo(105,39.5);g.stroke();
    const barGlass=linGrad(g,0,36,0,43,[
      [0,'rgba(255,255,255,0.62)'],[0.45,'rgba(255,255,255,0.10)'],[1,'rgba(11,14,20,0.46)']
    ]);
    g.strokeStyle=barGlass;g.lineWidth=5.2;
    g.beginPath();g.moveTo(35,39.5);g.lineTo(105,39.5);g.stroke();
    g.strokeStyle='rgba(255,255,255,0.36)';g.lineWidth=2.0;
    g.beginPath();g.moveTo(36.2,39.5);g.lineTo(103.8,39.5);g.stroke();
    g.strokeStyle='rgba(255,255,255,0.86)';g.lineWidth=1.0;
    g.beginPath();g.moveTo(36.2,38.2);g.lineTo(103.8,38.2);g.stroke();
    g.restore();

    /* Offscreen-composited faceted 3D platinum / graphite pull-up figure */
    const fc=document.createElement('canvas');
    fc.width=S;fc.height=S;
    const fg=fc.getContext('2d');
    applyLogoXform(fg);
    fg.lineJoin='round';

    const gHi=linGrad(fg,54,37,76,105,[[0,'#fbfdff'],[1,'#d2dae4']]);
    const gMid=linGrad(fg,56,38,80,96,[[0,'#c9d1dc'],[1,'#7c8594']]);
    const gLo=linGrad(fg,62,40,86,105,[[0,'#717a89'],[1,'#373e4a']]);
    const gDeep=linGrad(fg,66,44,86,105,[[0,'#525a67'],[1,'#222731']]);

    /* Arms */
    poly(fg,[[53.8,38.4],[55.6,37.4],[59.6,57.1],[58.0,58.6]],gHi);
    poly(fg,[[55.6,37.4],[57.5,38.4],[61.5,55.9],[59.6,57.1]],gMid);
    poly(fg,[[58.0,58.6],[59.6,57.1],[63.3,57.5],[63.6,60.4]],gLo);
    poly(fg,[[59.6,57.1],[61.5,55.9],[63.3,57.5]],gHi);
    poly(fg,[[86.2,38.4],[84.4,37.4],[80.4,57.1],[82.0,58.6]],gLo);
    poly(fg,[[84.4,37.4],[82.5,38.4],[78.5,55.9],[80.4,57.1]],gMid);
    poly(fg,[[82.0,58.6],[80.4,57.1],[76.7,57.5],[76.4,60.4]],gDeep);
    poly(fg,[[80.4,57.1],[78.5,55.9],[76.7,57.5]],gHi);

    /* Faceted Head */
    fg.save();
    fg.beginPath();fg.arc(70,49.7,5.15,0,Math.PI*2);fg.clip();
    poly(fg,[[68.9,48.5],[64.5,45.5],[70,44.2]],'#f7faff');
    poly(fg,[[68.9,48.5],[70,44.2],[75.5,45.5]],'#dfe6ef');
    poly(fg,[[68.9,48.5],[75.5,45.5],[75.5,49.7]],'#aeb7c4');
    poly(fg,[[68.9,48.5],[75.5,49.7],[74.2,54.2]],'#6f7887');
    poly(fg,[[68.9,48.5],[74.2,54.2],[70,55.2]],'#414855');
    poly(fg,[[68.9,48.5],[70,55.2],[65.5,54.2]],'#5e6775');
    poly(fg,[[68.9,48.5],[65.5,54.2],[64.5,49.7]],'#8b94a3');
    poly(fg,[[68.9,48.5],[64.5,49.7],[64.5,45.5]],'#d8e0ea');
    fg.restore();
    fg.beginPath();fg.arc(70,49.7,5.15,0,Math.PI*2);
    fg.strokeStyle='rgba(226,232,240,0.45)';fg.lineWidth=0.45;fg.stroke();

    /* Faceted Torso */
    poly(fg,[[63.1,57.5],[76.9,57.5],[70,62.6]],'#eef3f8');
    poly(fg,[[63.1,57.5],[70,62.6],[64.7,68.4]],gHi);
    poly(fg,[[76.9,57.5],[75.3,68.4],[70,62.6]],gMid);
    poly(fg,[[70,62.6],[64.7,68.4],[70,72.4]],'#c2cad6');
    poly(fg,[[70,62.6],[70,72.4],[75.3,68.4]],gLo);
    poly(fg,[[64.7,68.4],[65.65,78.2],[70,72.4]],'#7c8594');
    poly(fg,[[75.3,68.4],[70,72.4],[74.35,78.2]],gDeep);
    poly(fg,[[65.65,78.2],[74.35,78.2],[70,72.4]],'#586170');

    /* Faceted Legs */
    poly(fg,[[65.15,78.3],[67.05,76.5],[67.05,103.3],[65.15,103.8]],gHi);
    poly(fg,[[67.05,76.5],[68.90,78.3],[68.90,103.8],[67.05,103.3]],gLo);
    poly(fg,[[65.15,103.8],[67.05,103.3],[68.90,103.8],[67.05,105.1]],'#3a414d');
    poly(fg,[[71.10,78.3],[72.95,76.5],[72.95,103.3],[71.10,103.8]],gHi);
    poly(fg,[[72.95,76.5],[74.85,78.3],[74.85,103.8],[72.95,103.3]],gDeep);
    poly(fg,[[71.10,103.8],[72.95,103.3],[74.85,103.8],[72.95,105.1]],'#2d333e');

    /* Composite grounded 3D shadow + crisp faceted figure */
    g.save();
    g.shadowColor='rgba(4,6,10,0.82)';
    g.shadowBlur=16;
    g.shadowOffsetY=7;
    g.drawImage(fc,0,0);
    g.restore();

    return c.toDataURL('image/png');
  }catch(e){return '';}
}
export function getInfoIconUrl(){
  if(!state._infoIconUrl)state._infoIconUrl=makeAppIconDataUrl('#9B7BFF');
  return state._infoIconUrl;
}
export function makeAppIcon(){
  try{
    const accHex=(typeof getEffectiveAccentHex==='function'?getEffectiveAccentHex():(state.cfg.acc||'#9B7BFF'));
    const url=makeAppIconDataUrl(accHex);
    if(!url)return;
    const a=$('#apple-icon'),f=$('#fav-icon');
    if(a)a.href=url;
    if(f)f.href=url;
  }catch(e){}
}


export function exIcon(name){
  const n=(name||'').toLowerCase();
  const s='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  // 1. Handstand & Push-up Varianten (spezifisch vor allgemein!)
  if(/handstand.*(push|liegestütz|press)|hspu/.test(n)){
    return s+'<line x1="2.5" y1="21" x2="21.5" y2="21" stroke-opacity=".35"/><line x1="18.5" y1="2.5" x2="18.5" y2="21" stroke-opacity=".42"/><circle cx="14" cy="18.3" r="1.6" fill="currentColor" stroke="none"/><path d="M12.2 21L10.4 17.2L14 15.2L16.8 17.2L15.8 21M14 15.2L16 3.5H18.2"/></svg>';
  }
  if(/wall\s*handstand|wand.*handstand|handstand/.test(n)){
    return s+'<line x1="2.5" y1="21" x2="21.5" y2="21" stroke-opacity=".35"/><line x1="18.5" y1="2.5" x2="18.5" y2="21" stroke-opacity=".42"/><circle cx="12.2" cy="17.6" r="1.6" fill="currentColor" stroke="none"/><path d="M14.5 21V15.4L16.1 3.5H18.2M14.5 15.4L12.8 13.8"/></svg>';
  }
  if(/pike\s*push|pike.*liegestütz/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="17.6" cy="16.8" r="1.6" fill="currentColor" stroke="none"/><path d="M4.5 20.5L10.5 7.5L15.8 13.4L16.4 20.5"/></svg>';
  }
  if(/incline\s*bar\s*push/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><path d="M18.5 9.5V21M15 9.5H20.5" stroke-opacity=".55"/><circle cx="17.8" cy="5.8" r="1.6" fill="currentColor" stroke="none"/><path d="M4.2 20.2L14.2 9.8L16.6 10.6"/></svg>';
  }
  if(/incline\s*push/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><path d="M14.5 13.5H21V21" stroke-opacity=".48"/><circle cx="16.8" cy="6.8" r="1.6" fill="currentColor" stroke="none"/><path d="M4.2 20.2L14.2 10.2L16.2 13.5"/></svg>';
  }
  if(/decline\s*push/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><path d="M2.5 13.5H8V21" stroke-opacity=".48"/><circle cx="18.6" cy="14" r="1.6" fill="currentColor" stroke="none"/><path d="M5 13.4L16.2 16.2L16.2 20.4"/></svg>';
  }
  if(/wide\s*push/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="12" cy="8.2" r="1.7" fill="currentColor" stroke="none"/><path d="M3.5 19.5L7.5 12.6H16.5L20.5 19.5M8.5 12.6L12 14.5L15.5 12.6M10.2 14.5L9.4 20M13.8 14.5L14.6 20"/></svg>';
  }
  if(/hand[\s-]*release\s*push/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="18.8" cy="15.2" r="1.6" fill="currentColor" stroke="none"/><path d="M3.6 19.2H16.4M14.5 16.4L17 12.2M13.2 14.2L15.2 11.4"/></svg>';
  }
  if(/wand[-\s]*liegestütz|wall\s*push/.test(n)){
    return s+'<line x1="2.5" y1="21" x2="21.5" y2="21" stroke-opacity=".35"/><line x1="19" y1="3" x2="19" y2="21" stroke-opacity=".42"/><circle cx="13.8" cy="7.2" r="1.7" fill="currentColor" stroke="none"/><path d="M6.2 21L13.5 10.6L19 10.6M13.5 10.6L14.5 8.8"/></svg>';
  }
  if(/knie[-\s]*liegestütz|knee\s*push/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="18.6" cy="10.4" r="1.7" fill="currentColor" stroke="none"/><path d="M4.5 16.5L7.6 19.8L16.2 12.6L17.2 16.2L16.2 20.2"/></svg>';
  }
  if(/diamant[-\s]*liegestütz|diamond\s*push/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="18.4" cy="10.4" r="1.7" fill="currentColor" stroke="none"/><path d="M4 19.8L15.8 12.2L16.5 16.4L15.4 19.8M15.4 19.8L16.8 18.2L18.2 19.8"/></svg>';
  }
  if(/archer\s*push|archer[-\s]*liegestütz/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="17.8" cy="10.8" r="1.7" fill="currentColor" stroke="none"/><path d="M3.8 19.6L15 12.8L14.4 20M15 12.8L20.8 19.8"/></svg>';
  }

  // 2. Pull-up / Lever / Muscle-up / Hang / Bar-Varianten
  if(/dead\s*hang/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="12" cy="10.4" r="1.6" fill="currentColor" stroke="none"/><path d="M9.5 4V11.8L12 12.6L14.5 11.8V4M12 12.6V17.4L11 21.5M12 17.4L13 21.5"/></svg>';
  }
  if(/active\s*hang/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="12" cy="8.4" r="1.6" fill="currentColor" stroke="none"/><path d="M9.2 4L9.6 10.6H14.4L14.8 4M12 10.6V16.6L10.8 21.2M12 16.6L13.2 21.2"/><path d="M5.2 9.2V12.8M4 11.6L5.2 12.8L6.4 11.6M18.8 9.2V12.8M17.6 11.6L18.8 12.8L20 11.6" stroke-width="1.5"/></svg>';
  }
  if(/front\s*lever|tucked\s*lever/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="6.2" cy="12.5" r="1.6" fill="currentColor" stroke="none"/><path d="M7.5 4L9.8 12.5H17.5L14.5 9L17.5 8.5"/></svg>';
  }
  if(/muscle[\s-]*up/.test(n)){
    return s+'<line x1="3" y1="11.5" x2="21" y2="11.5"/><circle cx="12" cy="4.2" r="1.7" fill="currentColor" stroke="none"/><path d="M8 11.5L7.5 8.2L12 7.2L16.5 8.2L16 11.5M12 7.2V14.5L10.6 20.8M12 14.5L13.4 20.8"/></svg>';
  }
  if(/australian|inverted\s*row/.test(n)){
    return s+'<line x1="3" y1="20" x2="21" y2="20" stroke-opacity=".35"/><path d="M19 7V20M12 7H20"/><circle cx="17" cy="10.8" r="1.7" fill="currentColor" stroke="none"/><path d="M4.5 19.5L14.5 12.5L15 7"/></svg>';
  }
  if(/scapula\s*pull/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="12" cy="9.2" r="1.7" fill="currentColor" stroke="none"/><path d="M8.8 4L9.5 11.5H14.5L15.2 4M12 11.5V16.8L10.6 21.2M12 16.8L13.4 21.2M7 10.5L8.2 12M17 10.5L15.8 12"/></svg>';
  }
  if(/negativ.*klimm|negative\s*pull/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="11" cy="6.6" r="1.7" fill="currentColor" stroke="none"/><path d="M7.5 4L7.2 8.2L11 9.8L14.8 8.2L14.5 4M11 9.8V16.5L9.5 21M11 16.5L12.5 21"/><path d="M19 10.5V17.5M17.3 15.8L19 17.5L20.7 15.8"/></svg>';
  }
  if(/archer\s*pull/.test(n)){
    return s+'<line x1="2" y1="4" x2="22" y2="4"/><circle cx="8.5" cy="6.8" r="1.6" fill="currentColor" stroke="none"/><path d="M5 4L5.5 8.5L8.5 9.5L18.5 4M8.5 9.5V16L7.2 21M8.5 16L9.8 21"/></svg>';
  }
  if(/chin[\s-]*up/.test(n)){
    return s+'<line x1="3" y1="5.5" x2="21" y2="5.5"/><circle cx="12" cy="3.6" r="1.6" fill="currentColor" stroke="none"/><path d="M9.5 5.5L9.2 9.5L12 8.5L14.8 9.5L14.5 5.5M12 8.5V15.5L10.4 21M12 15.5L13.6 21"/></svg>';
  }
  if(/knee\s*tuck/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="11.5" cy="7.2" r="1.6" fill="currentColor" stroke="none"/><path d="M8.5 4L9.8 9.4H13.4L14.8 4M11.6 9.4L12.4 13.8L16.2 10.8L14 15.2"/></svg>';
  }
  if(/knee\s*raise|knieheben(?![a-zäöü])/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="12" cy="7.5" r="1.7" fill="currentColor" stroke="none"/><path d="M8.5 4L10 9.5H14L15.5 4M12 9.5V14.5L17 12L15.5 16.8"/></svg>';
  }
  if(/hanging.*leg\s*raise|hängend.*bein/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="12" cy="7.5" r="1.7" fill="currentColor" stroke="none"/><path d="M8.5 4L10 9.5H14L15.5 4M12 9.5V15.5L19 14.5"/></svg>';
  }
  if(/superman\s*pull/.test(n)){
    return s+'<line x1="2" y1="19.5" x2="22" y2="19.5" stroke-opacity=".35"/><circle cx="17.5" cy="11.8" r="1.6" fill="currentColor" stroke="none"/><path d="M3.5 13.4L8.5 17H14.5L16.2 13.8M13.5 14.2L10.5 10.5L12.5 9.2M19.2 13.6L21 10.8" stroke-width="1.9"/></svg>';
  }
  if(/klimm|pull/.test(n)){
    return s+'<line x1="3" y1="4" x2="21" y2="4"/><circle cx="12" cy="7.5" r="1.7" fill="currentColor" stroke="none"/><path d="M7.5 4L6.8 8.5L9.5 10.5H14.5L17.2 8.5L16.5 4M12 10.5V16M12 16L10.3 21.5M12 16L13.7 21.5"/></svg>';
  }

  // 3. Push & Dip Varianten
  if(/bank[-\s]*dip|bench\s*dip/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><path d="M3 13H8V21"/><circle cx="10.2" cy="8.5" r="1.7" fill="currentColor" stroke="none"/><path d="M7 13L9.5 15.8L14.5 19.8H20M9.5 11.2L9.5 15.8"/></svg>';
  }
  if(/dip/.test(n)){
    return s+'<path d="M4.5 12H7.5M6 12V21M16.5 12H19.5M18 12V21"/><circle cx="12" cy="5.5" r="1.8" fill="currentColor" stroke="none"/><path d="M6.5 12L9.5 9H14.5L17.5 12M12 9V15.5M12 15.5L10.2 21M12 15.5L13.8 21"/></svg>';
  }
  if(/liegestütz|push/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="18.5" cy="9.5" r="1.8" fill="currentColor" stroke="none"/><path d="M4.5 19.2L16.5 11.5M16 11.8L17.2 15.5L15.8 19.5"/></svg>';
  }

  // 4. Equipment (Kurzhantel / Kettlebell / Langhantel)
  if(/(kettlebell|kb).*(halo)/.test(n)){
    return s+'<circle cx="12" cy="11.2" r="2.2" fill="currentColor" stroke="none"/><path d="M12 13.8V19.6M9.5 21.5L12 19.6L14.5 21.5" stroke-width="2"/><ellipse cx="12" cy="9.2" rx="7.2" ry="3.2" stroke-opacity=".72" stroke-dasharray="2.5 2"/><circle cx="19" cy="8.2" r="2" fill="currentColor" stroke="none"/></svg>';
  }
  if(/(kettlebell|kb).*(thruster)/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="12" cy="8.8" r="1.6" fill="currentColor" stroke="none"/><path d="M12 11L9 15.2L11.5 20.4M12 11L15 15.2L12.5 20.4M12 11.5L8 7.5V4.8M12 11.5L16 7.5V4.8"/><circle cx="8" cy="3.6" r="1.7"/><circle cx="16" cy="3.6" r="1.7"/></svg>';
  }
  if(/(kettlebell|kb).*(floor\s*press)/.test(n)){
    return s+'<line x1="2" y1="19.5" x2="22" y2="19.5" stroke-opacity=".35"/><circle cx="5.6" cy="15.8" r="1.6" fill="currentColor" stroke="none"/><path d="M7.6 17.6H15.2L17.4 13.8L20.4 18.8M11.6 17.6V9.4"/><path d="M10.1 9.4a1.5 1.5 0 0 1 3 0"/><circle cx="11.6" cy="6.8" r="2.1"/></svg>';
  }
  if(/(kettlebell|kb).*(deadlift|kreuzheb)/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="15.8" cy="7.8" r="1.6" fill="currentColor" stroke="none"/><path d="M14.2 9.4L8.6 12.2L9.8 20.4M13.8 9.8L15.2 15"/><path d="M13.8 15.6a1.4 1.4 0 0 1 2.8 0"/><circle cx="15.2" cy="18.2" r="2.2"/></svg>';
  }
  if(/(kettlebell|kb).*(ruder|row)/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="17" cy="7.5" r="1.7" fill="currentColor" stroke="none"/><path d="M15 9.2L9.5 12.2L8.2 21M9.5 12.2L12.5 21M14.2 9.8L14.2 13.8"/><path d="M12.8 14.5a1.4 1.4 0 0 1 2.8 0"/><circle cx="14.2" cy="16.8" r="2.1"/></svg>';
  }
  if(/(kettlebell|kb).*(clean|press)/.test(n)){
    return s+'<line x1="4" y1="21" x2="20" y2="21" stroke-opacity=".35"/><circle cx="11" cy="7.8" r="1.7" fill="currentColor" stroke="none"/><path d="M11 10.4V15.4L9.2 20.5M11 15.4L12.8 20.5M11 11.4L7.5 13.4M11 11.4L15.4 8.2V5.4"/><path d="M14.1 5.4a1.4 1.4 0 0 1 2.8 0"/><circle cx="15.5" cy="3.6" r="1.7"/></svg>';
  }
  if(/(kurzhantel|dumbbell|\bkh\b).*(russian\s*twist)/.test(n)){
    return s+'<line x1="2.5" y1="20" x2="21.5" y2="20" stroke-opacity=".35"/><circle cx="6.8" cy="8.4" r="1.6" fill="currentColor" stroke="none"/><path d="M7.6 11L10.8 18.2L15.4 13.6L18.8 16.8M7.8 12.8L13.5 11.2"/><line x1="12.2" y1="9.6" x2="15.4" y2="9.6"/><line x1="12.2" y1="8.2" x2="12.2" y2="11"/><line x1="15.4" y1="8.2" x2="15.4" y2="11"/></svg>';
  }
  if(/(kurzhantel|dumbbell|\bkh\b).*(thruster)/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="12" cy="8.8" r="1.6" fill="currentColor" stroke="none"/><path d="M12 11L9 15.2L11.5 20.4M12 11L15 15.2L12.5 20.4M12 11.5L7.6 8.2L7.6 4.8M12 11.5L16.4 8.2L16.4 4.8"/><line x1="6" y1="4.4" x2="9.2" y2="4.4"/><line x1="14.8" y1="4.4" x2="18" y2="4.4"/></svg>';
  }
  if(/(kurzhantel|dumbbell|\bkh\b).*(ruder|row)|einarmig.*ruder/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="17" cy="7.5" r="1.7" fill="currentColor" stroke="none"/><path d="M15 9.2L9.5 12.2L8.2 21M9.5 12.2L12.5 21M14.2 9.8L13.8 14.5"/><line x1="11.5" y1="15.8" x2="16.1" y2="15.8"/><line x1="11.5" y1="14.2" x2="11.5" y2="17.4"/><line x1="16.1" y1="14.2" x2="16.1" y2="17.4"/></svg>';
  }
  if(/(kurzhantel|dumbbell|\bkh\b).*(ausfall|lunge)/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="11.5" cy="4.8" r="1.7" fill="currentColor" stroke="none"/><path d="M11.5 7.4V13.6H16.8V20.5M11.5 13.6L7.2 18.2L4.2 20.5M11.5 9L14.5 12.2"/><line x1="13" y1="12.2" x2="16" y2="12.2"/><line x1="13" y1="10.9" x2="13" y2="13.5"/><line x1="16" y1="10.9" x2="16" y2="13.5"/></svg>';
  }
  if(/(kurzhantel|dumbbell|\bkh\b).*(squat|kniebeug)/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="13" cy="5.2" r="1.7" fill="currentColor" stroke="none"/><path d="M12.2 8.2L8.4 13.8L14.2 14.4L12.6 20.5H15.2M12.2 8.8L16.2 11.4"/><line x1="16.2" y1="9.6" x2="16.2" y2="13.2"/><line x1="15" y1="9.6" x2="17.4" y2="9.6"/><line x1="15" y1="13.2" x2="17.4" y2="13.2"/></svg>';
  }
  if(/goblet/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="12.5" cy="5.2" r="1.7" fill="currentColor" stroke="none"/><path d="M12 8.2L8.4 13.8L14.2 14.4L12.6 20.5H15.2M12 9L16.2 10.6"/><circle cx="17.6" cy="11.2" r="1.9"/></svg>';
  }
  if(/hammer\s*curl/.test(n)){
    return s+'<line x1="4" y1="21" x2="20" y2="21" stroke-opacity=".35"/><circle cx="11" cy="5" r="1.8" fill="currentColor" stroke="none"/><path d="M11 8V14.5L9.2 20.5M11 14.5L13 20.5M11 9.5L13.5 13.2L16.5 10.5"/><line x1="16.5" y1="7.2" x2="16.5" y2="12.2"/><line x1="15.1" y1="7.2" x2="17.9" y2="7.2"/><line x1="15.1" y1="12.2" x2="17.9" y2="12.2"/></svg>';
  }
  if(/curl/.test(n)){
    return s+'<line x1="4" y1="21" x2="20" y2="21" stroke-opacity=".35"/><circle cx="11" cy="5" r="1.8" fill="currentColor" stroke="none"/><path d="M11 8V14.5L9.2 20.5M11 14.5L13 20.5M11 9.5L14 13L15.8 9.2"/><line x1="13.8" y1="8.8" x2="17.8" y2="8.8"/><line x1="13.8" y1="7.4" x2="13.8" y2="10.2"/><line x1="17.8" y1="7.4" x2="17.8" y2="10.2"/></svg>';
  }
  if(/schulterdrück|shoulder\s*press|overhead\s*press|military\s*press|arnold\s*press/.test(n)){
    return s+'<line x1="4" y1="21" x2="20" y2="21" stroke-opacity=".35"/><circle cx="12" cy="7.5" r="1.7" fill="currentColor" stroke="none"/><path d="M12 10V15L10 20.5M12 15L14 20.5M7.5 4.8L8.2 9.8H15.8L16.5 4.8"/><line x1="5.6" y1="4.5" x2="9.4" y2="4.5"/><line x1="14.6" y1="4.5" x2="18.4" y2="4.5"/><line x1="5.6" y1="3.3" x2="5.6" y2="5.7"/><line x1="9.4" y1="3.3" x2="9.4" y2="5.7"/><line x1="14.6" y1="3.3" x2="14.6" y2="5.7"/><line x1="18.4" y1="3.3" x2="18.4" y2="5.7"/></svg>';
  }
  if(/seitheb|lateral\s*raise|frontheb|front\s*raise/.test(n)){
    return s+'<line x1="4" y1="21" x2="20" y2="21" stroke-opacity=".35"/><circle cx="12" cy="5.5" r="1.7" fill="currentColor" stroke="none"/><path d="M12 8.2V14.8L10 20.5M12 14.8L14 20.5M5 10.5H19"/><line x1="4.2" y1="8.8" x2="4.2" y2="12.2"/><line x1="19.8" y1="8.8" x2="19.8" y2="12.2"/></svg>';
  }
  if(/kreuzheb|deadlift|rdl|rumän/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="16.5" cy="8.2" r="1.7" fill="currentColor" stroke="none"/><path d="M14.5 9.8L8.8 12.2L9.8 20.5M14 10.2L15.6 17.2"/><line x1="13" y1="18.2" x2="18.2" y2="18.2"/><line x1="13" y1="16.6" x2="13" y2="19.8"/><line x1="18.2" y1="16.6" x2="18.2" y2="19.8"/></svg>';
  }
  if(/bankdrück|bench\s*press|chest\s*press/.test(n)){
    return s+'<path d="M3 16.5H19M5.5 16.5V20.5M16.5 16.5V20.5"/><circle cx="6.2" cy="13.5" r="1.6" fill="currentColor" stroke="none"/><path d="M8.5 14.2H16.5L18.5 16.5M12.5 14.2V7.8"/><line x1="10" y1="7.5" x2="15" y2="7.5"/><line x1="10" y1="6" x2="10" y2="9"/><line x1="15" y1="6" x2="15" y2="9"/></svg>';
  }

  // 5. Legs & Jumps (spezifische zuerst!)
  if(/single[\s-]*leg\s*glute\s*bridge/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="4.8" cy="17.8" r="1.5" fill="currentColor" stroke="none"/><path d="M6.8 18.8L12.8 13.4L16.5 14.2L18 20M12.8 13.4L19.8 7.6"/></svg>';
  }
  if(/glute\s*bridge/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="4.8" cy="17.8" r="1.5" fill="currentColor" stroke="none"/><path d="M6.8 18.8L13 13.4L17 13.8L18.8 20M12.2 14L12.2 19.6" stroke-width="2"/></svg>';
  }
  if(/calf\s*raise|wadenheb/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="10.2" cy="4.8" r="1.7" fill="currentColor" stroke="none"/><path d="M10.2 7.4V14.2L9.2 18.8L11.8 20.6M10.2 14.2L11.4 18.8M7.5 10.6L10.2 8.8L12.8 10.6"/><path d="M18.2 18.6V11.2M16.2 13.2L18.2 11.2L20.2 13.2" stroke-width="1.7"/></svg>';
  }
  if(/wall\s*sit|wandsitz/.test(n)){
    return s+'<line x1="6" y1="3" x2="6" y2="21" stroke-opacity=".42"/><line x1="2.5" y1="21" x2="21.5" y2="21" stroke-opacity=".35"/><circle cx="8.8" cy="5.4" r="1.7" fill="currentColor" stroke="none"/><path d="M8.5 8.2V14.5H15V20.5M8.5 10.2L13.5 10.8"/></svg>';
  }
  if(/pistol/.test(n)){
    return s+'<line x1="2.5" y1="21" x2="21.5" y2="21" stroke-opacity=".35"/><circle cx="10.2" cy="5.4" r="1.7" fill="currentColor" stroke="none"/><path d="M9.8 8.2L7.8 14L11.2 16.8L9.8 20.5M7.8 14H19.5M9.8 9.6L16.5 10.6"/></svg>';
  }
  if(/bulgarian|split\s*squat/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><path d="M3 15.8H7.2V21"/><circle cx="12.5" cy="5.2" r="1.7" fill="currentColor" stroke="none"/><path d="M12.2 8L11.5 13.8H17.2V20.5M11.5 13.8L7.2 15.6M12.2 9.8L15.2 11.4"/></svg>';
  }
  if(/box\s*jump|kastensprung|plyo\s*box/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><path d="M14 21V13.5H20.5V21"/><circle cx="9.5" cy="5" r="1.7" fill="currentColor" stroke="none"/><path d="M9 7.6L7.2 12.2L11.5 10.6L10.5 14.5M7.2 12.2L5 16.2M9 8.6L13 6.8"/></svg>';
  }
  if(/jump\s*squat|sprung.*kniebeug/.test(n)){
    return s+'<line x1="3" y1="21.5" x2="21" y2="21.5" stroke-opacity=".35"/><circle cx="12" cy="4.6" r="1.7" fill="currentColor" stroke="none"/><path d="M7.5 5.4L12 8.2L16.5 5.4M12 7.5V12.8L8.6 15.8L10.4 18.2M12 12.8L15.4 15.8L13.6 18.2"/></svg>';
  }
  if(/sumo\s*squat/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="12" cy="5.5" r="1.7" fill="currentColor" stroke="none"/><path d="M12 8.2V13.6M12 13.6L6.8 15.6L5.4 20.4M12 13.6L17.2 15.6L18.6 20.4M9.2 10.2L12 11.4L14.8 10.2"/></svg>';
  }
  if(/squat|kniebeuge/.test(n)){
    return s+'<line x1="3" y1="21" x2="21" y2="21" stroke-opacity=".35"/><circle cx="13.5" cy="5.5" r="1.8" fill="currentColor" stroke="none"/><path d="M12.5 8.5L8.5 14L14.5 14.5L13 20H15.5M12.5 9L18.5 9.5"/></svg>';
  }
  if(/reverse\s*lunge/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="13" cy="5" r="1.7" fill="currentColor" stroke="none"/><path d="M13 7.8V13.5H17.5V20M13 13.5L8.8 18.2L5.5 20M13 9.5L10 11.2"/><path d="M7.5 10.2H3.5M5.3 8.4L3.5 10.2L5.3 12" stroke-width="1.6"/></svg>';
  }
  if(/ausfall|lunge/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="11.5" cy="5" r="1.8" fill="currentColor" stroke="none"/><path d="M11.5 7.8V13.5H17V20M11.5 13.5L7.5 18.5L4.5 20M11.5 9.5L14.5 11.5"/></svg>';
  }

  // 6. Core, Bodenlagen & Rückentraining
  if(/reverse\s*snow\s*angel/.test(n)){
    return s+'<circle cx="12" cy="5.2" r="1.6" fill="currentColor" stroke="none"/><path d="M12 7.8V15.5L9.8 20.8M12 15.5L14.2 20.8"/><path d="M10.2 9.2C6 7.5 4.2 12 6.8 15.5M13.8 9.2C18 7.5 19.8 12 17.2 15.5" stroke-dasharray="2.4 2" stroke-opacity=".75"/></svg>';
  }
  if(/prone\s*ytw|y-?t-?w/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="12" cy="7.2" r="1.5" fill="currentColor" stroke="none"/><path d="M12 9.8V16.8L10 20M12 16.8L14 20M12 10.4L6.2 4.8M12 10.4L17.8 4.8M5 10.4H8.6M15.4 10.4H19"/></svg>';
  }
  if(/back\s*extension/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="19" cy="11.2" r="1.6" fill="currentColor" stroke="none"/><path d="M3.2 18.8H11.2Q15.2 18.4 17.2 13.2M16.8 13.8L19.4 15.2"/></svg>';
  }
  if(/prone\s*swimmer/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="17.8" cy="14" r="1.5" fill="currentColor" stroke="none"/><path d="M3.2 18.2L9.5 17.6L16.2 15.6M14.8 15.8L19.8 9.6M10.8 17L6.5 12.2" stroke-width="1.9"/><path d="M7.5 10.2Q12 6.8 17 8.4" stroke-dasharray="2 2" stroke-opacity=".65" stroke-width="1.4"/></svg>';
  }
  if(/reverse\s*plank/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="5.2" cy="10.4" r="1.6" fill="currentColor" stroke="none"/><path d="M6.8 12.2L20.4 19.2M8.2 13L7 19.6"/></svg>';
  }
  if(/superman/.test(n)){
    return s+'<line x1="2" y1="19.5" x2="22" y2="19.5" stroke-opacity=".35"/><circle cx="18.2" cy="11.6" r="1.6" fill="currentColor" stroke="none"/><path d="M3.2 12.2L8.4 16.8Q12.2 18.2 16 13.4L21.2 10.6"/></svg>';
  }
  if(/bird\s*dog/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="15.8" cy="10.5" r="1.5" fill="currentColor" stroke="none"/><path d="M9.5 13.2H15.2M9.5 13.2L9.8 19.8M15.2 13.2L15.4 19.8M15.2 12.6L21.4 10.8M9.5 13.2L2.8 11.4"/></svg>';
  }
  if(/flutter\s*kick/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="4.8" cy="16.4" r="1.5" fill="currentColor" stroke="none"/><path d="M6.8 18.4H12.4L20.4 13.2M12.4 18.4L20.4 17.6"/><path d="M18.6 11.2V14.8" stroke-width="1.4" stroke-dasharray="1.5 1.5"/></svg>';
  }
  if(/leg\s*raise/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="5.2" cy="16.8" r="1.5" fill="currentColor" stroke="none"/><path d="M7.2 18.6H14L19.2 8.2"/></svg>';
  }
  if(/hollow/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="6.2" cy="12.2" r="1.6" fill="currentColor" stroke="none"/><path d="M3 10.6L6.8 14.4Q10.5 18.6 14 18.2L21 14"/></svg>';
  }
  if(/dead\s*bug/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="5.2" cy="16.5" r="1.6" fill="currentColor" stroke="none"/><path d="M7.2 18.2H14.5L14.5 12.6H18.5M14.5 18.2L20.5 17M9.2 18.2V10.5"/></svg>';
  }
  if(/side\s*plank|seitstütz/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="17.8" cy="9.2" r="1.6" fill="currentColor" stroke="none"/><path d="M3.5 19.4L15.4 11.2M15.4 11.2L15 19.4H18.2M15.4 11.2V5.6"/></svg>';
  }
  if(/l-sit/.test(n)){
    return s+'<line x1="2.5" y1="20" x2="21.5" y2="20" stroke-opacity=".35"/><circle cx="10.2" cy="6.2" r="1.7" fill="currentColor" stroke="none"/><path d="M10.2 8.8V15.4H19.5M8.8 12.6L8.2 19.6M11.6 12.6L12.2 19.6"/></svg>';
  }
  if(/plank|unterarmstütz/.test(n)){
    return s+'<line x1="2" y1="19.5" x2="22" y2="19.5" stroke-opacity=".35"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M3.6 18.8L16.2 13.8M16.2 13.8V18.8H19.6"/></svg>';
  }
  if(/mountain\s*climb/.test(n)){
    return s+'<line x1="2" y1="20" x2="22" y2="20" stroke-opacity=".35"/><circle cx="18.5" cy="9.5" r="1.7" fill="currentColor" stroke="none"/><path d="M16.5 11.8V19.2M16.5 11.8L10.5 14.5L4 19.2M10.5 14.5L14 15.5L12.5 19.2"/></svg>';
  }
  if(/russian\s*twist/.test(n)){
    return s+'<line x1="2.5" y1="20" x2="21.5" y2="20" stroke-opacity=".35"/><circle cx="7" cy="8.8" r="1.7" fill="currentColor" stroke="none"/><path d="M7.6 11.4L10.8 18.4L15.4 13.6L18.6 16.8M7.8 12.8L13.5 11.8"/></svg>';
  }
  if(/bicycle\s*crunch/.test(n)){
    return s+'<line x1="2" y1="20.5" x2="22" y2="20.5" stroke-opacity=".35"/><circle cx="6.2" cy="13.2" r="1.5" fill="currentColor" stroke="none"/><path d="M7.6 15.4L12.6 18.6L15.8 13.2L19.8 11.8M12.6 18.6L19.8 17.8M7.8 14.8L12.4 12.8L15.2 13.4"/></svg>';
  }
  if(/sit-?up|crunch|bauch/.test(n)){
    return s+'<line x1="2.5" y1="19.5" x2="21.5" y2="19.5" stroke-opacity=".35"/><circle cx="6.2" cy="10" r="1.8" fill="currentColor" stroke="none"/><path d="M7.2 12.8Q8.8 18 11.5 18.5L16.5 12.5L19.5 18.5"/><path d="M7.5 12.1L14.5 10.6M8.2 14.9L14.8 13.4"/></svg>';
  }

  // 7. Cardio & Conditioning (inkl. Shadow Boxing, Jump Rope & Double-Unders!)
  if(/double[\s-]*under/.test(n)){
    return s+'<ellipse cx="12" cy="11.2" rx="8.8" ry="8.4" stroke-opacity=".48" stroke-dasharray="2.8 2"/><ellipse cx="12" cy="11.2" rx="7.2" ry="6.8" stroke-opacity=".82"/><circle cx="12" cy="6.2" r="1.6" fill="currentColor" stroke="none"/><path d="M12 8.6V14.2L10.4 17.2M12 14.2L13.6 17.2M7.5 11.2L12 10L16.5 11.2"/></svg>';
  }
  if(/jump\s*rope|seilspring/.test(n)){
    return s+'<ellipse cx="12" cy="11.6" rx="8.2" ry="8.2" stroke-opacity=".68"/><circle cx="12" cy="6.4" r="1.6" fill="currentColor" stroke="none"/><path d="M12 8.8V14.6L10.5 18.4M12 14.6L13.5 18.4M7.2 11.4L12 10.2L16.8 11.4"/></svg>';
  }
  if(/shadow\s*box|boxing|boxen/.test(n)){
    return s+'<circle cx="9.6" cy="5.6" r="1.8" fill="currentColor" stroke="none"/><path d="M9.6 8.2L9.2 14.4L6.2 20.6M9.2 14.4L13.2 20.6M9.4 10.2L12.6 11.2L11.2 8.4M9.4 10.2H17.6"/><circle cx="19" cy="10.2" r="1.9" fill="currentColor" stroke="none"/><path d="M16.2 6.8H19.4M15.4 13.6H18.4" stroke-opacity=".48" stroke-width="1.4"/></svg>';
  }
  if(/skater\s*jump/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="14.2" cy="5.2" r="1.7" fill="currentColor" stroke="none"/><path d="M13.5 7.8L10.6 12.6L14.2 16L13.4 20.4M10.6 12.6L5.8 15.8M12 9.4L17.8 8.2M12 9.4L7.2 8.6"/><path d="M3.2 10.2H6.4M4.8 8.6L3.2 10.2L4.8 11.8" stroke-opacity=".55" stroke-width="1.5"/></svg>';
  }
  if(/fast\s*feet/.test(n)){
    return s+'<circle cx="12" cy="5" r="1.7" fill="currentColor" stroke="none"/><path d="M12 7.6L11.6 13L8.2 16.4L9.2 19.6M11.6 13L15.6 15.8L14.6 19.6M7.6 10.2L12 8.8L16.4 10.2"/><path d="M5.2 20.5H8.2M15.8 20.5H18.8M6.6 18.4L5.2 20.5M17.4 18.4L18.8 20.5" stroke-opacity=".62" stroke-width="1.5"/></svg>';
  }
  if(/butt\s*kick/.test(n)){
    return s+'<circle cx="13" cy="5" r="1.7" fill="currentColor" stroke="none"/><path d="M12.4 7.6L11.6 13.4L12.6 20.6M11.6 13.4L7.2 16.2L9.2 11.2M8.4 10.2L12.2 9L16.2 10.8"/><path d="M6.4 13.6L5.2 11.4" stroke-opacity=".55" stroke-width="1.5"/></svg>';
  }
  if(/seal\s*jack/.test(n)){
    return s+'<circle cx="12" cy="5" r="1.7" fill="currentColor" stroke="none"/><path d="M12 7.6V14.4L7.6 20.6M12 14.4L16.4 20.6M4.2 10.8H19.8"/><path d="M4.2 8.4L2.6 10.8L4.2 13.2M19.8 8.4L21.4 10.8L19.8 13.2" stroke-opacity=".55" stroke-width="1.5"/></svg>';
  }
  if(/burpee/.test(n)){
    return s+'<line x1="2" y1="21" x2="22" y2="21" stroke-opacity=".35"/><circle cx="13.5" cy="10.2" r="1.6" fill="currentColor" stroke="none"/><path d="M4 20.2L11.5 13L13 20.2M11.5 13L14 14.5"/><path d="M19 15V6.2M16.8 8.5L19 6.2L21.2 8.5"/></svg>';
  }
  if(/high\s*knee|kniehebe(lauf)?|running|sprint/.test(n)){
    return s+'<circle cx="12.5" cy="5" r="1.8" fill="currentColor" stroke="none"/><path d="M12 7.8L11 13.5L16 12.5L15.5 17M11 13.5L8 20M8 10.5L12 9L16 10"/></svg>';
  }
  if(/jumping\s*jack|hampelmann/.test(n)){
    return s+'<circle cx="12" cy="5" r="1.8" fill="currentColor" stroke="none"/><path d="M6.5 5.5L12 9.5L17.5 5.5M12 7.8V14.5M12 14.5L7.5 20.5M12 14.5L16.5 20.5"/></svg>';
  }

  // 8. Kettlebell & Hantel-Fallbacks
  if(/kettlebell|swing|snatch|turkish/.test(n)){
    return s+'<line x1="2.5" y1="20.5" x2="21.5" y2="20.5" stroke-opacity=".35"/><circle cx="13" cy="5.5" r="1.7" fill="currentColor" stroke="none"/><path d="M11.5 8.2L7 13.5L9.5 16.8L8.5 20M11.5 8.5L16.5 10.8"/><path d="M16.5 10.8a1.6 1.6 0 0 1 3.2 0"/><circle cx="18.1" cy="13.5" r="2.3"/></svg>';
  }
  if(/kurzhantel|dumbbell|hantel/.test(n)){
    return s+'<path d="M6.5 12H17.5M4.5 9V15M6.5 7.5V16.5M17.5 7.5V16.5M19.5 9V15"/></svg>';
  }
  return s+'<circle cx="12" cy="5" r="1.8" fill="currentColor" stroke="none"/><path d="M7 10.5L12 8.5L17 10.5M12 8.5V14.5L9 20.5M12 14.5L15 20.5"/></svg>';
}


export const SYMBOL_KEY_WHITELIST=Object.freeze(['flame','bolt']);
export const APP_SYMBOL_SVGS=Object.freeze({
  flame:'<svg class="emom-ico emom-ico-flame" data-icon="flame" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8c.4 3-1.1 4.9-2.8 6.7C7.6 11.2 6.5 12.9 6.5 15.1a5.5 5.5 0 0 0 11 0c0-3-1.9-5.5-3.9-7.6-.6-.7-1.2-2-1.6-4.7z" fill="currentColor" fill-opacity=".2"/><path d="M12 18.8a2.4 2.4 0 0 1-2.4-2.4c0-1.2.8-2.1 1.7-3 .4-.4.8-.9 1.1-1.5.7 1 1.9 2.4 1.9 4.4a2.4 2.4 0 0 1-2.3 2.5z" fill="currentColor" fill-opacity=".82" stroke="none"/></svg>',
  bolt:'<svg class="emom-ico emom-ico-bolt" data-icon="bolt" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.2 2L4.5 13.5H11L9.8 22L19.5 10.5H13L13.2 2Z"/></svg>'
});
export function normalizeSymbolKey(key,fallback='bolt'){
  const fb=SYMBOL_KEY_WHITELIST.includes(fallback)?fallback:'bolt';
  if(typeof key!=='string')return fb;
  const raw=key.trim().toLowerCase();
  const norm=raw==='blitz'?'bolt':raw;
  return SYMBOL_KEY_WHITELIST.includes(norm)?norm:fb;
}
export function getSymbolSvg(key,fallback='bolt'){
  return APP_SYMBOL_SVGS[normalizeSymbolKey(key,fallback)];
}
export const CHECK_MARK_SVG='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.6 8.3l2.9 2.9 5.9-6.2"/></svg>';
export function getCheckBadgeHtml(variant='is-accent'){
  return `<span class="emom-chk-badge ${variant}" aria-hidden="true">${CHECK_MARK_SVG}</span>`;
}

export const ICONS=Object.freeze({
  loop:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M10 2h4"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
  grip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="7" x2="19" y2="7"/><line x1="5" y1="12" x2="19" y2="12"/><line x1="5" y1="17" x2="19" y2="17"/></svg>',
  flame:APP_SYMBOL_SVGS.flame,
  bolt:APP_SYMBOL_SVGS.bolt
});


export function getExIconAuditList(){
  const extra=[
    {id:'unterarmstuetz',name:'Unterarmstütz',pattern:'core',eq:'none',equip:['bodyweight'],lvl:1},
    {id:'situps',name:'Situps',pattern:'core',eq:'none',equip:['bodyweight'],lvl:1},
    {id:'russian_twists',name:'Russian Twists',pattern:'core',eq:'none',equip:['bodyweight'],lvl:2},
    {id:'kurzhantel_curls',name:'Kurzhantel Curls',pattern:'pull',eq:'dumbbell',equip:['dumbbell'],lvl:1}
  ];
  const knownIds=new Set(EX_DB.map(x=>x.id.toLowerCase()));
  const knownNames=new Set(EX_DB.map(x=>x.name.toLowerCase()));
  const uniqExtra=extra.filter(x=>!knownIds.has(x.id.toLowerCase())&&!knownNames.has(x.name.toLowerCase()));
  return [...EX_DB,...uniqExtra].map(x=>({
    id:x.id,
    name:x.name,
    pattern:x.pattern,
    eq:x.eq,
    equip:getExEquip(x),
    lvl:x.lvl,
    svg:exIcon(x.name)
  }));
}

export function cloneHeroLogoHtml(prefix='info'){
  const src=document.querySelector('.hero-art');
  if(!src)return '';
  return src.innerHTML
    .replace(/\bid="emom-/g,`id="${prefix}-`)
    .replace(/url\(#emom-/g,`url(#${prefix}-`)
    .replace(/href="#emom-/g,`href="#${prefix}-`);
}


export const TABI={
  design:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  ton:'<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  train:'<circle cx="12" cy="13" r="8"/><path d="M12 13V9M10 2h4"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'
};
export const NOTE='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="8" cy="18" r="3.5"/><path d="M11.5 18V4l6 2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
export const SPK1='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/></svg>';
export const SPK2='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a9 9 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const vlabel=o=>o.base+(o.q===2?' (Premium)':o.q===1?' (Erweitert)':o.dup?' (Standard)':'')+(o.q?' ★':'');
const tog=(k,on,label,sub,disabled,badge)=>`<div class="srow ${disabled?'is-disabled':''}"${disabled?' aria-disabled="true"':''}><span>${label}${badge?`<span class="sbadge">${badge}</span>`:''}${sub?`<small>${sub}</small>`:''}</span><button class="tg ${!disabled&&on?'on':''}" data-tg="${k}" role="switch" aria-checked="${!disabled&&!!on}" ${disabled?'disabled aria-disabled="true" tabindex="-1"':''} aria-label="${label}"></button></div>`;
const goRow=(page,label,val,disabled,sub,rawVal)=>`<button class="srow ${disabled?'is-disabled':''}" data-go="${page}" ${disabled?'disabled aria-disabled="true" tabindex="-1"':''}><span>${label}${sub?`<small>${sub}</small>`:''}</span><span class="sv${rawVal?' has-dot':''}">${rawVal||val}</span><i class="chev"></i></button>`;
const li=(attr,text,on,icon)=>`<button class="li ${on?'on':''}" ${attr}>${icon||''}<span>${text}</span></button>`;

export function iconMatrixHtml(){
  const items=getExIconAuditList();
  const patLbl={push:'Push',pull:'Pull',legs:'Legs',core:'Core',cardio:'Cardio'};
  return `<div class="icon-audit-intro">${esc(t('settings.iconMatrixIntro',{n:items.length}))}</div>`
    +`<div class="icon-audit-grid">${items.map(it=>`<div class="icon-audit-card" data-icon-id="${esc(it.id)}"><span class="icon-audit-svg" aria-hidden="true">${it.svg}</span><span class="icon-audit-meta"><b>${esc(exNameLabel(it.name))}</b><small>${esc(patLbl[it.pattern]||it.pattern)} · ${esc(it.id)}</small></span></div>`).join('')}</div>`;
}

export const VOICE_ICON=off=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 8.5h8M8 11.5h5"/>${off?'<path d="M3 21 21 3" stroke-width="2.8"/>':''}</svg>`;
