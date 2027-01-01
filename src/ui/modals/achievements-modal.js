/**
 * Achievement detail modal, achievements overview card, and canvas share-card generator (EmomShare).
 */
import { state } from "../../core/state.js";
import { $, esc, fmtRunTot } from "../../core/utils.js";
import {
  t, tp, achTierLabel, achTitleLabel, achDescLabel, achDescDoneLabel,
  achBannerLabel, rankNameLabel, rankMottoLabel, heroLabel, fmtLocaleNumStr
} from "../../data/defaults.js";
import {
  ACH_DEFS, ACH_METAL_TIERS, ACH_CREST_IMAGES, resolveAchievementTierInfo,
  loadAchievementsState, saveAchievementsState, computeAchievementsMetrics,
  getAchievementCategoryLabel, getAchievementCrestHtml, getAchievementCrestSvg,
  fmtAchUnlockDate, markAchievementSeen
} from "../../gamification/achievements.js";
import { GamificationEngine } from "../../gamification/challenges.js";
import { syncModalScrollLock } from "../../app/navigation.js";
import { getEffectiveAccentHex } from "../theme.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { toast } from "../components/toast.js";
import { evaluateAchievementsAndChallenges } from "../../gamification/achievements.js";
import { buildCrestBannerOverlaySvg } from "../../gamification/achievements.js";
import { getCheckBadgeHtml } from "../components/icons.js";

export function openAchievementModal(achId){
  const def=ACH_DEFS.find(d=>d.id===achId);
  const modal=$('#ach-modal'),sheet=$('#ach-msheet');
  if(!def||!modal||!sheet)return;
  if(markAchievementSeen(achId))renderAchievementsCard();

  const {metrics:m,state:st}=evaluateAchievementsAndChallenges({awardBonus:false,reconcile:false});
  const unlocked=Boolean(st.unlocked[def.id]);
  const unlockIso=st.unlocked[def.id]||'';
  const cur=unlocked?def.target:Math.min(def.target,Math.max(0,Number(m[def.metric])||0));
  const pct=Math.min(100,Math.round((cur/def.target)*100));

  const title=(def.secret&&!unlocked)?t('ach.secretTitle'):achTitleLabel(def);
  const desc=(def.secret&&!unlocked)
    ?t('ach.secretLongDesc')
    :(unlocked?achDescDoneLabel(def):achDescLabel(def));
  const tierInfo=resolveAchievementTierInfo(def,unlocked);
  const tierAttr=unlocked?` data-tier="${tierInfo.key}"`:'';
  const barTierAttr=(unlocked||!def.secret)?` data-tier="${tierInfo.key}"`:'';
  if(unlocked)sheet.setAttribute('data-tier',tierInfo.key);
  else sheet.removeAttribute('data-tier');
  const crestHtml=getAchievementCrestHtml(def,unlocked,232,'mod');
  const crestImgSrc=ACH_CREST_IMAGES[def.id]||'';
  const crestBannerSvg=crestImgSrc?buildCrestBannerOverlaySvg(def,unlocked,'share'):'';
  const unlockDate=unlocked?fmtAchUnlockDate(unlockIso):'';

  const statusBoxHtml=unlocked
    ?`<div class="ach-modal-box unlocked"${tierAttr}>
        <div class="ach-modal-stat">
          <span>${esc(t('ach.status'))}</span>
          <b>${getCheckBadgeHtml('is-tier')}<span>${esc(unlockDate?t('ach.unlockedAt',{date:unlockDate}):t('ach.unlocked'))}</span></b>
        </div>
        <div class="ach-pbar"${barTierAttr} aria-hidden="true"><div class="ach-pfill" style="width:100%"></div></div>
      </div>`
    :`<div class="ach-modal-box">
        <div class="ach-modal-stat">
          <span>${esc(t('ach.progress'))}</span>
          <b>${esc(def.secret?t('ach.hidden'):`${cur} / ${def.target}`)}</b>
        </div>
        <div class="ach-pbar"${barTierAttr} aria-hidden="true"><div class="ach-pfill" style="width:${pct}%"></div></div>
      </div>`;

  const shareIco='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';
  state.activeAchShareData={
    kind:'badge',
    badgeId:def.id,
    crestImgSrc,
    crestBannerSvg,
    crestSvg:getAchievementCrestSvg(def,unlocked,320,'share'),
    tierLabel:tierInfo.label,
    tierKey:tierInfo.key,
    accent:unlocked?(tierInfo.pal&&tierInfo.pal.stroke?tierInfo.pal.stroke:'#94a3b8'):'#64748b',
    title,
    desc,
    unlocked,
    statusLabel:unlocked?(unlockDate?t('ach.unlockedAt',{date:unlockDate}):t('ach.unlocked')):(def.secret?t('ach.hidden'):`${cur} / ${def.target}`),
    pct:unlocked?100:pct,
    fileName:`emom-pro-badge-${def.id}.png`,
    shareText:t('share.shareBadgeText',{title,tier:tierInfo.label,desc},`${title} (${tierInfo.label}) – ${desc} · EMOM Pro`)
  };

  sheet.innerHTML=`
    <div class="rank-gal-head">
      <div aria-hidden="true"></div>
      <div class="rank-gal-actions">
        <button type="button" class="head-icon-btn" id="ach-share" aria-label="${esc(t('share.action',undefined,'Teilen'))}" title="${esc(t('share.action',undefined,'Teilen'))}">${shareIco}</button>
        <button type="button" class="rank-gal-x" id="ach-close" aria-label="${esc(t('common.close'))}">✕</button>
      </div>
    </div>
    <div class="ach-modal-hero">
      <div class="ach-modal-stage ${unlocked?'unlocked':'locked'}"${tierAttr}>
        <div class="ach-modal-crest">${crestHtml}</div>
      </div>
      <span class="ach-modal-tier ${unlocked?'unlocked':'locked'}"${tierAttr}>${esc(tierInfo.label)}</span>
      <h2 id="ach-mtitle" class="ach-modal-title">${esc(title)}</h2>
      <p class="ach-modal-desc">${esc(desc)}</p>
    </div>
    ${statusBoxHtml}
    <div class="emom-logo-lockup" aria-label="EMOM Pro"><span class="emom-logo-main">EMOM</span><span class="pro-badge">PRO</span></div>`;
  modal.hidden=false;
  syncModalScrollLock();
  triggerHaptic('tick');
}
export function closeAchievementModal(){
  const modal=$('#ach-modal');
  if(modal&&!modal.hidden){modal.hidden=true;syncModalScrollLock();triggerHaptic('medium');}
}

/* Wiederverwendbarer Canvas/PNG Share-Card-Renderer & Bottom-Sheet (Zusammenfassung, Abzeichen, Rang-Wappen) */

export const EmomShare=(()=>{
  let currentPayload=null;
  let currentAsset=null;
  let renderSeq=0;

  const ICONS={
    save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    more:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
  };

  async function ensureShareFontsReady(){
    try{
      if(typeof document==='undefined'||!document.fonts)return;
      const loaders=[
        document.fonts.load("italic 900 42px 'Space Grotesk'").catch(()=>null),
        document.fonts.load("800 10px 'Space Grotesk'").catch(()=>null),
        document.fonts.load("800 78px 'Space Grotesk'").catch(()=>null),
        document.fonts.ready.catch(()=>null)
      ];
      await Promise.race([
        Promise.all(loaders),
        new Promise(res=>setTimeout(res,900))
      ]);
    }catch(_){}
  }

  function loadImageSingle(src){
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.decoding='sync';
      img.loading='eager';
      img.onload=async()=>{
        try{if(typeof img.decode==='function')await img.decode();}catch(_){}
        resolve(img);
      };
      img.onerror=()=>reject(new Error('Image load failed'));
      img.src=src;
    });
  }

  async function loadImage(src){
    const cache=typeof window!=='undefined'?window.__emomAssetCache:null;
    const isBlob=typeof src==='string'&&src.startsWith('blob:');
    if(!isBlob&&cache){
      const hit=cache.get(src);
      if(hit&&hit.complete&&hit.naturalWidth>0)return hit;
    }
    try{
      const img=await loadImageSingle(src);
      if(!isBlob&&cache)cache.set(src,img);
      return img;
    }catch(err){
      if(typeof src==='string'&&src.startsWith('/')){
        const img=await loadImageSingle(src.slice(1));
        if(!isBlob&&cache)cache.set(src,img);
        return img;
      }
      throw err;
    }
  }

  function loadSvgAsImage(svgMarkup){
    const safe=String(svgMarkup||'').includes('xmlns=')
      ?String(svgMarkup)
      :String(svgMarkup).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');
    const blob=new Blob([safe],{type:'image/svg+xml;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    return loadImage(url).finally(()=>{try{URL.revokeObjectURL(url);}catch(_){}});
  }

  function roundRectPath(ctx,x,y,w,h,r){
    const rr=Math.min(r,w/2,h/2);
    ctx.beginPath();
    ctx.moveTo(x+rr,y);
    ctx.arcTo(x+w,y,x+w,y+h,rr);
    ctx.arcTo(x+w,y+h,x,y+h,rr);
    ctx.arcTo(x,y+h,x,y,rr);
    ctx.arcTo(x,y,x+w,y,rr);
    ctx.closePath();
  }

  function wrapLines(ctx,text,maxWidth,maxLines=3){
    const words=String(text||'').trim().split(/\s+/).filter(Boolean);
    if(!words.length)return [];
    const lines=[];
    let cur=words[0];
    for(let i=1;i<words.length;i++){
      const next=cur+' '+words[i];
      if(ctx.measureText(next).width<=maxWidth)cur=next;
      else{
        lines.push(cur);
        cur=words[i];
        if(lines.length===maxLines-1){
          while(i+1<words.length){
            i++;
            const tail=cur+' '+words[i];
            if(ctx.measureText(tail).width<=maxWidth)cur=tail;
            else{cur=cur.slice(0,Math.max(1,cur.length-1))+'…';break;}
          }
          break;
        }
      }
    }
    lines.push(cur);
    return lines.slice(0,maxLines);
  }

  function drawCarbonBackdrop(ctx,W,H,accent){
    const bg=ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,'#11141a');
    bg.addColorStop(0.5,'#0b0d12');
    bg.addColorStop(1,'#08090d');
    ctx.fillStyle=bg;
    ctx.fillRect(0,0,W,H);

    // Subtle carbon diagonal weave (no glow spam)
    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,0.020)';
    ctx.lineWidth=1;
    const step=18;
    for(let x=-H;x<W+H;x+=step){
      ctx.beginPath();
      ctx.moveTo(x,0);
      ctx.lineTo(x+H,H);
      ctx.stroke();
    }
    ctx.restore();

    // Gentle seamless radial tint
    const tint=ctx.createRadialGradient(W/2,H*0.2,40,W/2,H*0.2,W*0.85);
    tint.addColorStop(0,hexAlpha(accent,0.14));
    tint.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=tint;
    ctx.fillRect(0,0,W,H);

    // Hairline instrument frame (unified neutral 4:5 share cards)
    const pad=42;
    roundRectPath(ctx,pad,pad,W-pad*2,H-pad*2,28);
    ctx.strokeStyle='rgba(255,255,255,0.10)';
    ctx.lineWidth=2;
    ctx.stroke();

    // Precision top signal bar
    ctx.fillStyle=hexAlpha(accent,0.88);
    roundRectPath(ctx,W/2-96,pad-1,192,4,2);
    ctx.fill();
  }

  function drawCrestSeamless(ctx,img,cx,cy,maxW,maxH,unlocked){
    const scale=Math.min(maxW/img.width,maxH/img.height);
    const dw=Math.max(1,Math.round(img.width*scale));
    const dh=Math.max(1,Math.round(img.height*scale));
    const off=document.createElement('canvas');
    off.width=dw;
    off.height=dh;
    const octx=off.getContext('2d');
    if(!unlocked)octx.filter='grayscale(85%) brightness(0.76)';
    octx.drawImage(img,0,0,dw,dh);
    octx.filter='none';

    // Seamless outer edge feather (preserves outermost wingtips of 512x512 alpha WebPs)
    octx.globalCompositeOperation='destination-in';
    const r=Math.max(dw,dh)*0.5;
    const mask=octx.createRadialGradient(dw/2,dh/2,r*0.92,dw/2,dh/2,r*1.06);
    mask.addColorStop(0,'rgba(0,0,0,1)');
    mask.addColorStop(1,'rgba(0,0,0,0)');
    octx.fillStyle=mask;
    octx.fillRect(0,0,dw,dh);
    octx.globalCompositeOperation='source-over';

    ctx.drawImage(off,cx-dw/2,cy-dh/2,dw,dh);
  }

  function hexAlpha(hex,alpha){
    const clean=String(hex||'#94a3b8').replace('#','').trim();
    if(/^[0-9a-f]{6}$/i.test(clean)){
      const r=parseInt(clean.slice(0,2),16);
      const g=parseInt(clean.slice(2,4),16);
      const b=parseInt(clean.slice(4,6),16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    return `rgba(148,163,184,${alpha})`;
  }

  function drawWordmark(ctx,W,H){
    const cy=H-88;
    const mainSize=42;
    // Exact Hero ratios (.hero-title = 40px, .pro-badge = 9.6px, gap = 8px, pad = 3px 7px, border = 1px, margin-top = 3px, tracking = 0.11em)
    const proSize=mainSize*0.24;
    const gap=mainSize*0.20;
    const padX=mainSize*0.175;
    const padY=mainSize*0.075;
    const borderW=mainSize*0.025;
    const pillH=proSize+padY*2+borderW*2;
    const fam="'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

    // Dedicated top-most logo layer (reset blend/alpha/shadow/filter to prevent clipping or dimming)
    ctx.save();
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    ctx.shadowColor='transparent';
    ctx.shadowBlur=0;
    ctx.shadowOffsetX=0;
    ctx.shadowOffsetY=0;
    if('filter' in ctx)ctx.filter='none';
    ctx.strokeStyle='rgba(255,255,255,0.08)';
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.moveTo(140,H-134);
    ctx.lineTo(W-140,H-134);
    ctx.stroke();

    ctx.font=`italic 900 ${mainSize}px ${fam}`;
    const mainW=ctx.measureText('EMOM').width;

    ctx.font=`800 ${proSize}px ${fam}`;
    const proLetters='PRO'.split('');
    const letterTrack=proSize*0.11;
    let proTextW=0;
    proLetters.forEach((ch,i)=>{proTextW+=ctx.measureText(ch).width+(i<proLetters.length-1?letterTrack:0);});
    const pillW=proTextW+padX*2;

    const totalW=mainW+gap+pillW;
    const startX=(W-totalW)/2;

    // Skewed italic bold white "EMOM" matching hero-title
    ctx.save();
    ctx.translate(startX,cy);
    ctx.transform(1,0,-0.14,1,0,0);
    ctx.font=`italic 900 ${mainSize}px ${fam}`;
    ctx.fillStyle='#ffffff';
    ctx.textAlign='left';
    ctx.textBaseline='middle';
    ctx.fillText('EMOM',0,0);
    ctx.restore();

    // Raised dark platinum/graphite "PRO" pill (exact Hero ratio, fully decoupled from accent color)
    const px=startX+mainW+gap;
    const py=cy-mainSize*0.5+mainSize*0.075;
    const pg=ctx.createLinearGradient(px,py,px+pillW,py+pillH);
    pg.addColorStop(0,'rgba(248,250,252,0.20)');
    pg.addColorStop(0.55,'rgba(148,163,184,0.14)');
    pg.addColorStop(1,'rgba(30,41,59,0.44)');
    roundRectPath(ctx,px,py,pillW,pillH,pillH/2);
    ctx.fillStyle=pg;
    ctx.fill();
    ctx.strokeStyle='rgba(148,163,184,0.42)';
    ctx.lineWidth=borderW;
    ctx.stroke();

    ctx.font=`800 ${proSize}px ${fam}`;
    ctx.fillStyle='#e2e8f0';
    ctx.textAlign='left';
    ctx.textBaseline='middle';
    let lx=px+padX;
    proLetters.forEach(ch=>{
      ctx.fillText(ch,lx,py+pillH/2+0.35);
      lx+=ctx.measureText(ch).width+letterTrack;
    });
    ctx.restore();
  }

  async function renderCard(payload){
    await ensureShareFontsReady();
    const W=1080;
    const H=1350;
    const canvas=document.createElement('canvas');
    canvas.width=W;
    canvas.height=H;
    const ctx=canvas.getContext('2d');
    const accent=payload.accent||payload.rankColor||'#94a3b8';

    drawCarbonBackdrop(ctx,W,H,accent);

    if(payload.kind==='summary'){
      // Kicker
      ctx.textAlign='center';
      ctx.fillStyle='rgba(203,213,225,0.72)';
      ctx.font='700 26px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.fillText(String(payload.kicker||'').toUpperCase(),W/2,138);

      // Crest plate (flat hardware recess, zero glow)
      roundRectPath(ctx,W/2-190,196,380,320,34);
      ctx.fillStyle='#141821';
      ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,0.12)';
      ctx.lineWidth=2;
      ctx.stroke();

      if(payload.badgeUri){
        try{
          const img=await loadImage(payload.badgeUri);
          const scale=Math.min(310/img.width,286/img.height);
          const dw=img.width*scale,dh=img.height*scale;
          ctx.drawImage(img,(W-dw)/2,196+(320-dh)/2,dw,dh);
        }catch(_){}
      }

      // Title & subtitle
      ctx.fillStyle='#f8fafc';
      ctx.font='800 66px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.fillText(payload.title||'',W/2,618,W-160);
      ctx.fillStyle='rgba(203,213,225,0.78)';
      ctx.font='600 32px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.fillText(payload.subtitle||'',W/2,684,W-160);

      // 3-column hardware readout strip
      const boxY=790,boxH=230,gap=24,margin=96;
      const cellW=(W-margin*2-gap*2)/3;
      const metrics=[
        {lbl:t('share.metricXp',undefined,'XP').toUpperCase(),val:`+${Number(payload.xpEarned)||0}`},
        {lbl:t('share.metricLevel',undefined,'Level').toUpperCase(),val:String(payload.level||1)},
        {lbl:t('share.metricStreak',undefined,'Streak').toUpperCase(),val:tp('unit.day',payload.streakDays||0)}
      ];
      metrics.forEach((m,i)=>{
        const x=margin+i*(cellW+gap);
        roundRectPath(ctx,x,boxY,cellW,boxH,24);
        ctx.fillStyle='rgba(255,255,255,0.035)';
        ctx.fill();
        ctx.strokeStyle='rgba(255,255,255,0.10)';
        ctx.lineWidth=1.5;
        ctx.stroke();
        ctx.fillStyle='rgba(148,163,184,0.88)';
        ctx.font='700 22px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
        ctx.fillText(m.lbl,x+cellW/2,boxY+78);
        ctx.fillStyle='#f8fafc';
        ctx.font='800 54px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
        ctx.fillText(m.val,x+cellW/2,boxY+152,cellW-24);
      });

      // Rank footer caption
      ctx.fillStyle=hexAlpha(accent,0.92);
      ctx.font='700 30px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.fillText(String(payload.rankName||''),W/2,1104);
    }else if(payload.kind==='badge'){
      ctx.textAlign='center';

      // Seamless enlarged sculpted 3D crest (prefers rendered WebP asset, falls back to SVG)
      let drewCrest=false;
      if(payload.crestImgSrc){
        try{
          const img=await loadImage(payload.crestImgSrc);
          const scale=Math.min(456/img.width,456/img.height);
          const dw=img.width*scale,dh=img.height*scale;
          ctx.save();
          if(!payload.unlocked)ctx.filter='grayscale(68%) brightness(0.76) contrast(1.04)';
          ctx.shadowColor='rgba(0,0,0,0.62)';
          ctx.shadowBlur=32;
          ctx.shadowOffsetY=16;
          const dx=(W-dw)/2,dy=132+(456-dh)/2;
          ctx.drawImage(img,dx,dy,dw,dh);
          ctx.restore();
          if(payload.crestBannerSvg){
            try{
              const ov=await loadSvgAsImage(payload.crestBannerSvg);
              ctx.save();
              if(!payload.unlocked)ctx.filter='grayscale(68%) brightness(0.76) contrast(1.04)';
              ctx.drawImage(ov,dx,dy,dw,dh);
              ctx.restore();
            }catch(_){}
          }
          drewCrest=true;
        }catch(_){}
      }
      if(!drewCrest&&payload.crestSvg){
        try{
          const img=await loadSvgAsImage(payload.crestSvg);
          const scale=Math.min(428/img.width,400/img.height);
          const dw=img.width*scale,dh=img.height*scale;
          ctx.save();
          ctx.shadowColor='rgba(0,0,0,0.58)';
          ctx.shadowBlur=28;
          ctx.shadowOffsetY=14;
          ctx.drawImage(img,(W-dw)/2,158+(400-dh)/2,dw,dh);
          ctx.restore();
        }catch(_){}
      }

      // Tier label (unboxed)
      ctx.fillStyle=hexAlpha(accent,0.95);
      ctx.font='700 26px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.fillText(String(payload.tierLabel||'').toUpperCase(),W/2,632);

      // Title
      ctx.fillStyle='#f8fafc';
      ctx.font='800 62px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      const titleLines=wrapLines(ctx,payload.title||'',W-180,2);
      titleLines.forEach((line,i)=>ctx.fillText(line,W/2,712+i*72));

      // Criterion / Spruch
      const descStartY=712+titleLines.length*72+28;
      ctx.fillStyle='rgba(203,213,225,0.80)';
      ctx.font='500 34px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      const descLines=wrapLines(ctx,payload.desc||'',W-220,3);
      descLines.forEach((line,i)=>ctx.fillText(line,W/2,descStartY+i*48));

      // Quiet status bar box
      const bx=140,by=982,bw=W-280,bh=124;
      roundRectPath(ctx,bx,by,bw,bh,22);
      ctx.fillStyle='rgba(255,255,255,0.035)';
      ctx.fill();
      ctx.strokeStyle=hexAlpha(accent,payload.unlocked?0.36:0.14);
      ctx.lineWidth=1.5;
      ctx.stroke();

      ctx.fillStyle=payload.unlocked?hexAlpha(accent,0.95):'#cbd5e1';
      ctx.font='700 28px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.fillText(String(payload.statusLabel||''),W/2,by+48);

      const barX=bx+56,barY=by+80,barW=bw-112,barH=12;
      roundRectPath(ctx,barX,barY,barW,barH,6);
      ctx.fillStyle='rgba(255,255,255,0.10)';
      ctx.fill();
      const fillW=Math.max(0,Math.min(100,Number(payload.pct)||0))/100*barW;
      if(fillW>0){
        roundRectPath(ctx,barX,barY,Math.max(12,fillW),barH,6);
        ctx.fillStyle=hexAlpha(accent,payload.unlocked?0.92:0.55);
        ctx.fill();
      }
    }else{
      // Neutral messenger-independent Rank Showcase card (1080×1350 / 4:5)
      const motto=String(payload.motto||rankMottoLabel(payload.rankIdx));
      ctx.save();
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle='rgba(226,232,240,0.88)';
      ctx.font="italic 700 34px 'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
      const mottoLines=wrapLines(ctx,motto,W-200,2);
      mottoLines.forEach((line,i)=>ctx.fillText(line,W/2,194+i*44));
      ctx.restore();

      if(payload.badgeUri){
        try{
          const img=await loadImage(payload.badgeUri);
          drawCrestSeamless(ctx,img,W/2,566,560,490,Boolean(payload.unlocked));
        }catch(_){}
      }

      // Status, Rank name & level range
      ctx.textAlign='center';
      ctx.fillStyle=hexAlpha(accent,0.92);
      ctx.font="700 26px 'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
      ctx.fillText(String(payload.statusLabel||'').toUpperCase(),W/2,918);

      ctx.fillStyle='#f8fafc';
      ctx.font="800 78px 'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
      ctx.fillText(String(payload.rankName||''),W/2,1008,W-160);

      ctx.fillStyle='rgba(203,213,225,0.78)';
      ctx.font="600 34px 'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
      ctx.fillText(String(payload.levelRange||''),W/2,1082);
    }

    // Always draw the decoupled EMOM PRO wordmark as the final unclipped top layer
    drawWordmark(ctx,W,H);

    const dataUrl=canvas.toDataURL('image/png');
    const blob=await new Promise(res=>canvas.toBlob(b=>res(b),'image/png'));
    return {canvas,dataUrl,blob,fileName:payload.fileName||'emom-pro-share.png'};
  }

  function setStatus(msg,fallbackUrl,fallbackApp){
    const st=$('#share-status');
    const fb=$('#share-fallback');
    if(st)st.textContent=msg||'';
    if(fb){
      if(fallbackUrl&&fallbackApp){
        fb.innerHTML=`<a class="share-fallback-link" href="${esc(fallbackUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('share.openApp',{app:fallbackApp},`${fallbackApp} öffnen`))}</a>`;
      }else{
        fb.innerHTML='';
      }
    }
  }

  function triggerDownload(asset){
    if(!asset||!asset.dataUrl)return false;
    try{
      const a=document.createElement('a');
      a.href=asset.dataUrl;
      a.download=asset.fileName||'emom-pro-share.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    }catch(_){return false;}
  }

  // Capacitor Photos/Media save hook (falls back cleanly to browser download)
  async function tryCapacitorSave(asset){
    if(!asset||!asset.dataUrl)return false;
    try{
      const cap=window.Capacitor;
      const isNative=cap&&(typeof cap.isNativePlatform==='function'?cap.isNativePlatform():false);
      if(!isNative)return false;
      const mediaPlugin=cap.Plugins&&cap.Plugins.Media;
      const fsPlugin=cap.Plugins&&cap.Plugins.Filesystem;
      const b64=asset.dataUrl.split(',')[1]||'';
      const fileName=asset.fileName||'emom-pro-share.png';
      if(mediaPlugin&&typeof mediaPlugin.savePhoto==='function'){
        let path=asset.dataUrl;
        if(fsPlugin&&typeof fsPlugin.writeFile==='function'){
          try{
            const written=await fsPlugin.writeFile({path:fileName,data:b64,directory:'CACHE'});
            if(written&&written.uri)path=written.uri;
          }catch(_){}
        }
        await mediaPlugin.savePhoto({path});
        return true;
      }
      if(fsPlugin&&typeof fsPlugin.writeFile==='function'){
        await fsPlugin.writeFile({path:fileName,data:b64,directory:'DOCUMENTS'});
        return true;
      }
    }catch(_){}
    return false;
  }

  async function tryCopyText(text){
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText){
        await navigator.clipboard.writeText(text);
        return true;
      }
    }catch(_){}
    return false;
  }

  // Capacitor Share readiness (uses native plugin when running inside Capacitor shell)
  async function tryCapacitorShare(asset,payload){
    try{
      const cap=window.Capacitor;
      const isNative=cap&&(typeof cap.isNativePlatform==='function'?cap.isNativePlatform():false);
      const sharePlugin=cap&&cap.Plugins&&cap.Plugins.Share;
      if(!isNative||!sharePlugin||typeof sharePlugin.share!=='function')return false;
      let fileUrl=undefined;
      const fsPlugin=cap.Plugins&&cap.Plugins.Filesystem;
      if(fsPlugin&&typeof fsPlugin.writeFile==='function'&&asset&&asset.dataUrl){
        try{
          const b64=asset.dataUrl.split(',')[1]||'';
          const path=asset.fileName||'emom-pro-share.png';
          const written=await fsPlugin.writeFile({path,data:b64,directory:'CACHE'});
          if(written&&written.uri)fileUrl=written.uri;
        }catch(_){}
      }
      await sharePlugin.share({
        title:'EMOM Pro',
        text:payload.shareText||'EMOM Pro',
        files:fileUrl?[fileUrl]:undefined,
        dialogTitle:t('share.title',undefined,'Teilen')
      });
      return true;
    }catch(err){
      if(err&&/cancel/i.test(String(err.message||err)))return 'cancelled';
      return false;
    }
  }

  async function tryWebShare(asset,payload,withFile=true){
    if(typeof navigator==='undefined'||typeof navigator.share!=='function')return false;
    try{
      if(withFile&&asset&&asset.blob&&typeof File==='function'){
        const file=new File([asset.blob],asset.fileName||'emom-pro-share.png',{type:'image/png'});
        if(!navigator.canShare||navigator.canShare({files:[file]})){
          await navigator.share({title:'EMOM Pro',text:payload.shareText||'EMOM Pro',files:[file]});
          return true;
        }
      }
      if(!withFile){
        await navigator.share({title:'EMOM Pro',text:payload.shareText||'EMOM Pro'});
        return true;
      }
    }catch(err){
      if(err&&err.name==='AbortError')return 'cancelled';
      return false;
    }
    return false;
  }

  async function handleChannel(ch){
    if(!currentPayload||!currentAsset)return;
    triggerHaptic('tick');
    const text=currentPayload.shareText||'EMOM Pro';

    if(ch==='save'){
      const capSaved=await tryCapacitorSave(currentAsset);
      const ok=capSaved||triggerDownload(currentAsset);
      setStatus(ok?heroLabel('shareSaved','share.saved'):heroLabel('shareError','share.error'));
      return;
    }

    // More (•••)
    const capRes=await tryCapacitorShare(currentAsset,currentPayload);
    if(capRes===true){setStatus(heroLabel('shareShared','share.shared'));return;}
    if(capRes==='cancelled')return;

    const webFileRes=await tryWebShare(currentAsset,currentPayload,true);
    if(webFileRes===true){setStatus(heroLabel('shareShared','share.shared'));return;}
    if(webFileRes==='cancelled')return;

    const webTxtRes=await tryWebShare(currentAsset,currentPayload,false);
    if(webTxtRes===true){setStatus(heroLabel('shareShared','share.shared'));return;}
    if(webTxtRes==='cancelled')return;

    triggerDownload(currentAsset);
    await tryCopyText(text);
    setStatus(heroLabel('shareCopied','share.copiedAndSaved'));
  }

  async function open(payload){
    const modal=$('#share-modal');
    const sheet=$('#share-msheet');
    if(!modal||!sheet||!payload)return;
    currentPayload=payload;
    currentAsset=null;
    const seq=++renderSeq;

    sheet.innerHTML=`
      <div class="bs-handle" aria-hidden="true"></div>
      <div class="rank-gal-head">
        <div>
          <h2 id="share-mtitle">${esc(heroLabel('shareTitle','share.title'))}</h2>
        </div>
        <button type="button" class="rank-gal-x" id="share-close" aria-label="${esc(t('common.close'))}">✕</button>
      </div>
      <div class="share-preview-wrap" id="share-preview-wrap">
        <span class="share-loading">${esc(heroLabel('shareRendering','share.rendering'))}</span>
      </div>
      <div class="share-grid">
        <button type="button" class="share-opt" data-share-ch="save" disabled>
          <span class="share-opt-ico">${ICONS.save}</span>
          <span>${esc(heroLabel('shareSave','share.save'))}</span>
        </button>
        <button type="button" class="share-opt" data-share-ch="more" disabled>
          <span class="share-opt-ico">${ICONS.more}</span>
          <span>${esc(heroLabel('shareMore','share.more'))}</span>
        </button>
      </div>
      <div class="share-status" id="share-status" aria-live="polite"></div>
      <div class="share-fallback-wrap" id="share-fallback"></div>
      <div class="emom-logo-lockup" aria-label="EMOM Pro"><span class="emom-logo-main">EMOM</span><span class="pro-badge">PRO</span></div>`;
    modal.hidden=false;
    syncModalScrollLock();
    triggerHaptic('tick');

    try{
      const asset=await renderCard(payload);
      if(seq!==renderSeq)return;
      currentAsset=asset;
      const wrap=$('#share-preview-wrap');
      if(wrap){
        wrap.innerHTML=`<img class="share-preview-img" src="${asset.dataUrl}" alt="${esc(t('share.previewAlt',undefined,'Vorschau der Share-Karte'))}">`;
      }
      sheet.querySelectorAll('.share-opt').forEach(b=>{b.disabled=false;});
    }catch(_){
      if(seq!==renderSeq)return;
      const wrap=$('#share-preview-wrap');
      if(wrap)wrap.innerHTML=`<span class="share-loading">${esc(heroLabel('shareError','share.error'))}</span>`;
    }
  }

  function close(){
    const modal=$('#share-modal');
    if(modal&&!modal.hidden){
      modal.hidden=true;
      syncModalScrollLock();
      renderSeq++;
      triggerHaptic('medium');
    }
  }

  return {open,close,handleChannel,renderCard,getCurrentKind:()=>currentPayload?currentPayload.kind:null};
})();

export function renderAchievementsCard(now=Date.now()){
  const sub=$('#ach-sub'),newBadge=$('#ach-new-badge'),body=$('#ach-body');
  if(!sub&&!newBadge&&!body)return;
  const {metrics:m,state:st}=evaluateAchievementsAndChallenges({awardBonus:false,reconcile:false,now});
  const totalCount=ACH_DEFS.length;
  const unlockedCount=ACH_DEFS.filter(d=>Boolean(st.unlocked[d.id])).length;
  const unseenCount=ACH_DEFS.filter(d=>st.unlocked[d.id]&&!st.seen[d.id]).length;
  const wk=m.challenges[0];
  const wkShown=Math.min(wk.current,wk.target);

  if(sub)sub.textContent=t('ach.sub',{u:unlockedCount,t:totalCount,wk:wkShown,wkt:wk.target});
  if(newBadge){
    newBadge.hidden=unseenCount===0;
    newBadge.textContent=unseenCount===1?t('common.new'):t('ach.newCount',{n:unseenCount});
  }
  if(!body)return;

  const chHtml=m.challenges.map(ch=>{
    const done=ch.current>=ch.target||Boolean(st.challenges[ch.id]);
    const valShown=done?ch.target:Math.min(ch.current,ch.target);
    const pct=Math.min(100,Math.round((valShown/ch.target)*100));
    const statusTxt=done?t('common.done'):`${valShown}/${ch.target} ${ch.unit}`;
    return `<div class="ach-ch-item ${done?'done':''}">
      <div class="ach-ch-top">
        <span>${esc(ch.title)}</span>
        <span class="ach-ch-xp">${done?`${getCheckBadgeHtml('is-accent')}<span>${esc(t('ach.xpEarned',{xp:ch.xp}))}</span>`:`+${ch.xp}\u00a0XP`}</span>
      </div>
      <div class="ach-ch-sub"><span>${esc(ch.kind)}</span><span>${esc(statusTxt)}</span></div>
      <div class="ach-pbar" aria-hidden="true"><div class="ach-pfill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');

  const lockSvg='<svg class="ach-lock-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zm-7-2a2 2 0 1 1 4 0v2h-4V7z"/></svg>';
  const okCheckSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const itemsHtml=ACH_DEFS.map(def=>{
    const unlocked=Boolean(st.unlocked[def.id]);
    const isNew=unlocked&&!st.seen[def.id];
    const cur=unlocked?def.target:Math.min(def.target,Math.max(0,Number(m[def.metric])||0));
    const pct=Math.min(100,Math.round((cur/def.target)*100));
    const title=(def.secret&&!unlocked)?t('ach.secretTitle'):achTitleLabel(def);
    const desc=(def.secret&&!unlocked)?t('ach.secretDesc'):(unlocked?achDescDoneLabel(def):achDescLabel(def));
    const tierInfo=resolveAchievementTierInfo(def,unlocked);
    const tierAttr=unlocked?` data-tier="${tierInfo.key}"`:'';
    const barTierAttr=(unlocked||!def.secret)?` data-tier="${tierInfo.key}"`:'';
    const crestHtml=getAchievementCrestHtml(def,unlocked,102,'grid');
    const topRight=isNew
      ?`<span class="ach-new">${esc(t('common.new'))}</span>`
      :(!unlocked?lockSvg:'');
    const footerHtml=unlocked
      ?`<div class="ach-idesc is-ok"><span class="ach-ok-ico" aria-hidden="true">${okCheckSvg}</span><span>${esc(desc)}</span></div>`
      :`<div class="ach-idesc">${esc(desc)}</div>
        <div class="ach-iprog">
          <div class="ach-pbar"${barTierAttr} aria-hidden="true"><div class="ach-pfill" style="width:${pct}%"></div></div>
          <span>${esc(def.secret?'?':`${pct}%`)}</span>
        </div>`;
    return `<button type="button" class="ach-item ${unlocked?'unlocked':'locked'}"${tierAttr} data-ach-id="${esc(def.id)}">
      <div class="ach-itop">
        <span class="ach-tier">${esc(tierInfo.label)}</span>
        ${topRight}
      </div>
      <div class="ach-crest" aria-hidden="true">${crestHtml}</div>
      <div class="ach-ititle">${esc(title)}</div>
      ${footerHtml}
    </button>`;
  }).join('');

  body.innerHTML=`
    <div class="ach-sec-hd"><span>${esc(t('ach.activeChallenges'))}</span></div>
    <div class="ach-ch-list">${chHtml}</div>
    <div class="ach-sec-hd"><span>${esc(t('ach.badges'))}</span><span>${unlockedCount} / ${totalCount}</span></div>
    <div class="ach-grid">${itemsHtml}</div>`;
}
