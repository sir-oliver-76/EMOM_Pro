/**
 * Settings screen rendering, audio/design/backup/language subpages, info/guide, and toggles.
 */
import { state } from "../../core/state.js";
import { $, esc, onc } from "../../core/utils.js";
import {
  EmomI18n, APP_VERSION, APP_DATE, APP_AUTHOR, IS_PRO_VERSION, VOICE_DISABLED, VOICE_MIGRATION_KEY,
  START_SND_KEY, FINAL_SND_KEY, TIMER_LAYOUT_KEY,
  save, t, tp, langDisplayName, soundNameLabel, soundSubLabel, fontLabel, swatchLabel
} from "../../data/defaults.js";
import { HapticEngine, triggerHaptic, supportsVibration } from "../../audio/haptics.js";
import { START_SOUNDS, FINAL_SOUNDS, startSndId, finalSndId, clampSignalVol, clampCdLevel, preview, setMute, setVoiceDucking } from "../../audio/audio-manager.js";
import { vlist, cancelSpeech } from "../../audio/voice.js";
import { WakeLockManager } from "../../platform/wake-lock.js";
import { isAppStandalone, isIosDevice, triggerPwaInstall } from "../../platform/notifications.js";
import { LAYOUTS, FONTS, ALL_FONTS, SW, THEMES, NUMS, RATES, PREPS, THEME_PRESETS, resolveThemeId, selectThemePreset, applyTheme } from "../theme.js";
import { cloneHeroLogoHtml, getInfoIconUrl, TABI, NOTE, SPK1, SPK2, iconMatrixHtml } from "../components/icons.js";
import { showView } from "../../app/navigation.js";
import { getBackupReminderStatus, buildFullStorageSnapshot, markBackupSynced } from "../../core/storage.js";
import { render } from "./train-screen.js";
import { applyLanguageChange } from "../../app/app.js";
import { toast } from "../components/toast.js";
import { GamificationEngine } from "../../gamification/challenges.js";
import { unlockAudio, playStartSound } from "../../audio/audio-manager.js";
import { allVoices } from "../../audio/voice.js";
import { rankNameLabel } from "../../data/defaults.js";
import { getSymbolSvg, getExIconAuditList } from "../components/icons.js";
import { getEffectiveAccentHex } from "../theme.js";
import { EXT_TYPES } from "../../data/defaults.js";
import { ICONS } from "../components/icons.js";
import { extTypeLabel } from "../../data/defaults.js";

export function infoHtml(){
  const licVal=IS_PRO_VERSION?'PRO':'FREE';
  const licSub=IS_PRO_VERSION?esc(t('settings.licProSub')):esc(t('settings.licFreeSub'));
  const proBadgeHtml=IS_PRO_VERSION?'<span class="pro-badge">PRO</span>':'';
  const heroArt=document.querySelector('.hero-art');
  const centerMode=(heroArt&&heroArt.getAttribute('data-logo-center'))||'transparent';
  const emblemHtml=cloneHeroLogoHtml('info');
  const pwaInstallRow=(()=>{
    if(isAppStandalone())return '';
    if(state.pwaInstallPrompt){
      return `<button type="button" class="srow" data-pwainstall="1"><span>${esc(t('settings.install'))}<small>${esc(t('settings.installSub'))}</small></span><span class="sv">${esc(t('settings.installBtn'))}</span></button>`;
    }
    if(isIosDevice()){
      return `<button type="button" class="srow" data-pwainstall="1"><span>${esc(t('settings.iosInstall'))}<small>${esc(t('settings.iosHint'))}</small></span><span class="sv">${esc(t('settings.iosInstallBtn'))}</span></button>`;
    }
    return '';
  })();
  return `<div class="inf"><div class="inf-emblem" data-logo-center="${esc(centerMode)}" aria-hidden="true">${emblemHtml}</div><div class="inf-wordmark"><div class="inf-brand"><span class="inf-title">EMOM</span>${proBadgeHtml}</div><div class="inf-sub">${esc(t('app.subtitle'))}</div></div></div>`+
    `<button class="srow srow-guide" data-go="guide"><span class="srow-txt"><span class="srow-lbl">${esc(t('settings.guide'))}</span><small>${esc(t('settings.guideSub'))}</small></span><i class="chev"></i></button>`+
    goRow('icons',t('settings.icons'),t('settings.iconsCount',{n:getExIconAuditList().length}),false,t('settings.iconsSub'))+
    pwaInstallRow+
    `<div class="srow"><span>${esc(t('settings.license'))}<small>${licSub}</small></span><span class="sv"><span class="pro-badge">${licVal}</span></span></div>`+
    [[t('settings.by'),APP_AUTHOR],[t('settings.version'),APP_VERSION],[t('settings.updated'),APP_DATE]].map(([l,v])=>`<div class="srow"><span>${esc(l)}</span><span class="sv">${esc(v)}</span></div>`).join('')+
    `<div class="snote">${esc(t('settings.localNote'))}</div>`;
}

export function guideHtml(){
  const ranks=GamificationEngine.RANKS;
  const calIco='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="3"/><line x1="8" y1="2.5" x2="8" y2="6"/><line x1="16" y1="2.5" x2="16" y2="6"/><line x1="3" y1="9.5" x2="21" y2="9.5"/></svg>';
  const trophyIco='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M6 4h12v6a6 6 0 0 1-12 0V4z"/><path d="M12 16v4"/><path d="M8 20h8"/></svg>';
  const saveIco='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  const extTypesList=EXT_TYPES.map(extTypeLabel).join(', ');
  const firstRank=rankNameLabel(ranks[0]),lastRank=rankNameLabel(ranks[ranks.length-1]);
  return `<div class="gwrap">
    <details class="gcard">
      <summary>
        <span class="gsum-l"><span class="gico">${ICONS.clock}</span><span>${esc(t('guide.s1Title'))}</span></span>
        <i class="gchev" aria-hidden="true"></i>
      </summary>
      <div class="gbody">
        <ul class="glist">
          <li>${t('guide.s1b1')}</li>
          <li>${t('guide.s1b2')}</li>
          <li>${t('guide.s1b3')}</li>
        </ul>
      </div>
    </details>

    <details class="gcard">
      <summary>
        <span class="gsum-l"><span class="gico">${getSymbolSvg('bolt','bolt')}</span><span>${esc(t('guide.s2Title'))}</span></span>
        <i class="gchev" aria-hidden="true"></i>
      </summary>
      <div class="gbody">
        <ul class="glist">
          <li>${t('guide.s2b1')}</li>
          <li>${t('guide.s2b2')}</li>
          <li>${t('guide.s2b3')}</li>
          <li>${t('guide.s2b4')}</li>
        </ul>
        <p><b>${esc(t('guide.s2RanksIntro',{first:firstRank,last:lastRank}))}</b></p>
        <div class="granks">
          ${ranks.map(r=>{
            const lvlTxt=r.max===Infinity?`Lv. ${r.min}+`:`Lv. ${r.min}–${r.max}`;
            return `<div class="grank"><span class="grank-l">${GamificationEngine.getRankBadgeSVG(r.idx,22,'gde',false)}${esc(rankNameLabel(r))}</span><small>${lvlTxt}</small></div>`;
          }).join('')}
        </div>
      </div>
    </details>

    <details class="gcard">
      <summary>
        <span class="gsum-l"><span class="gico">${calIco}</span><span>${esc(t('guide.s3Title'))}</span></span>
        <i class="gchev" aria-hidden="true"></i>
      </summary>
      <div class="gbody">
        <ul class="glist">
          <li>${t('guide.s3b1')}</li>
          <li>${t('guide.s3b2')}</li>
          <li>${t('guide.s3b3',{types:esc(extTypesList)})}</li>
        </ul>
      </div>
    </details>

    <details class="gcard">
      <summary>
        <span class="gsum-l"><span class="gico">${trophyIco}</span><span>${esc(t('guide.s4Title'))}</span></span>
        <i class="gchev" aria-hidden="true"></i>
      </summary>
      <div class="gbody">
        <ul class="glist">
          <li>${t('guide.s4b1')}</li>
          <li>${t('guide.s4b2')}</li>
        </ul>
      </div>
    </details>

    <details class="gcard">
      <summary>
        <span class="gsum-l"><span class="gico">${saveIco}</span><span>${esc(t('guide.s5Title'))}</span></span>
        <i class="gchev" aria-hidden="true"></i>
      </summary>
      <div class="gbody">
        <ul class="glist">
          <li>${t('guide.s5b1')}</li>
          <li>${t('guide.s5b2')}</li>
        </ul>
      </div>
    </details>
  </div>`;
}


export const vlabel=o=>o.base+(o.q===2?' (Premium)':o.q===1?' (Erweitert)':o.dup?' (Standard)':'')+(o.q?' ★':'');
export const tog=(k,on,label,sub,disabled,badge)=>`<div class="srow ${disabled?'is-disabled':''}"${disabled?' aria-disabled="true"':''}><span>${label}${badge?`<span class="sbadge">${badge}</span>`:''}${sub?`<small>${sub}</small>`:''}</span><button class="tg ${!disabled&&on?'on':''}" data-tg="${k}" role="switch" aria-checked="${!disabled&&!!on}" ${disabled?'disabled aria-disabled="true" tabindex="-1"':''} aria-label="${label}"></button></div>`;
export const goRow=(page,label,val,disabled,sub,rawVal)=>`<button class="srow ${disabled?'is-disabled':''}" data-go="${page}" ${disabled?'disabled aria-disabled="true" tabindex="-1"':''}><span>${label}${sub?`<small>${sub}</small>`:''}</span><span class="sv${rawVal?' has-dot':''}">${rawVal||val}</span><i class="chev"></i></button>`;
export const li=(attr,text,on,icon)=>`<button class="li ${on?'on':''}" ${attr}>${icon||''}<span>${text}</span></button>`;


export function soundRowHtml(group,k,name,sub,active){
  const pickAttr=group==='start'?`data-sstart="${k}"`:`data-sfinal="${k}"`;
  return `<div class="snd-row ${active?'on':''}">
    <button type="button" class="snd-pick" ${pickAttr}>
      <span class="snd-dot" aria-hidden="true"></span>
      <span class="snd-txt"><b>${esc(name)}</b><small>${esc(sub)}</small></span>
    </button>
    <button type="button" class="snd-test" data-stest="${group}:${k}" aria-label="${esc(t('settings.testSound',{name}))}">▶</button>
  </div>`;
}
export function soundPageHtml(){
  const curS=startSndId(),curF=finalSndId();
  return `<div class="snd-sec">
      <div class="snd-hd"><b>${esc(t('settings.startSignals'))}</b><small>${esc(t('settings.startSignalsSub'))}</small></div>
      <div class="snd-list">${START_SOUNDS.map(([k,n,sub])=>soundRowHtml('start',k,soundNameLabel('start',k,n),soundSubLabel('start',k,sub),curS===k)).join('')}</div>
    </div>
    <div class="snd-sec">
      <div class="snd-hd"><b>${esc(t('settings.finalSignals'))}</b><small>${esc(t('settings.finalSignalsSub'))}</small></div>
      <div class="snd-list">${FINAL_SOUNDS.map(([k,n,sub])=>soundRowHtml('final',k,soundNameLabel('final',k,n),soundSubLabel('final',k,sub),curF===k)).join('')}</div>
    </div>`;
}
export function renderSet(){
  const p=state.sp.page,T={
    main:t('settings.title'),sound:t('settings.soundsTitle'),voice:t('settings.voicePick'),rate:t('settings.rate'),
    theme:t('settings.theme'),layout:t('settings.layout'),acc:t('settings.customThemePick'),pc:t('settings.phaseColors'),
    num:t('settings.numStyle'),prep:t('settings.prep'),font:t('settings.font'),guide:t('settings.guide'),icons:t('settings.icons'),lang:t('lang.title')
  };
  $('#sh').hidden=p==='main';
  $('#sback').hidden=p==='main';
  $('#stitle').textContent=T[p]||t('settings.title');
  const backupCard=$('#backup-card');
  if(backupCard)backupCard.hidden=p!=='main';
  let h='';
  if(p==='main'){
    h+='<div class="stabs">'+[['design',t('settings.tabDesign')],['ton',t('settings.tabTon')],['train',t('settings.tabTrain')],['info',t('settings.tabInfo')]].map(([k,n])=>`<button data-st="${k}" class="${state.sp.tab===k?'on':''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TABI[k]}</svg><span>${esc(n)}</span></button>`).join('')+'</div>';
    if(state.sp.tab==='ton'){
      const vo=vlist().find(o=>o.k===state.cfg.voiceName);
      const sEntry=START_SOUNDS.find(x=>x[0]===startSndId())||START_SOUNDS[0];
      const fEntry=FINAL_SOUNDS.find(x=>x[0]===finalSndId())||FINAL_SOUNDS[0];
      const sLbl=soundNameLabel('start',sEntry[0],sEntry[1]).replace(/\s*\([^)]*\)/,'');
      const fLbl=soundNameLabel('final',fEntry[0],fEntry[1]).replace(/\s*\([^)]*\)/,'');
      const volPct=Math.round((state.cfg.vol==null?1:state.cfg.vol)*100);
      const sigPct=Math.round(clampSignalVol(state.cfg.signalVol)*100);
      const cdPct=Math.round(clampCdLevel(state.cfg.cdLevel)*100);
      const volCard=(id,lbl,help,val,min,max,step,stepAttr,stepSize)=>`<div class="srow vol vol-card${id==='svol'?' vol-card-top':''}">`
        +`<div class="vol-head"><span>${esc(lbl)}${help?`<small>${esc(help)}</small>`:''}</span><span class="sv" id="${id}-v">${val} %</span></div>`
        +`<div class="vol-ctrl"><button type="button" class="vol-btn" data-${stepAttr}="-${stepSize}" aria-label="${esc(t('settings.volDec',{lbl,step:stepSize}))}">${SPK1}</button><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${esc(lbl)}" aria-valuetext="${val} %"><button type="button" class="vol-btn" data-${stepAttr}="${stepSize}" aria-label="${esc(t('settings.volInc',{lbl,step:stepSize}))}">${SPK2}</button></div>`
        +`</div>`;
      const vibSup=supportsVibration();
      h+=`<span class="theme-sec-lbl">${esc(t('settings.secAudio'))}</span>`
        +tog('beep',state.cfg.beep,t('settings.soundEffect'))
        +volCard('svol',t('settings.volume'),'',volPct,0,100,1,'volstep',10)
        +volCard('ssigvol',t('settings.signalVolume'),t('settings.signalVolumeSub'),sigPct,20,150,5,'sigvolstep',10)
        +`<span class="theme-sec-lbl">${esc(t('settings.secSignals'))}</span>`
        +goRow('sound',t('settings.sounds'),`${sLbl} · ${fLbl}`)
        +tog('phaseSplit',state.cfg.phaseSplit===true,t('settings.phaseSplit'))
        +tog('roundRestCue',state.cfg.roundRestCue!==false,t('settings.roundRestCue'))
        +tog('roundCountCue',!!state.cfg.roundCountCue,t('settings.roundCountCue'))
        +volCard('scdlvl',t('settings.cdLevel'),t('settings.cdLevelSub'),cdPct,40,80,5,'cdlvlstep',5)
        +tog('tick',state.cfg.tick,t('settings.tick'))
        +`<span class="theme-sec-lbl">${esc(t('settings.secHaptics'))}</span>`
        +(vibSup
          ?tog('haptics',HapticEngine.isEnabled(),t('settings.haptics'))
          :tog('haptics',false,t('settings.haptics'),t('common.unsupported'),true))
        +`<span class="theme-sec-lbl">${esc(t('settings.secVoice'))}</span>`
        +tog('voice',!VOICE_DISABLED&&state.cfg.voice!==false,t('settings.voice'),VOICE_DISABLED?t('settings.voicePaused'):'',VOICE_DISABLED,VOICE_DISABLED?t('common.soon'):'')
        +tog('voiceDucking',!VOICE_DISABLED&&state.cfg.voiceDucking!==false,t('settings.voiceDucking'),t('settings.voiceDuckingSub'),VOICE_DISABLED)
        +goRow('voice',t('settings.voicePick'),VOICE_DISABLED?t('common.disabled'):(EmomI18n.getLocale()==='de'?(state.cfg.voiceGender==='w'?t('settings.voiceFemale'):t('settings.voiceMale')):(vo?vlabel(vo):t('common.auto'))),VOICE_DISABLED)
        +goRow('rate',t('settings.rate'),VOICE_DISABLED?t('common.disabled'):t('rate.'+(state.cfg.rate<=.9?'slow':state.cfg.rate>=1.25?'fast':'normal')),VOICE_DISABLED);
    }else if(state.sp.tab==='design'){
      const curThemeObj=THEME_PRESETS[resolveThemeId(state.cfg.theme)]||THEME_PRESETS['obsidian-violet'];
      const themeLabel=state.cfg.acc?t('settings.customTheme'):curThemeObj.name;
      const curAccHex=getEffectiveAccentHex();
      const themeValHtml=`<span class="srow-acc-dot" style="background:${esc(curAccHex)};box-shadow:0 0 8px ${esc(curAccHex)}" aria-hidden="true"></span><span>${esc(themeLabel)}</span>`;
      h+=`<span class="theme-sec-lbl">${esc(t('settings.secTimerDisplay'))}</span>`
        +goRow('layout',t('settings.layout'),t('layout.'+state.cfg.layout))
        +tog('showCues',state.cfg.showCues!==false,t('settings.cues'))
        +goRow('theme',t('settings.theme'),themeLabel,false,'',themeValHtml)
        +goRow('pc',t('settings.phaseColors'),'')
        +tog('showPacingSector',state.cfg.showPacingSector!==false,t('settings.pacingSector'),t('settings.pacingSectorSub'))
        +`<span class="theme-sec-lbl">${esc(t('settings.secTypeIntro'))}</span>`
        +goRow('num',t('settings.numStyle'),t('num.'+state.cfg.num))
        +goRow('font',t('settings.font'),(()=>{const fo=ALL_FONTS.find(f=>f[0]===state.cfg.font)||FONTS[0];return fontLabel(fo[0],fo[1]);})())
        +tog('intro',state.cfg.intro,t('settings.intro'))
        +`<button class="srow rst" data-act="dreset"><span>${esc(t('settings.resetDesign'))}</span></button>`;
    }else if(state.sp.tab==='info')h+=infoHtml();
    else{
      const wlSup=WakeLockManager.isSupported();
      h+=goRow('prep',t('settings.prep'),state.cfg.prep?state.cfg.prep+' '+t('common.secShort'):t('common.off'))
        +(wlSup
          ?tog('wakelock',state.cfg.wakelock!==false,t('settings.wakelock'))
          :tog('wakelock',false,t('settings.wakelock'),t('common.unsupported'),true,t('common.unsupported')))
        +goRow('lang',t('lang.label'),langDisplayName(state.cfg.lang));
    }
    h+=`<div class="snote" style="text-align:center;opacity:.68;margin-top:6px">EMOM Pro · ${esc(t('settings.version'))} ${APP_VERSION}</div>`;
  }else if(p==='lang'){
    const curLang=EmomI18n.normalizePref(state.cfg.lang);
    const sysName=t('lang.'+EmomI18n.detectSystemLocale());
    const opts=[['system',t('lang.systemDetected',{lang:sysName})],['de',t('lang.de')],['en',t('lang.en')]];
    h+=opts.map(([k,lbl])=>li(`data-lang="${k}"`,esc(lbl),curLang===k)).join('')+`<div class="snote">${esc(t('lang.note'))}</div>`;
  }else if(p==='guide')h+=guideHtml();
  else if(p==='icons')h+=iconMatrixHtml();
  else if(p==='sound')h+=soundPageHtml();
  else if(p==='voice'){
    const isDeLoc=EmomI18n.getLocale()==='de';
    if(isDeLoc){
      const curG=state.cfg.voiceGender==='w'?'w':'m';
      const studioRow=(g,name,sub)=>`<div class="snd-row ${curG===g?'on':''}">
        <button type="button" class="snd-pick" data-vgender="${g}">
          <span class="snd-dot" aria-hidden="true"></span>
          <span class="snd-txt"><b>${esc(name)}</b><small>${esc(sub)}</small></span>
        </button>
        <button type="button" class="snd-test" data-vtest="${g}" aria-label="${esc(t('settings.testVoice',{name}))}">▶</button>
      </div>`;
      h+=`<div class="snd-sec">
        <div class="snd-hd"><b>${esc(t('settings.voiceStudioTitle'))}</b><small>${esc(t('settings.voiceStudioSub'))}</small></div>
        <div class="snd-list">${studioRow('m',t('settings.voiceMale'),t('settings.voiceMaleSub'))}${studioRow('w',t('settings.voiceFemale'),t('settings.voiceFemaleSub'))}</div>
      </div>`;
      h+=`<div class="snd-sec"><div class="snd-hd"><b>${esc(t('settings.voiceDeviceTitle'))}</b><small>${esc(t('settings.voiceDeviceSub'))}</small></div></div>`;
    }
    const l=vlist();
    h+=li('data-vk=""',t('common.auto'),!l.some(o=>o.k===state.cfg.voiceName),NOTE)+l.map(o=>li(`data-vk="${esc(o.k)}"`,esc(vlabel(o)),o.k===state.cfg.voiceName,NOTE)).join('');
    h+='<div class="snote">'+esc(!window.speechSynthesis?t('settings.voiceNoneAvail'):!allVoices().length?t('settings.voiceLoading'):!l.length?t('settings.voiceNoLocale'):t('settings.voiceSafariHint'))+'</div>';
  }
  else if(p==='rate')h+=RATES.map(([v])=>li(`data-rt="${v}"`,t('rate.'+(v<=.9?'slow':v>=1.25?'fast':'normal')),state.cfg.rate===v)).join('');
  else if(p==='font')h+=FONTS.map(([k,n,fn,stack])=>li(`data-fn="${k}" style="font-family:${stack}"`,fontLabel(k,n)+' · '+fn,state.cfg.font===k)).join('')+`<div class="snote">${esc(t('settings.fontNote'))}</div>`;
  else if(p==='theme'){
    const activeTh=resolveThemeId(state.cfg.theme);
    const isCustom=Boolean(state.cfg.acc);
    const curAcc=getEffectiveAccentHex();
    const curBase=THEME_PRESETS[activeTh]||THEME_PRESETS['obsidian-violet'];
    const presetCards=Object.entries(THEME_PRESETS).map(([k,th])=>`<button type="button" class="theme-card ${!isCustom&&activeTh===k?'on':''}" data-th="${k}"><div class="theme-sw" style="background:linear-gradient(135deg,${th.bg},${th.surface})"><i style="background:${th.surface};border:1px solid rgba(255,255,255,.18)"></i><i style="background:${th.acc};box-shadow:0 0 8px ${th.acc}"></i></div><div class="theme-hd"><b>${esc(th.name)}</b></div><small>${esc(t('theme.'+k+'Sub'))}</small></button>`).join('');
    const customCard=`<button type="button" class="theme-card is-custom ${isCustom?'on':''}" data-thcustom="1"><div class="theme-sw" style="background:linear-gradient(135deg,${curBase.bg},${curBase.surface})"><span class="theme-sw-mix" aria-hidden="true"></span><i style="background:${curAcc};box-shadow:0 0 8px ${curAcc}"></i></div><div class="theme-hd"><b>${esc(t('settings.customTheme'))}</b>${isCustom?`<span class="theme-pill">${esc(t('common.active'))}</span>`:''}</div><small>${esc(t('settings.customThemeSub'))}</small></button>`;
    const customPicker=isCustom
      ?`<div class="acc-custom-card"><div class="acc-custom-head"><b>${esc(t('settings.customThemePick'))}</b><small>${esc(t('settings.customThemePickSub'))}</small></div><div class="acc-swatches" id="sw">${SW.map(([n,x])=>`<button type="button" data-sw="${x}" aria-label="${esc(swatchLabel(x,n))}" style="background:${x}" class="${state.cfg.acc.toLowerCase()===x.toLowerCase()?'on':''}"></button>`).join('')}</div><div class="srow" style="margin-bottom:0"><span>${esc(t('settings.customColor'))}</span><input type="color" id="cacc" value="${esc(curAcc)}"></div></div>`
      :'';
    h+=`<span class="theme-sec-lbl">${esc(t('settings.themeDesignTitle'))}</span><div class="theme-grid">`+presetCards+customCard+'</div>'+customPicker+`<div class="snote">${esc(t('settings.themeNote'))}</div>`;
  }
  else if(p==='num')h+='<div class="lays l3">'+['bold','thin','mono'].map(k=>`<button class="lay ${state.cfg.num===k?'on':''}" data-nm="${k}"><div class="mini nv-${k}"><span>0:45</span></div><b>${esc(t('num.'+k))}</b><small>${esc(t('num.'+k+'Sub'))}</small></button>`).join('')+`</div><div class="snote">${esc(t('settings.numNote'))}</div>`;
  else if(p==='prep')h+=PREPS.map(v=>li(`data-pr="${v}"`,v?v+' '+t('common.secShort'):t('common.off'),state.cfg.prep===v)).join('');
  else if(p==='layout')h+='<div class="lays">'+LAYOUTS.map(([k])=>`<button class="lay ${k===state.cfg.layout?'on':''}" data-lay="${k}"><div class="mini m-${k}"><span>0:45</span></div><b>${esc(t('layout.'+k))}</b><small>${esc(t('layout.'+k+'Sub'))}</small></button>`).join('')+'</div>';
  else if(p==='acc'){
    const presetObj=THEME_PRESETS[resolveThemeId(state.cfg.theme)]||THEME_PRESETS['obsidian-violet'];
    const isCustom=Boolean(state.cfg.acc);
    const curAcc=getEffectiveAccentHex();
    h+=`<div class="acc-modes">`
      +`<button type="button" class="acc-mode ${!isCustom?'on':''}" data-accmode="theme"><span class="acc-mode-dot" style="background:${presetObj.acc}"></span><span class="acc-mode-txt"><b>${esc(t('settings.accentTheme'))}</b><small>${esc(presetObj.name)}</small></span></button>`
      +`<button type="button" class="acc-mode ${isCustom?'on':''}" data-accmode="custom"><span class="acc-mode-dot" style="background:${curAcc}"></span><span class="acc-mode-txt"><b>${esc(t('settings.customTheme'))}</b><small>${esc(t('settings.customThemePickSub'))}</small></span></button>`
      +`</div>`;
    if(isCustom){
      h+=`<div class="acc-custom-card"><div class="acc-swatches" id="sw">${SW.map(([n,x])=>`<button type="button" data-sw="${x}" aria-label="${esc(swatchLabel(x,n))}" style="background:${x}" class="${state.cfg.acc.toLowerCase()===x.toLowerCase()?'on':''}"></button>`).join('')}</div><div class="srow" style="margin-bottom:0"><span>${esc(t('settings.customColor'))}</span><input type="color" id="cacc" value="${esc(curAcc)}"></div></div>`;
    }
    h+=`<div class="snote">${esc(t('settings.accentNote'))}</div>`;
  }
  else if(p==='pc')h+='<div class="tiles">'+[['work',t('settings.pcWork')],['rest',t('settings.pcRest')],['prep',t('settings.pcPrep')]].map(([k,l])=>`<label class="tile" style="background:${state.cfg.pc[k]};color:${onc(state.cfg.pc[k])}">${esc(l)}<input type="color" data-pc="${k}" value="${state.cfg.pc[k]}"></label>`).join('')+'</div>';
  $('#sbody').innerHTML=h;
}
export function openSettings(){showView('set');}
export function closeSettings(){showView('train');}
export function toggleSet(k){
  if(VOICE_DISABLED&&(k==='voice'||k==='voiceDucking'))return;
  if(k==='haptics'){
    if(!supportsVibration())return;
    HapticEngine.setEnabled(!HapticEngine.isEnabled());
    renderSet();
    return;
  }
  if(k==='wakelock'){
    if(!WakeLockManager.isSupported())return;
    triggerHaptic('medium');
    state.cfg.wakelock=state.cfg.wakelock===false?true:false;
    save();renderSet();WakeLockManager.sync();
    return;
  }
  if(k==='showCues'){
    triggerHaptic('medium');
    state.cfg.showCues=state.cfg.showCues===false;
    applyTheme();save();renderSet();
    return;
  }
  if(k==='showPacingSector'){
    triggerHaptic('medium');
    state.cfg.showPacingSector=state.cfg.showPacingSector===false;
    applyTheme();save();renderSet();
    return;
  }
  if(k==='phaseSplit'||k==='roundRestCue'){
    unlockAudio();
    triggerHaptic('medium');
    state.cfg[k]=k==='phaseSplit'?(state.cfg.phaseSplit===true?false:true):(state.cfg.roundRestCue===false?true:false);
    save();renderSet();
    if(state.cfg.beep&&state.cfg[k])playStartSound(k==='roundRestCue'?'roundRest':'work',startSndId(),true,{isInitial:true});
    return;
  }
  if(k==='voiceDucking'){
    triggerHaptic('medium');
    state.cfg.voiceDucking=state.cfg.voiceDucking===false;
    if(!state.cfg.voiceDucking)setVoiceDucking(false);
    save();renderSet();
    return;
  }
  triggerHaptic('medium');
  state.cfg[k]=!state.cfg[k];
  if(k==='voice'){
    state.cfg.voiceTouched=true;
    try{localStorage.setItem(VOICE_MIGRATION_KEY,'1');}catch(_){}
    if(!state.cfg.voice)cancelSpeech();
    setMute();
  }
  save();renderSet();
  if(k==='intro')return;
  if(k==='roundCountCue'&&state.cfg.beep&&state.cfg.roundCountCue){unlockAudio();playStartSound('work',startSndId(),true,{isInitial:true,isNewRound:true,round:2});}
  if(k==='beep'&&state.cfg.beep){unlockAudio();preview(startSndId());}
}
/* Startanimation: 60 → 00 mit ablaufendem Icon-Ring & Untertitel, dann Explosion */

let splashStarted = false;

export function bindSettingsControls(onComplete) {
  if (splashStarted) return;
  splashStarted = true;
  const finish = () => { if (typeof onComplete === 'function') onComplete(); };
  const s = $('#splash');
  const reduced = Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!s || !state.cfg.intro || reduced) {
    if (s) s.remove();
    finish();
    return;
  }
  const st = $('#splash .splash-stage') || s;
  const n = $('#sn'), g1 = $('#g1'), g2 = $('#g2'), rg = $('#sring'), rf = $('#srf'), sub = $('#ssub'), N = 60, D = 2000, C = 289;
  let done = false, t0 = null;
  const curve = p => Math.pow(Math.min(Math.max(p, 0), 1), 3.6);
  const val = p => String(Math.round((1 - curve(p)) * N)).padStart(2, '0');
  const pos = (el, sc, o, jx = 0, jy = 0) => {
    el.style.transform = `translate3d(${jx.toFixed(2)}px,${jy.toFixed(2)}px,0) scale(${sc})`;
    if (o !== undefined) el.style.opacity = o;
  };
  function hide() {
    if (done) return;
    done = true;
    let settled = false;
    const finalize = () => {
      if (settled) return;
      settled = true;
      s.remove();
      finish();
    };
    const onEnd = (e) => {
      if (e.target === s && e.propertyName === 'opacity') {
        s.removeEventListener('transitionend', onEnd);
        finalize();
      }
    };
    s.addEventListener('transitionend', onEnd);
    s.classList.add('out');
    setTimeout(() => {
      s.removeEventListener('transitionend', onEnd);
      finalize();
    }, 560);
  }
  function boom() {
    if (done) return;
    const add = (c, parent = st) => { const d = document.createElement('div'); d.className = c; parent.appendChild(d); return d; };
    n.animate([{ transform: n.style.transform || 'translate3d(0,0,0) scale(1)', opacity: 1, filter: 'blur(0px)' }, { transform: 'translate3d(0,0,0) scale(14)', opacity: 0, filter: 'blur(30px)' }], { duration: 520, easing: 'cubic-bezier(.1,.8,.2,1)', fill: 'forwards' });
    rg.animate([{ transform: rg.style.transform || 'translate3d(0,0,0) scale(1)', opacity: 1, filter: 'blur(0px)' }, { transform: 'translate3d(0,0,0) scale(6)', opacity: 0, filter: 'blur(16px)' }], { duration: 520, easing: 'cubic-bezier(.1,.8,.2,1)', fill: 'forwards' });
    sub.style.willChange = 'transform,opacity';
    sub.animate([{ transform: 'translate3d(0,0,0) scale(1)', opacity: 1, filter: 'blur(0px)' }, { transform: 'translate3d(0,28px,0) scale(1.6)', opacity: 0, filter: 'blur(12px)' }], { duration: 460, easing: 'cubic-bezier(.1,.8,.2,1)', fill: 'forwards' });
    [g1, g2].forEach(g => g.animate([{ opacity: g.style.opacity }, { opacity: 0 }], { duration: 200, fill: 'forwards' }));
    add('flash', s).animate([{ opacity: .7 }, { opacity: .15, offset: .25 }, { opacity: 0 }], { duration: 800, fill: 'forwards' });
    [0, 120].forEach(dl => add('shock').animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(16)', opacity: 0 }], { duration: 900, delay: dl, easing: 'ease-out', fill: 'both' }));
    s.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(-16px,10px,0)' }, { transform: 'translate3d(14px,-12px,0)' }, { transform: 'translate3d(-9px,7px,0)' }, { transform: 'translate3d(5px,-3px,0)' }, { transform: 'translate3d(0,0,0)' }], { duration: 420 });
    for (let i = 0; i < 130; i++) {
      const q = add('pt'), a = Math.random() * 6.283, d = 30 + Math.random() * 110, r = Math.random();
      q.style.width = (4 + Math.random() * 34) + 'px'; q.style.height = (2 + Math.random() * 3) + 'px';
      q.style.background = r < .4 ? '#fff' : r < .6 ? '#8fe3ff' : r < .8 ? '#c79bff' : '#ffd36b';
      q.animate([{ transform: `translate(-50%,-50%) rotate(${a}rad) translateX(2vmin)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${a}rad) translateX(${d}vmax)`, opacity: 0 }], { duration: 500 + Math.random() * 600, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
    }
    setTimeout(hide, 950);
  }
  function f(ts) {
    if (done) return;
    if (t0 === null) t0 = ts;
    const p = Math.min((ts - t0) / D, 1), cp = curve(p), sc = 1 + 1.35 * p * p, j = p > .7 ? (p - .7) * 50 : 0;
    const jx = (Math.random() - .5) * j, jy = (Math.random() - .5) * j;
    const v = val(p); n.textContent = v; g1.textContent = val(Math.max(0, p - .05)); g2.textContent = val(Math.max(0, p - .1));
    rf.style.strokeDashoffset = C * cp;
    pos(n, sc, undefined, jx, jy);
    pos(g1, sc * 1.12, .4 * p + .1, jx * 1.5, jy * 1.5);
    pos(g2, sc * 1.26, .3 * p + .05, -jx * 2, -jy * 2);
    pos(rg, 1 + .38 * p * p, undefined, jx * .45, jy * .45);
    if (p >= 1 || v === '00') { rf.style.strokeDashoffset = C; s.classList.add('hit'); boom(); } else requestAnimationFrame(f);
  }
  rf.style.strokeDashoffset = '0';
  pos(n, 1, 1, 0, 0); pos(g1, 1.12, .1, 0, 0); pos(g2, 1.26, .05, 0, 0); pos(rg, 1, 1, 0, 0);
  s.addEventListener('click', hide);
  let started = false;
  const startFrame = (ts) => {
    if (done || started) return;
    started = true;
    t0 = ts;
    s.classList.add('go');
    f(ts);
  };
  requestAnimationFrame(startFrame);
  setTimeout(() => startFrame(performance.now()), 80);
  setTimeout(hide, D + 1400);
}
