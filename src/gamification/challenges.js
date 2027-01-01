/**
 * GamificationEngine facade integrating XP, levels, ranks, streaks,
 * weekly strip, athlete card, rank modals, and summary/challenge bonus awarding.
 */
import { state } from "../core/state.js";
import { $, esc, fmtRunTot, toLocalDayKey, diffLocalDays, onc } from "../core/utils.js";
import { t, tp, modeLabel, rankNameLabel, rankMottoPool, rankMottoLabel, fmtLocaleDec, fmtLocaleNumStr } from "../data/defaults.js";
import { getSymbolSvg, getCheckBadgeHtml } from "../ui/components/icons.js";
import { syncModalScrollLock } from "../app/navigation.js";
import { triggerHaptic } from "../audio/haptics.js";
import { toast } from "../ui/components/toast.js";
import { loadHistory, loadExternalActivities } from "../workouts/workout-history.js";
import { xpForNextLevel, calcLevelInfo } from "./levels.js";
import { RANKS, RANK_BADGE_URIS, getRank, getNextRank, getRankBadgeSVG, getRankEmblemSvg, getRankBadgeUri, getRankBadgeUris, installRankImageFallback } from "./ranks.js";
import { STREAK_WINDOW_MS, MAX_FREEZES, sanitizeStreak, getStreakView } from "./streaks.js";
import { ANTI_CHEAT, MIN_WORKOUT_SEC, DAILY_CAP_SEC, computeWorkoutSeconds, isShortIntervalWorkout, computePlannedXpPreview, evaluateWorkoutCompletion } from "./xp.js";
import { showView } from "../app/navigation.js";
import { EmomShare } from "../ui/modals/achievements-modal.js";
import { bumpUnsavedBackupChanges } from "../core/storage.js";
import { heroLabel } from "../data/defaults.js";
import { stopAll } from "../timer/timer-engine.js";
import { fmt } from "../core/utils.js";
import { CHECK_MARK_SVG } from "../ui/components/icons.js";

export const GamificationEngine=(()=>{
  const STORAGE_KEY='emom-gamification-v1';
  const ANTI_CHEAT={
    minWorkoutSec:180,     // Mindestdauer: 3 Minuten (180s) tatsächliche Trainingszeit
    fullMinRatio:0.90,     // >= 90 % Sollzeit (und >= 180s) => volle XP
    partialMinRatio:0.50,  // 50 %–89 % Sollzeit (und >= 180s) => reduzierte XP
    partialXpFactor:0.50,  // Faktor für reduzierte XP bei stark verkürztem/übersprungenem Training
    dailyCapSec:3600       // Maximal 60 Minuten XP-fähige Zeit pro Tag
  };
  const MIN_WORKOUT_SEC=ANTI_CHEAT.minWorkoutSec;
  const DAILY_CAP_SEC=ANTI_CHEAT.dailyCapSec;
  const STREAK_WINDOW_MS=48*3600*1000; // 48-Stunden-Fenster (1 Ruhetag ohne Verlust)
  const MAX_FREEZES=2;

  const RANKS=[
    {idx:0,min:1,max:4,name:'Einsteiger',color:'#60a5fa'},
    {idx:1,min:5,max:9,name:'Taktgeber',color:'#d97706'},
    {idx:2,min:10,max:19,name:'Maschine',color:'#94a3b8'},
    {idx:3,min:20,max:34,name:'Unaufhaltsam',color:'#a855f7'},
    {idx:4,min:35,max:49,name:'Eisenlunge',color:'#22d3ee'},
    {idx:5,min:50,max:Infinity,name:'EMOM-Legende',color:'#f59e0b'}
  ];

  const FLAME_SVG=getSymbolSvg('flame','flame');
  const BOLT_SVG=getSymbolSvg('bolt','bolt');
  const SHIELD_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3z"/></svg>';
  const TROPHY_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4a2 2 0 0 1-2-2V5h4M18 9h2a2 2 0 0 0 2-2V5h-4"/><path d="M6 4h12v6a6 6 0 0 1-12 0V4z"/><path d="M12 16v4M8 20h8"/></svg>';

  const RANK_BADGE_URIS=[
    'assets/ranks/rank_0_einsteiger.webp?v=2',
    'assets/ranks/rank_1_taktgeber.webp',
    'assets/ranks/rank_2_maschine.webp',
    'assets/ranks/rank_3_unaufhaltsam.webp',
    'assets/ranks/rank_4_eisenlunge.webp',
    'assets/ranks/rank_5_emom_legende.webp'
  ];
  function buildRankFallbackSvg(rank,size,aura){
    const s=Math.max(18,Math.round(Number(size)||48));
    const col=(rank&&rank.color)||'#94a3b8';
    const isBeginner=Boolean(rank&&rank.idx===0);
    const glyph=isBeginner
      ?`<text x="32" y="34" text-anchor="middle" dominant-baseline="central" font-family="Georgia,'Times New Roman',serif" font-size="26" font-weight="900" fill="${esc(col)}">I</text>`
      :`<path d="M22 28l10 10 10-10" stroke="${esc(col)}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<svg class="rank-emblem${aura}" width="${s}" height="${s}" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="32,2.5 57.5,17.2 57.5,46.8 32,61.5 6.5,46.8 6.5,17.2" fill="#0d1016" stroke="var(--accent,${esc(col)})" stroke-opacity=".58" stroke-width="1.4"/><polygon points="32,6 54.5,19 54.5,45 32,58 9.5,45 9.5,19" fill="#141821" stroke="${esc(col)}" stroke-width="2.2"/><polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill="#1d222d" stroke="rgba(255,255,255,0.16)" stroke-width="1.1"/>${glyph}</svg>`;
  }
  if(typeof window!=='undefined'&&!window.__emomRankImgFallback){
    window.__emomRankImgFallback=function(img){
      if(!img)return;
      const cur=img.getAttribute('src')||'';
      if(!img.dataset.retried&&cur.startsWith('/')){
        img.dataset.retried='1';
        img.setAttribute('src',cur.slice(1));
        return;
      }
      img.onerror=null;
      const idx=Number(img.dataset.rankIdx)||0;
      const sz=Number(img.dataset.rankSize)||48;
      const r=RANKS[idx]||RANKS[0];
      const aura=img.classList.contains('rank-aura-legend')?' rank-aura-legend':'';
      const wrap=document.createElement('span');
      wrap.innerHTML=buildRankFallbackSvg(r,sz,aura);
      const svg=wrap.firstElementChild;
      if(svg&&img.parentNode){
        const parent=img.parentNode;
        if(parent.classList&&parent.classList.contains('rank-emblem-wrap')&&parent.parentNode){
          parent.parentNode.replaceChild(svg,parent);
        }else{
          parent.replaceChild(svg,img);
        }
      }
    };
  }
  function getRankBadgeSVG(rankOrIdx,size=48,scope='em',allowAura=true){
    const r=typeof rankOrIdx==='number'?(RANKS[rankOrIdx]||RANKS[0]):(rankOrIdx||RANKS[0]);
    const idx=typeof r.idx==='number'?r.idx:RANKS.findIndex(x=>x.name===r.name);
    const safeIdx=idx>=0&&idx<RANK_BADGE_URIS.length?idx:0;
    const aura=allowAura&&safeIdx===5?' rank-aura-legend':'';
    const s=Math.max(18,Math.round(Number(size)||48));
    const sz=`width="${s}" height="${s}"`;
    return `<img class="rank-emblem${aura}" ${sz} src="${RANK_BADGE_URIS[safeIdx]}" data-rank-idx="${safeIdx}" data-rank-size="${s}" alt="${esc(rankNameLabel(r))}" draggable="false" loading="eager" decoding="sync" fetchpriority="high" referrerpolicy="no-referrer" onerror="window.__emomRankImgFallback&&window.__emomRankImgFallback(this)">`;
  }

  function getRankEmblemSvg(rankOrIdx,size=48,scope='em',allowAura=true){
    return getRankBadgeSVG(rankOrIdx,size,scope,allowAura);
  }
  function getRankBadgeUri(rankOrIdx){
    const r=typeof rankOrIdx==='number'?(RANKS[rankOrIdx]||RANKS[0]):(rankOrIdx||RANKS[0]);
    const idx=typeof r.idx==='number'?r.idx:RANKS.findIndex(x=>x.name===r.name);
    const safeIdx=idx>=0&&idx<RANK_BADGE_URIS.length?idx:0;
    return RANK_BADGE_URIS[safeIdx];
  }
  let lastSummaryShareData=null;
  let activeShowcaseRankIdx=null;
  let activeShowcaseMotto='';

  const localDayKey=(ts=Date.now())=>toLocalDayKey(ts);

  function defaultState(){
    return {
      schemaVersion:1,
      updatedAt:new Date().toISOString(),
      totalXp:0,
      level:1,
      streak:{
        current:0,
        best:0,
        lastWorkoutAt:null,
        lastWorkoutDay:null,
        freezes:MAX_FREEZES,
        maxFreezes:MAX_FREEZES,
        totalWorkoutDays:0,
        activeDays:[]
      },
      daily:{
        date:localDayKey(),
        trackedSeconds:0,
        workoutsCompleted:0,
        xpEarned:0
      },
      stats:{
        totalWorkouts:0,
        totalMinutes:0,
        totalXpEarned:0
      },
      history:[]
    };
  }

  function sanitizeStreak(rawStreak,fallback){
    const s=Object.assign({},fallback);
    if(rawStreak&&typeof rawStreak==='object'){
      if(rawStreak.current!==undefined)s.current=Math.max(0,Math.round(Number(rawStreak.current)||0));
      if(rawStreak.best!==undefined)s.best=Math.max(s.current,Math.round(Number(rawStreak.best)||0));
      if(typeof rawStreak.lastWorkoutAt==='string'&&rawStreak.lastWorkoutAt)s.lastWorkoutAt=rawStreak.lastWorkoutAt;
      if(typeof rawStreak.lastWorkoutDay==='string'&&rawStreak.lastWorkoutDay)s.lastWorkoutDay=rawStreak.lastWorkoutDay;
      if(rawStreak.freezes!==undefined)s.freezes=Math.max(0,Math.min(MAX_FREEZES,Math.round(Number(rawStreak.freezes)||0)));
      s.maxFreezes=MAX_FREEZES;
      if(rawStreak.totalWorkoutDays!==undefined)s.totalWorkoutDays=Math.max(0,Math.round(Number(rawStreak.totalWorkoutDays)||0));
      if(Array.isArray(rawStreak.activeDays))s.activeDays=rawStreak.activeDays.map(x=>typeof x==='string'?x.trim():'').filter(Boolean).slice(-90);
    }
    return s;
  }

  function sanitizeDaily(rawDaily,fallback){
    const d=Object.assign({},fallback);
    if(rawDaily&&typeof rawDaily==='object'){
      if(typeof rawDaily.date==='string'&&rawDaily.date)d.date=rawDaily.date;
      if(rawDaily.trackedSeconds!==undefined)d.trackedSeconds=Math.max(0,Math.round(Number(rawDaily.trackedSeconds)||0));
      if(rawDaily.workoutsCompleted!==undefined)d.workoutsCompleted=Math.max(0,Math.round(Number(rawDaily.workoutsCompleted)||0));
      if(rawDaily.xpEarned!==undefined)d.xpEarned=Math.max(0,Math.round(Number(rawDaily.xpEarned)||0));
      if(typeof rawDaily.firstBonusAwarded==='boolean')d.firstBonusAwarded=rawDaily.firstBonusAwarded;
    }
    return d;
  }

  function sanitizeStats(rawStats,fallback){
    const st=Object.assign({},fallback);
    if(rawStats&&typeof rawStats==='object'){
      if(rawStats.totalWorkouts!==undefined)st.totalWorkouts=Math.max(0,Math.round(Number(rawStats.totalWorkouts)||0));
      if(rawStats.totalMinutes!==undefined)st.totalMinutes=Math.max(0,Math.round(Number(rawStats.totalMinutes)||0));
      if(rawStats.totalXpEarned!==undefined)st.totalXpEarned=Math.max(0,Math.round(Number(rawStats.totalXpEarned)||0));
    }
    return st;
  }

  function sanitizeGamHistory(rawHist){
    if(!Array.isArray(rawHist))return [];
    return rawHist.filter(h=>h&&typeof h==='object'&&typeof h.at==='string').slice(-30).map(h=>({
      at:h.at,
      mode:typeof h.mode==='string'?h.mode:'emom',
      durationSec:Math.max(0,Math.round(Number(h.durationSec)||0)),
      plannedSec:Math.max(0,Math.round(Number(h.plannedSec)||0)),
      xp:Math.max(0,Math.round(Number(h.xp)||0)),
      xpStatus:typeof h.xpStatus==='string'?h.xpStatus:'full',
      rounds:Math.max(0,Math.round(Number(h.rounds)||0))
    }));
  }

  function load(){
    const base=defaultState();
    try{
      const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
      if(raw&&typeof raw==='object'){
        base.totalXp=Math.max(0,Number(raw.totalXp)||0);
        base.level=Math.max(1,Number(raw.level)||1);
        base.updatedAt=typeof raw.updatedAt==='string'&&raw.updatedAt?raw.updatedAt:base.updatedAt;
        base.streak=sanitizeStreak(raw.streak,base.streak);
        base.daily=sanitizeDaily(raw.daily,base.daily);
        base.stats=sanitizeStats(raw.stats,base.stats);
        base.history=sanitizeGamHistory(raw.history);
      }
    }catch(e){}
    const today=localDayKey();
    if(base.daily.date!==today){
      base.daily={date:today,trackedSeconds:0,workoutsCompleted:0,xpEarned:0};
    }
    const lv=calcLevelInfo(base.totalXp);
    base.level=lv.level;
    return base;
  }

  function persist(state){
    state.updatedAt=new Date().toISOString();
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(e){}
  }

  function xpForNextLevel(level){
    return Math.round(150*Math.pow(level,1.35));
  }

  function calcLevelInfo(totalXp){
    let level=1,rem=Math.max(0,Math.floor(totalXp));
    while(rem>=xpForNextLevel(level)){
      rem-=xpForNextLevel(level);
      level++;
    }
    const nextXp=xpForNextLevel(level);
    const pct=Math.min(100,Math.max(0,Math.round((rem/nextXp)*100)));
    return {level,currentXp:rem,nextXp,pct,rank:getRank(level)};
  }

  function getRank(level){
    return RANKS.find(r=>level>=r.min&&level<=r.max)||RANKS[0];
  }

  function getNextRank(level){
    const cur=getRank(level);
    return RANKS[cur.idx+1]||null;
  }

  function getStreakView(state,now=Date.now()){
    const s=state.streak;
    if(!s.current||!s.lastWorkoutAt){
      return {active:0,freezes:s.freezes,status:'idle',note:t('streak.idle')};
    }
    const lastMs=new Date(s.lastWorkoutAt).getTime();
    const diffMs=Math.max(0,now-lastMs);
    if(diffMs<=STREAK_WINDOW_MS){
      const today=localDayKey(now);
      const restLeftH=Math.max(0,Math.ceil((STREAK_WINDOW_MS-diffMs)/3600000));
      const note=s.lastWorkoutDay===today
        ?t('streak.todaySafe')
        :t('streak.protected48',{h:restLeftH});
      return {active:s.current,freezes:s.freezes,status:'active',note};
    }
    const neededFreezes=Math.ceil((diffMs-STREAK_WINDOW_MS)/(24*3600000));
    if(neededFreezes<=s.freezes){
      return {
        active:s.current,
        freezes:s.freezes,
        status:'protected',
        note:tp('streak.freezeReady',neededFreezes)
      };
    }
    return {active:0,freezes:s.freezes,status:'expired',note:t('streak.expired')};
  }

  function computeWorkoutSeconds(phases,fallbackTotal){
    if(!Array.isArray(phases)||!phases.length)return fallbackTotal||0;
    const active=phases.filter(p=>p.t!=='prep').reduce((a,p)=>a+(Number(p.d)||0),0);
    return active>0?active:(fallbackTotal||0);
  }

  function isShortIntervalWorkout(mode,config){
    if(mode==='emom')return (config.emom&&config.emom.iv<60);
    if(mode==='tab')return (config.tab&&config.tab.w<60);
    return false;
  }

  function computePlannedXpPreview({mode,phases,totalSec,config,state}){
    const plannedSec=computeWorkoutSeconds(phases,totalSec);
    const isRestOnly=mode==='rest';
    const meetsMinDuration=!isRestOnly&&plannedSec>=ANTI_CHEAT.minWorkoutSec;
    let baseXp=0,completionBonus=0,firstOfDayBonus=0,totalEarned=0;
    let eligibleSec=0,capReached=false,intensityMultiplier=1;

    if(meetsMinDuration){
      const remainingCapSec=Math.max(0,ANTI_CHEAT.dailyCapSec-state.daily.trackedSeconds);
      eligibleSec=Math.min(plannedSec,remainingCapSec);
      capReached=remainingCapSec===0||eligibleSec<plannedSec;
      if(eligibleSec>0){
        intensityMultiplier=isShortIntervalWorkout(mode,config)?1.2:1.0;
        baseXp=Math.round((eligibleSec/60)*10*intensityMultiplier);
        const firstBonusUsed=Boolean(state.daily.firstBonusAwarded)||(state.daily.workoutsCompleted>0);
        completionBonus=50;
        firstOfDayBonus=firstBonusUsed?0:50;
        totalEarned=baseXp+completionBonus+firstOfDayBonus;
      }
    }
    return {
      workoutSec:plannedSec,
      plannedSec,
      actualSec:plannedSec,
      isRestOnly,
      meetsMinDuration,
      eligibleSec,
      capReached,
      intensityMultiplier,
      baseXp,
      completionBonus,
      firstOfDayBonus,
      totalEarned
    };
  }

  function evaluateWorkoutCompletion({mode,phases,totalSec,actualSec,skipCount,skippedSec,config,state}){
    const plannedSec=computeWorkoutSeconds(phases,totalSec);
    const realSec=(actualSec!==undefined&&actualSec!==null)
      ?Math.max(0,Math.min(plannedSec||0,Math.round(Number(actualSec)||0)))
      :plannedSec;
    const isRestOnly=mode==='rest';
    const completionRatio=plannedSec>0?Math.min(1,realSec/plannedSec):0;
    let xpStatus='full',xpReason='';
    let meetsMinDuration=false;
    let baseXp=0,completionBonus=0,firstOfDayBonus=0,totalEarned=0;
    let eligibleSec=0,capReached=false,intensityMultiplier=1;

    if(isRestOnly){
      xpStatus='rest_only';
    }else if(realSec<ANTI_CHEAT.minWorkoutSec){
      xpStatus='too_short';
      xpReason=t('gam.sumAntiCheatZero');
    }else if(completionRatio<ANTI_CHEAT.partialMinRatio){
      xpStatus='incomplete_zero';
      xpReason=t('gam.sumAntiCheatZero');
    }else{
      meetsMinDuration=true;
      const isFull=completionRatio>=ANTI_CHEAT.fullMinRatio;
      xpStatus=isFull?'full':'reduced';
      xpReason=isFull?'':t('gam.sumReasonIncomplete');
      const remainingCapSec=Math.max(0,ANTI_CHEAT.dailyCapSec-state.daily.trackedSeconds);
      eligibleSec=Math.min(realSec,remainingCapSec);
      capReached=remainingCapSec===0||eligibleSec<realSec;
      if(eligibleSec>0){
        intensityMultiplier=isShortIntervalWorkout(mode,config)?1.2:1.0;
        const rawBase=Math.round((eligibleSec/60)*10*intensityMultiplier);
        if(isFull){
          baseXp=rawBase;
          const firstBonusUsed=Boolean(state.daily.firstBonusAwarded)||(state.daily.workoutsCompleted>0);
          completionBonus=50;
          firstOfDayBonus=firstBonusUsed?0:50;
          totalEarned=baseXp+completionBonus+firstOfDayBonus;
        }else{
          baseXp=Math.round(rawBase*ANTI_CHEAT.partialXpFactor);
          completionBonus=0;
          firstOfDayBonus=0;
          totalEarned=baseXp;
        }
      }
    }
    return {
      workoutSec:realSec,
      plannedSec,
      actualSec:realSec,
      completionRatio,
      skipCount:Math.max(0,Number(skipCount)||0),
      skippedSec:Math.max(0,Math.round(Number(skippedSec)||0)),
      isRestOnly,
      meetsMinDuration,
      xpStatus,
      xpReason,
      eligibleSec,
      capReached,
      intensityMultiplier,
      baseXp,
      completionBonus,
      firstOfDayBonus,
      totalEarned
    };
  }

  function estimateWorkoutXp({mode,phases,totalSec,config}){
    const state=load();
    return computePlannedXpPreview({mode,phases,totalSec,config,state});
  }

  function recordCompletedWorkout({mode,phases,totalSec,actualSec,skipCount,skippedSec,config,rounds}){
    const now=Date.now();
    const today=localDayKey(now);
    const state=load();
    const prevLevelInfo=calcLevelInfo(state.totalXp);

    const xp=evaluateWorkoutCompletion({mode,phases,totalSec,actualSec,skipCount,skippedSec,config,state});
    const {
      workoutSec,
      plannedSec,
      completionRatio,
      isRestOnly,
      meetsMinDuration,
      xpStatus,
      xpReason,
      eligibleSec,
      capReached,
      intensityMultiplier,
      baseXp,
      completionBonus,
      firstOfDayBonus,
      totalEarned
    }=xp;
    let freezesUsed=0,freezeEarned=false,streakReset=false,streakStatusNote='';

    if(meetsMinDuration){
      if(eligibleSec>0){
        state.daily.trackedSeconds+=eligibleSec;
        state.daily.xpEarned+=totalEarned;
      }

      if(xpStatus==='full'){
        state.daily.workoutsCompleted+=1;
        if(firstOfDayBonus>0)state.daily.firstBonusAwarded=true;
      }
      state.totalXp+=totalEarned;
      state.stats.totalWorkouts+=1;
      state.stats.totalMinutes+=Math.round(workoutSec/60);
      state.stats.totalXpEarned+=totalEarned;

      // 48h-Streak-Logik mit Streak-Freeze
      const st=state.streak;
      if(!st.lastWorkoutAt||!st.lastWorkoutDay){
        st.current=1;
        st.totalWorkoutDays=1;
        st.lastWorkoutAt=new Date(now).toISOString();
        st.lastWorkoutDay=today;
        streakStatusNote=t('streak.firstDay');
      }else if(st.lastWorkoutDay===today){
        st.lastWorkoutAt=new Date(now).toISOString();
        streakStatusNote=t('streak.sameDay');
      }else{
        const diffMs=Math.max(0,now-new Date(st.lastWorkoutAt).getTime());
        if(diffMs<=STREAK_WINDOW_MS){
          st.current+=1;
          streakStatusNote=t('streak.increased');
        }else{
          const neededFreezes=Math.ceil((diffMs-STREAK_WINDOW_MS)/(24*3600000));
          if(neededFreezes<=st.freezes){
            st.freezes-=neededFreezes;
            st.current+=1;
            freezesUsed=neededFreezes;
            streakStatusNote=tp('streak.saved',neededFreezes);
          }else{
            st.current=1;
            streakReset=true;
            streakStatusNote=t('streak.restarted');
          }
        }
        st.lastWorkoutAt=new Date(now).toISOString();
        st.lastWorkoutDay=today;
        st.totalWorkoutDays=(st.totalWorkoutDays||0)+1;
        if(st.totalWorkoutDays%7===0&&st.freezes<MAX_FREEZES){
          st.freezes=Math.min(MAX_FREEZES,st.freezes+1);
          freezeEarned=true;
          streakStatusNote+=t('streak.freezeEarned');
        }
      }

      if(!st.activeDays.includes(today)){
        st.activeDays.push(today);
        if(st.activeDays.length>90)st.activeDays=st.activeDays.slice(-90);
      }
      if(st.current>(st.best||0))st.best=st.current;

      state.history.push({
        at:new Date(now).toISOString(),
        mode,
        durationSec:workoutSec,
        plannedSec,
        xp:totalEarned,
        xpStatus,
        rounds:rounds||0
      });
      if(state.history.length>30)state.history=state.history.slice(-30);
    }else if(isRestOnly){
      streakStatusNote=t('streak.restOnly');
    }else if(xpStatus==='incomplete_zero'){
      streakStatusNote=t('streak.incompleteZero');
    }else{
      streakStatusNote=t('streak.tooShort');
    }

    const nextLevelInfo=calcLevelInfo(state.totalXp);
    state.level=nextLevelInfo.level;
    persist(state);
    if(meetsMinDuration&&typeof bumpUnsavedBackupChanges==='function')bumpUnsavedBackupChanges(1);

    return {
      mode,
      workoutSec,
      plannedSec,
      actualSec:workoutSec,
      completionRatio,
      skipCount:xp.skipCount,
      skippedSec:xp.skippedSec,
      isRestOnly,
      meetsMinDuration,
      xpStatus,
      xpReason,
      eligibleSec,
      capReached,
      intensityMultiplier,
      baseXp,
      completionBonus,
      firstOfDayBonus,
      totalEarned,
      prevLevelInfo,
      nextLevelInfo,
      leveledUp:nextLevelInfo.level>prevLevelInfo.level,
      rankUp:nextLevelInfo.rank.name!==prevLevelInfo.rank.name,
      streak:getStreakView(state,now),
      freezesUsed,
      freezeEarned,
      streakReset,
      streakStatusNote
    };
  }

  function renderStatusBar(){
    const el=$('#gam-bar');
    if(!el)return;
    const state=load();
    const lv=calcLevelInfo(state.totalXp);
    const sv=getStreakView(state);
    const rank=lv.rank;
    const rankDisp=rankNameLabel(rank);
    const wantSrc=getRankBadgeUri(rank.idx);
    const prevImg=el.querySelector('.gam-rank-ico img');
    const keepImg=(prevImg&&prevImg.getAttribute('src')===wantSrc&&prevImg.complete&&prevImg.naturalWidth>0)?prevImg:null;
    el.setAttribute('aria-label',heroLabel('statusAria','train.statusAria'));
    el.style.removeProperty('--rank-c');
    el.innerHTML=`
      <button type="button" class="gam-bar-center" data-rankmodal="1" aria-label="${esc(heroLabel('ranksAria','gam.ranksAria'))}">
        <span class="gam-rank-ico">${keepImg?'':getRankBadgeSVG(rank.idx,82,'bar',false)}</span>
      </button>
      <div class="gam-bar-body">
        <div class="gam-bar-top">
          <button type="button" class="gam-bar-right" data-rankmodal="1" aria-label="${esc(heroLabel('levelAria','gam.levelAria'))}">
            <span class="gam-rank-meta">
              <span class="gam-lvl"><span class="gam-lvl-long">${esc(heroLabel('level','gam.level'))}</span><span class="gam-lvl-short">${esc(heroLabel('lvShort','gam.lvShort'))}</span> ${lv.level}</span>
              <span class="gam-rank-badge"><i class="gam-rank-dot"></i>${esc(rankDisp)}</span>
            </span>
          </button>
          <div class="gam-bar-left">
            <span class="gam-streak-pill ${sv.status}" title="${esc(sv.note)}">
              ${FLAME_SVG}
              <span>${sv.active}</span>
            </span>
            <span class="gam-freeze-pill" title="${esc(heroLabel('freezeTitle','gam.freezeTitle'))}">
              ${SHIELD_SVG}
              <span>${sv.freezes}</span>
            </span>
          </div>
        </div>
        <div class="gam-xp-row">
          <div class="gam-xp-track" aria-label="${esc(heroLabel('xpProgress','gam.xpProgress'))}">
            <div class="gam-xp-fill" style="width:${lv.pct}%"></div>
          </div>
          <span class="gam-xp-txt">${BOLT_SVG}<span>${lv.currentXp}\u00a0/\u00a0${lv.nextXp}\u00a0XP</span></span>
        </div>
      </div>`;
    if(keepImg){
      const slot=el.querySelector('.gam-rank-ico');
      if(slot){keepImg.setAttribute('alt',rankDisp);slot.appendChild(keepImg);}
    }
  }

  function getTrainedDaySet(state){
    const set=new Set();
    if(state&&state.streak&&Array.isArray(state.streak.activeDays)){
      state.streak.activeDays.forEach(k=>{const dk=localDayKey(k);if(dk)set.add(dk);});
    }
    if(state&&state.streak&&state.streak.lastWorkoutDay){
      const dk=localDayKey(state.streak.lastWorkoutDay);
      if(dk)set.add(dk);
    }
    if(state&&Array.isArray(state.history)){
      state.history.forEach(h=>{if(h&&h.at){const dk=localDayKey(h.at);if(dk)set.add(dk);}});
    }
    if(typeof loadHistory==='function'){
      loadHistory().forEach(h=>{if(h&&h.dateISO){const dk=localDayKey(h.dateISO);if(dk)set.add(dk);}});
    }
    if(typeof loadExternalActivities==='function'){
      loadExternalActivities().forEach(x=>{if(x&&x.date){const dk=localDayKey(x.date);if(dk)set.add(dk);}});
    }
    return set;
  }

  function renderWeekStrip(state,now=Date.now()){
    const d=new Date(now);
    const dayIdx=(d.getDay()+6)%7;
    const mon=new Date(d.getFullYear(),d.getMonth(),d.getDate()-dayIdx);
    const lbls=t('cal.weekLetters',undefined,'M,D,M,D,F,S,S').split(',');
    const wkNames=t('cal.weekdaysMonFirst',undefined,'Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag,Sonntag').split(',');
    const trained=getTrainedDaySet(state);
    const todayKey=localDayKey(now);
    const chk=CHECK_MARK_SVG;
    return `<div class="ath-week" aria-label="${esc(t('gam.weekAria'))}">${lbls.map((lbl,i)=>{
      const cur=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i);
      const key=localDayKey(cur.getTime());
      const isDone=trained.has(key);
      const isToday=key===todayKey;
      const isFuture=i>dayIdx;
      const cls=[isDone?'done':'',isToday?'today':'',isFuture&&!isDone?'future':''].filter(Boolean).join(' ');
      const stateTxt=isDone?t('gam.dayDone'):(isToday?t('gam.dayToday'):t('gam.dayOpen'));
      return `<div class="ath-day ${cls}" title="${wkNames[i]||''}: ${stateTxt}">
        <span class="ath-day-lbl">${lbl}</span>
        <span class="ath-day-dot">${isDone?chk:''}</span>
      </div>`;
    }).join('')}</div>`;
  }

  function renderAthleteCard(){
    const el=$('#gam-athlete');
    if(!el)return;
    const state=load();
    const lv=calcLevelInfo(state.totalXp);
    const sv=getStreakView(state);
    const rankObj=(lv&&lv.rank)?lv.rank:RANKS[0];
    const rankDisp=rankNameLabel(rankObj);
    const rankColor=(rankObj&&rankObj.color)?rankObj.color:'';
    const nextRank=getNextRank(lv.level);
    const nextRankDisp=nextRank?rankNameLabel(nextRank):'';
    const lvDiff=nextRank?Math.max(1,nextRank.min-lv.level):0;
    const hintHtml=nextRank
      ?esc(t('gam.nextRank',{n:lvDiff,rank:nextRankDisp})).replace(esc(nextRankDisp),`<b>${esc(nextRankDisp)}</b>`)
      :`<b>${esc(t('gam.allRanks'))}</b>`;
    const streakTxt=t('gam.streak',{days:tp('unit.day',sv.active)});
    const shields=[0,1].map(i=>`<span class="ath-fr ${i<sv.freezes?'on':''}" title="${esc(t('streak.freezeLabel'))}">${SHIELD_SVG}</span>`).join('');
    const weekHtml=renderWeekStrip(state);
    if(rankColor){
      el.dataset.rank=String(rankObj.idx);
      el.style.setProperty('--rank-c',rankColor);
    }else{
      delete el.dataset.rank;
      el.style.removeProperty('--rank-c');
    }
    const wantSrc=getRankBadgeUri(rankObj.idx);
    const prevImg=el.querySelector('.ath-emblem img');
    const keepImg=(prevImg&&prevImg.getAttribute('src')===wantSrc&&prevImg.complete&&prevImg.naturalWidth>0)?prevImg:null;
    el.innerHTML=`
      <button type="button" class="ath-card" data-rankmodal="1" aria-label="${esc(rankDisp)}, ${esc(t('gam.level'))} ${lv.level}, ${esc(streakTxt)}">
        <div class="ath-main">
          <div class="ath-emblem">${keepImg?'':getRankBadgeSVG(rankObj.idx,92,'ath')}</div>
          <div class="ath-mid">
            <div class="ath-top">
              <span class="ath-rank">${esc(rankDisp)}</span>
              <span class="ath-lvl">${esc(t('gam.level'))} ${lv.level}</span>
            </div>
            <div class="ath-bar" aria-label="${esc(t('gam.xpProgress'))}">
              <div class="ath-bar-fill" style="width:${lv.pct}%"></div>
            </div>
            <div class="ath-sub">
              <span class="ath-xp-val">${BOLT_SVG}<span>${lv.currentXp}\u00a0/\u00a0${lv.nextXp}\u00a0XP</span></span>
              <span>${lv.pct}%</span>
            </div>
          </div>
        </div>
        <div class="ath-foot">
          ${weekHtml}
          <div class="ath-foot-meta">
            <div class="ath-foot-l">
              <span class="ath-streak ${sv.status}" title="${esc(sv.note)}">
                ${FLAME_SVG}
                <span>${streakTxt}</span>
              </span>
              <div class="ath-freezes" title="${esc(t('gam.freezeShort'))}">${shields}</div>
            </div>
            <span class="ath-foot-r"><span class="ath-foot-r-txt">${hintHtml}</span><span class="ath-foot-chev" aria-hidden="true">›</span></span>
          </div>
        </div>
      </button>`;
    if(keepImg){
      const slot=el.querySelector('.ath-emblem');
      if(slot){keepImg.setAttribute('alt',rankDisp);slot.appendChild(keepImg);}
    }
  }

  function openRankModal(){
    const modal=$('#rank-modal');
    const sheet=$('#rank-msheet');
    if(!modal||!sheet)return;
    const state=load();
    const lv=calcLevelInfo(state.totalXp);
    const curRank=lv.rank;
    const curRankDisp=rankNameLabel(curRank);
    sheet.style.setProperty('--rank-c',curRank.color);

    const listHtml=RANKS.map(r=>{
      const rDisp=rankNameLabel(r);
      const isCur=r.idx===curRank.idx;
      const isUnlocked=lv.level>=r.min;
      const cls=isCur?'current':(isUnlocked?'unlocked':'locked');
      const rangeTxt=r.max===Infinity?`${t('gam.level')} ${r.min}+`:`${t('gam.level')} ${r.min}–${r.max}`;
      const tagInner=isCur
        ?`${getCheckBadgeHtml('is-on-current')}<span>${esc(t('common.current'))}</span>`
        :(isUnlocked?`${getCheckBadgeHtml('is-rank')}<span>${esc(t('common.reached'))}</span>`:`<span>${esc(t('gam.fromLv',{lv:r.min}))}</span>`);
      const innerHtml=`
        <div class="rank-gal-emblem">${getRankBadgeSVG(r.idx,58,'gal',isUnlocked)}</div>
        <span class="rank-gal-sep" aria-hidden="true"></span>
        <div class="rank-gal-info">
          <div class="rank-gal-name">${esc(rDisp)}</div>
          <div class="rank-gal-req">${rangeTxt}</div>
        </div>
        <span class="rank-gal-tag">${tagInner}</span>
        ${isUnlocked?'<span class="rank-gal-chev" aria-hidden="true">›</span>':''}`;
      if(!isUnlocked){
        return `<div class="rank-gal-item locked" aria-disabled="true" style="--rc:${r.color};--rc-on:${onc(r.color)}">${innerHtml}</div>`;
      }
      return `<button type="button" class="rank-gal-item ${cls}" data-rank-idx="${r.idx}" style="--rc:${r.color};--rc-on:${onc(r.color)}" aria-label="${esc(t('share.rankShowcaseAria',{rank:rDisp},`${rDisp} – ${t('share.rankShowcaseTitle',undefined,'Crest Showcase')}`))}">${innerHtml}</button>`;
    }).join('');

    sheet.innerHTML=`
      <div class="rank-gal-head">
        <div>
          <h2 id="rank-mtitle">${esc(t('gam.ranksTitle'))}</h2>
          <div class="rank-gal-sub">${esc(t('gam.ranksSub',{lv:lv.level,rank:curRankDisp}))}</div>
        </div>
        <button type="button" class="rank-gal-x" id="rank-mclose" aria-label="${esc(t('common.close'))}">✕</button>
      </div>
      <div class="rank-gal-list">${listHtml}</div>`;
    modal.hidden=false;
    syncModalScrollLock();
    triggerHaptic('tick');
  }

  function closeRankModal(){
    const modal=$('#rank-modal');
    if(modal&&!modal.hidden){modal.hidden=true;syncModalScrollLock();triggerHaptic('medium');}
  }

  function openRankShowcaseModal(rankIdx){
    const modal=$('#rank-show-modal');
    const sheet=$('#rank-show-sheet');
    if(!modal||!sheet)return;
    const resolvedIdx=(rankIdx===undefined||rankIdx===null)?(activeShowcaseRankIdx!=null?activeShowcaseRankIdx:0):Number(rankIdx);
    const r=RANKS.find(x=>x.idx===resolvedIdx)||RANKS[0];
    const state=load();
    const lv=calcLevelInfo(state.totalXp);
    const isCur=r.idx===lv.rank.idx;
    const isUnlocked=lv.level>=r.min;
    if(!isUnlocked)return;
    const rDisp=rankNameLabel(r);
    const motto=rankMottoLabel(r.idx,activeShowcaseMotto);
    const rangeTxt=r.max===Infinity?`${t('gam.level')} ${r.min}+`:`${t('gam.level')} ${r.min}–${r.max}`;
    const statusTxt=isCur?t('common.current',undefined,'Aktuell'):t('common.reached',undefined,'Erreicht');
    activeShowcaseRankIdx=r.idx;
    activeShowcaseMotto=motto;
    sheet.style.setProperty('--rc',r.color);

    const shareIco='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';
    sheet.innerHTML=`
      <div class="bs-handle" aria-hidden="true"></div>
      <div class="rank-gal-head">
        <div>
          <div class="rank-gal-sub" style="margin-top:0">${esc(t('share.rankShowcaseTitle',undefined,'Wappen-Ansicht'))}</div>
        </div>
        <div class="rank-gal-actions">
          <button type="button" class="head-icon-btn" id="rank-show-share" aria-label="${esc(t('share.action',undefined,'Teilen'))}">${shareIco}</button>
          <button type="button" class="rank-gal-x" id="rank-show-close" aria-label="${esc(t('common.close'))}">✕</button>
        </div>
      </div>
      <div class="rank-show-motto">${esc(motto)}</div>
      <div class="rank-show-stage" style="--rc:${r.color}">
        ${getRankBadgeSVG(r.idx,250,'show',false)}
      </div>
      <div class="rank-show-meta">
        <div class="rank-show-kicker">${esc(statusTxt)}</div>
        <h2 class="rank-show-name" id="rank-show-title">${esc(rDisp)}</h2>
        <div class="rank-show-sub">${esc(rangeTxt)}</div>
      </div>
      <button type="button" class="rank-show-cta" id="rank-show-share-cta" style="--rc:${r.color}">${shareIco}<span>${esc(t('share.action',undefined,'Teilen'))}</span></button>
      <div class="emom-logo-lockup" aria-label="EMOM Pro"><span class="emom-logo-main">EMOM</span><span class="pro-badge">PRO</span></div>`;
    modal.hidden=false;
    syncModalScrollLock();
    triggerHaptic('tick');
  }

  function closeRankShowcaseModal(){
    const modal=$('#rank-show-modal');
    if(modal&&!modal.hidden){modal.hidden=true;syncModalScrollLock();triggerHaptic('medium');}
  }

  function getActiveShowcaseRankShareData(){
    const idx=activeShowcaseRankIdx!=null?activeShowcaseRankIdx:0;
    const r=RANKS.find(x=>x.idx===Number(idx))||RANKS[0];
    const state=load();
    const lv=calcLevelInfo(state.totalXp);
    const isCur=r.idx===lv.rank.idx;
    const isUnlocked=lv.level>=r.min;
    const rDisp=rankNameLabel(r);
    const pool=rankMottoPool(r.idx);
    const motto=(activeShowcaseMotto&&pool.includes(activeShowcaseMotto))?activeShowcaseMotto:rankMottoLabel(r.idx);
    activeShowcaseMotto=motto;
    const rangeTxt=r.max===Infinity?`${t('gam.level')} ${r.min}+`:`${t('gam.level')} ${r.min}–${r.max}`;
    const statusTxt=isCur?t('common.current',undefined,'Aktuell'):(isUnlocked?t('common.reached',undefined,'Erreicht'):t('gam.fromLv',{lv:r.min},`Ab Lv. ${r.min}`));
    return {
      kind:'rank-status',
      rankIdx:r.idx,
      rankName:rDisp,
      rankColor:r.color,
      motto,
      levelRange:rangeTxt,
      statusLabel:statusTxt,
      unlocked:isUnlocked,
      badgeUri:getRankBadgeUri(r.idx),
      fileName:`emom-pro-rank-${r.idx}.png`,
      shareText:t('share.shareRankText',{rank:rDisp,range:rangeTxt},`${rDisp} · ${rangeTxt} – EMOM Pro`)
    };
  }

  function openSummaryModal(res){
    const modal=$('#gam-modal');
    const sheet=$('#gam-msheet');
    if(!modal||!sheet)return;

    const lv=res.nextLevelInfo;
    const prev=res.prevLevelInfo;
    const rank=lv.rank;
    const rankDisp=rankNameLabel(rank);
    sheet.style.setProperty('--rank-c',rank.color);

    let breakdownHtml='';
    let statusBadgeHtml='';
    const pctDone=res.plannedSec>0?Math.round((res.completionRatio||0)*100):0;
    if(res.isRestOnly){
      breakdownHtml=`<div class="gam-warn">${esc(t('gam.sumRestOnly'))}</div>`;
    }else if(res.xpStatus==='too_short'){
      statusBadgeHtml=`<div class="gam-anticheat warn">${esc(t('gam.sumAntiCheatZero'))}</div>`;
      breakdownHtml=`<div class="gam-warn">${t('gam.sumTooShortWarn',{act:esc(fmt(res.workoutSec)),plan:esc(fmt(res.plannedSec))})}</div>`;
    }else if(res.xpStatus==='incomplete_zero'){
      statusBadgeHtml=`<div class="gam-anticheat warn">${esc(t('gam.sumAntiCheatZero'))}</div>`;
      breakdownHtml=`<div class="gam-warn">${t('gam.sumIncompleteWarn',{act:esc(fmt(res.workoutSec)),plan:esc(fmt(res.plannedSec)),pct:pctDone})}</div>`;
    }else if(res.totalEarned===0&&res.capReached){
      breakdownHtml=`<div class="gam-warn">${t('gam.sumCapZeroWarn')}</div>`;
    }else if(res.xpStatus==='reduced'){
      statusBadgeHtml=`<div class="gam-anticheat partial">${esc(t('gam.sumAntiCheatPartial'))}</div>`;
      const mins=fmtLocaleNumStr((res.eligibleSec/60).toFixed(1).replace('.0',''));
      const multNote=res.intensityMultiplier>1?t('gam.sumMultReducedBoost',{m:mins}):t('gam.sumMultReduced',{m:mins});
      breakdownHtml=`
        <div class="gam-row pos"><span>${esc(t('gam.sumReducedBase'))} <small>(${esc(multNote)})</small></span><b>+${res.baseXp}\u00a0XP</b></div>
        <div class="gam-warn">${esc(t('gam.sumReducedWarn',{pct:pctDone,act:fmt(res.workoutSec),plan:fmt(res.plannedSec)}))}</div>
        ${res.capReached?`<div class="gam-warn">${esc(t('gam.sumCapWarn'))}</div>`:''}
        <div class="gam-row tot"><span>${esc(t('gam.sumTotal'))}</span><b class="gam-row-xp">${BOLT_SVG}<span>+${res.totalEarned}\u00a0XP</span></b></div>`;
    }else{
      const mins=fmtLocaleNumStr((res.eligibleSec/60).toFixed(1).replace('.0',''));
      const multNote=res.intensityMultiplier>1?t('gam.sumMultBoost',{m:mins}):t('gam.sumMultBase',{m:mins});
      breakdownHtml=`
        <div class="gam-row pos"><span>${esc(t('gam.sumBase'))} <small>(${esc(multNote)})</small></span><b>+${res.baseXp}\u00a0XP</b></div>
        <div class="gam-row pos"><span>${esc(t('gam.sumFinishBonus'))}</span><b>+${res.completionBonus}\u00a0XP</b></div>
        ${res.firstOfDayBonus?`<div class="gam-row pos"><span>${esc(t('gam.sumFirstBonus'))} <small>${esc(t('gam.sumFirstSub'))}</small></span><b>+${res.firstOfDayBonus}\u00a0XP</b></div>`:''}
        ${res.capReached?`<div class="gam-warn">${esc(t('gam.sumCapWarn'))}</div>`:''}
        <div class="gam-row tot"><span>${esc(t('gam.sumTotal'))}</span><b class="gam-row-xp">${BOLT_SVG}<span>+${res.totalEarned}\u00a0XP</span></b></div>`;
    }

    const shields=[0,1].map(i=>`<span class="gam-sh ${i<res.streak.freezes?'on':''}" aria-label="${esc(t('streak.freezeLabel'))}">${SHIELD_SVG}</span>`).join('');
    const startPct=res.leveledUp?0:prev.pct;
    const showBadgeHead=res.rankUp||res.leveledUp;
    const headIco=showBadgeHead
      ?`<div class="gam-mico rankup">${getRankBadgeSVG(rank.idx,96,'mod',false)}</div>`
      :`<div class="gam-mico">${TROPHY_SVG}</div>`;
    const headTitle=(res.xpStatus==='too_short'||res.xpStatus==='incomplete_zero')
      ?t('gam.sumIncomplete')
      :(res.xpStatus==='reduced'
        ?t('gam.sumPartial')
        :(res.rankUp?t('gam.sumRankUp'):(res.leveledUp?t('gam.sumLevelUp'):t('gam.sumDone'))));
    const subDur=(res.plannedSec&&res.workoutSec!==res.plannedSec)
      ?`${modeLabel(res.mode)||''} · ${t('gam.sumActPlan',{act:fmt(res.workoutSec),plan:fmt(res.plannedSec)})}`
      :`${modeLabel(res.mode)||''} · ${fmt(res.workoutSec)} ${t('common.min')}`;

    const shareKicker=res.rankUp
      ?t('share.summaryRankUpKicker',undefined,'Rangaufstieg')
      :(res.leveledUp
        ?t('share.summaryLevelUpKicker',undefined,'Levelaufstieg')
        :t('share.summaryKicker',undefined,'Training abgeschlossen'));
    lastSummaryShareData={
      kind:'summary',
      kicker:shareKicker,
      title:headTitle,
      subtitle:subDur,
      accent:rank.color,
      badgeUri:getRankBadgeUri(rank.idx),
      rankName:rankDisp,
      level:lv.level,
      xpEarned:Number(res.totalEarned)||0,
      streakDays:Number(res.streak&&res.streak.active)||0,
      fileName:'emom-pro-summary.png',
      shareText:t('share.shareSummaryText',{title:headTitle,sub:subDur,xp:`+${Number(res.totalEarned)||0}`,lv:lv.level,rank:rankDisp},`${headTitle} · ${subDur} · +${Number(res.totalEarned)||0} XP · Level ${lv.level} (${rankDisp}) – EMOM Pro`)
    };

    const shareIconSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';

    sheet.innerHTML=`
      <div class="gam-mhead">
        <button type="button" class="head-icon-btn gam-share-top" id="gam-mshare" aria-label="${esc(t('share.action',undefined,'Teilen'))}" title="${esc(t('share.action',undefined,'Teilen'))}">${shareIconSvg}</button>
        ${headIco}
        <h2 class="gam-mtitle" id="gam-mtitle">${esc(headTitle)}</h2>
        <div class="gam-msub">${esc(subDur)}</div>
        ${statusBadgeHtml}
        ${res.rankUp?`<div class="gam-rankup">${esc(t('gam.sumNewRankBanner',{rank:rankDisp.toUpperCase()}))}</div>`:''}
        ${res.leveledUp?`<div class="gam-lvlup">★ ${esc(t('gam.sumLvlUpBanner',{from:prev.level,to:lv.level}))} ★</div>`:''}
      </div>

      <div class="gam-card">${breakdownHtml}</div>

      <div class="gam-card">
        <div class="gam-prog-head">
          <span class="gam-lvl">${esc(t('gam.level'))} ${lv.level}</span>
          <span class="gam-prog-rank">${getRankBadgeSVG(rank.idx,24,'modb',false)}<span class="gam-rank-badge"><i class="gam-rank-dot"></i>${esc(rankDisp)}</span></span>
        </div>
        <div class="gam-prog-track"><div class="gam-prog-fill" id="gam-mfill" style="width:${startPct}%"></div></div>
        <div class="gam-prog-foot">
          <span class="gam-prog-xp">${BOLT_SVG}<span>${lv.currentXp}\u00a0/\u00a0${lv.nextXp}\u00a0XP</span></span>
          <span>${esc(t('gam.sumNextLv',{xp:Math.max(0,lv.nextXp-lv.currentXp),lv:lv.level+1}))}</span>
        </div>
      </div>

      <div class="gam-card">
        <div class="gam-streak-box">
          <div class="gam-streak-l">
            <div class="gam-flame${res.streak.active>0?'':' idle'}">${FLAME_SVG}</div>
            <div>
              <div class="gam-smain">${esc(t('gam.streak',{days:tp('unit.day',res.streak.active)}))}</div>
              <div class="gam-ssub">${esc(res.streakStatusNote||res.streak.note)}</div>
            </div>
          </div>
          <div class="gam-shields" title="${esc(t('gam.freezeShort'))}">${shields}</div>
        </div>
      </div>

      <button type="button" class="gam-btn" id="gam-mclose">${esc(t('common.close'))}</button>`;

    modal.hidden=false;
    requestAnimationFrame(()=>{
      requestAnimationFrame(()=>{
        const fill=$('#gam-mfill');
        if(fill)fill.style.width=lv.pct+'%';
      });
    });
  }

  function closeSummaryModal(){
    const modal=$('#gam-modal');
    const wasOpen=Boolean(modal&&!modal.hidden);
    if(modal)modal.hidden=true;
    if(wasOpen||state.finished||($('#run')&&!$('#run').hidden)){
      if(typeof stopAll==='function')stopAll();
      if(typeof showView==='function')showView('train');
    }
  }

  function exportState(){
    const st=load();
    return {
      xp:Math.max(0,Math.round(Number(st.totalXp)||0)),
      streak:Math.max(0,Math.round(Number(st.streak.current)||0)),
      bestStreak:Math.max(0,Math.round(Number(st.streak.best)||0)),
      lastWorkoutDate:st.streak.lastWorkoutAt||st.streak.lastWorkoutDay||null,
      lastWorkoutDay:st.streak.lastWorkoutDay||null,
      freezes:Math.max(0,Math.min(MAX_FREEZES,Math.round(Number(st.streak.freezes)||0))),
      totalWorkoutDays:Math.max(0,Math.round(Number(st.streak.totalWorkoutDays)||0)),
      activeDays:Array.isArray(st.streak.activeDays)?st.streak.activeDays.map(String).filter(Boolean):[],
      stats:sanitizeStats(st.stats,defaultState().stats),
      daily:sanitizeDaily(st.daily,defaultState().daily)
    };
  }

  function importState(gamObj,historyList){
    const st=load();
    const hasGam=gamObj&&typeof gamObj==='object';
    const hist=Array.isArray(historyList)?historyList:[];
    if(hasGam){
      const rawXp=gamObj.xp!==undefined?gamObj.xp:gamObj.totalXp;
      if(rawXp!==undefined)st.totalXp=Math.max(0,Math.round(Number(rawXp)||0));
      const rawStreak=typeof gamObj.streak==='object'&&gamObj.streak!==null?gamObj.streak.current:gamObj.streak;
      if(rawStreak!==undefined)st.streak.current=Math.max(0,Math.round(Number(rawStreak)||0));
      const rawBest=gamObj.bestStreak!==undefined?gamObj.bestStreak:(typeof gamObj.streak==='object'&&gamObj.streak!==null?gamObj.streak.best:undefined);
      st.streak.best=Math.max(st.streak.current,Math.round(Number(rawBest!==undefined?rawBest:st.streak.best)||0));
      const rawDate=gamObj.lastWorkoutDate||gamObj.lastWorkoutAt||(typeof gamObj.streak==='object'&&gamObj.streak!==null?(gamObj.streak.lastWorkoutAt||gamObj.streak.lastWorkoutDay):null);
      if(rawDate){
        const parsed=/^\d{4}-\d{2}-\d{2}$/.test(String(rawDate))?new Date(String(rawDate)+'T12:00:00'):new Date(rawDate);
        if(!Number.isNaN(parsed.getTime())){
          st.streak.lastWorkoutAt=parsed.toISOString();
          st.streak.lastWorkoutDay=typeof gamObj.lastWorkoutDay==='string'&&gamObj.lastWorkoutDay?gamObj.lastWorkoutDay:localDayKey(parsed.getTime());
        }
      }else if(gamObj.lastWorkoutDay){
        st.streak.lastWorkoutDay=String(gamObj.lastWorkoutDay);
        const parsed=new Date(String(gamObj.lastWorkoutDay)+'T12:00:00');
        if(!Number.isNaN(parsed.getTime()))st.streak.lastWorkoutAt=parsed.toISOString();
      }
      if(gamObj.freezes!==undefined)st.streak.freezes=Math.max(0,Math.min(MAX_FREEZES,Math.round(Number(gamObj.freezes)||0)));
      if(gamObj.totalWorkoutDays!==undefined)st.streak.totalWorkoutDays=Math.max(0,Math.round(Number(gamObj.totalWorkoutDays)||0));
      if(Array.isArray(gamObj.activeDays)){
        const merged=new Set([...(st.streak.activeDays||[]),...gamObj.activeDays.map(String).filter(Boolean)]);
        st.streak.activeDays=[...merged].sort().slice(-90);
      }
      st.stats=sanitizeStats(gamObj.stats,st.stats);
      if(gamObj.daily&&typeof gamObj.daily==='object'&&gamObj.daily.date===localDayKey()){
        st.daily=sanitizeDaily(gamObj.daily,st.daily);
      }
    }else if(hist.length){
      const sumXp=hist.reduce((acc,h)=>acc+Math.max(0,Math.round(Number(h&&h.xpEarned)||0)),0);
      st.totalXp=sumXp;
      const validDates=hist.map(h=>h&&h.dateISO?new Date(h.dateISO):null).filter(d=>d&&!Number.isNaN(d.getTime())).sort((a,b)=>b-a);
      if(validDates.length){
        const latest=validDates[0];
        st.streak.lastWorkoutAt=latest.toISOString();
        st.streak.lastWorkoutDay=localDayKey(latest.getTime());
        const daysSet=new Set(validDates.map(d=>localDayKey(d.getTime())));
        st.streak.activeDays=[...new Set([...(st.streak.activeDays||[]),...daysSet])].sort().slice(-90);
        if(!st.streak.current){
          let cur=1;
          const sortedDays=[...daysSet].sort().reverse();
          for(let i=1;i<sortedDays.length;i++){
            const prev=new Date(sortedDays[i-1]+'T12:00:00').getTime();
            const curr=new Date(sortedDays[i]+'T12:00:00').getTime();
            if(prev-curr<=STREAK_WINDOW_MS)cur++;else break;
          }
          st.streak.current=cur;
          st.streak.best=Math.max(st.streak.best||0,cur);
        }
      }
    }
    if(hist.length){
      const histDays=hist.map(h=>h&&h.dateISO?new Date(h.dateISO):null).filter(d=>d&&!Number.isNaN(d.getTime())).map(d=>localDayKey(d.getTime()));
      st.streak.activeDays=[...new Set([...(st.streak.activeDays||[]),...histDays])].sort().slice(-90);
    }
    const lv=calcLevelInfo(st.totalXp);
    st.level=lv.level;
    persist(st);
    return st;
  }

  function replaceState(gamObj){
    const base=defaultState();
    if(gamObj&&typeof gamObj==='object'){
      const rawXp=gamObj.totalXp!==undefined?gamObj.totalXp:gamObj.xp;
      if(rawXp!==undefined)base.totalXp=Math.max(0,Math.round(Number(rawXp)||0));
      if(typeof gamObj.updatedAt==='string'&&gamObj.updatedAt)base.updatedAt=gamObj.updatedAt;
      if(gamObj.streak&&typeof gamObj.streak==='object'){
        base.streak=sanitizeStreak(gamObj.streak,base.streak);
      }else{
        base.streak=sanitizeStreak({
          current:gamObj.streak,
          best:gamObj.bestStreak,
          lastWorkoutAt:gamObj.lastWorkoutDate||gamObj.lastWorkoutAt,
          lastWorkoutDay:gamObj.lastWorkoutDay,
          freezes:gamObj.freezes,
          totalWorkoutDays:gamObj.totalWorkoutDays,
          activeDays:gamObj.activeDays
        },base.streak);
      }
      base.daily=sanitizeDaily(gamObj.daily,base.daily);
      base.stats=sanitizeStats(gamObj.stats,base.stats);
      base.history=sanitizeGamHistory(gamObj.history);
    }
    const lv=calcLevelInfo(base.totalXp);
    base.level=lv.level;
    persist(base);
    return base;
  }

  function recalculateStreakFromSources(now=Date.now()){
    const st=load();
    const todayKey=localDayKey(now);
    const hist=typeof loadHistory==='function'?loadHistory():[];
    const ext=typeof loadExternalActivities==='function'?loadExternalActivities():[];
    const appDays=new Set();
    const latestAppTsByDay=new Map();
    hist.forEach(h=>{
      if(!h||!h.dateISO)return;
      const d=new Date(h.dateISO);
      if(Number.isNaN(d.getTime()))return;
      const k=localDayKey(d);
      if(!k)return;
      appDays.add(k);
      const prevTs=latestAppTsByDay.get(k)||0;
      if(d.getTime()>prevTs)latestAppTsByDay.set(k,d.getTime());
    });
    const extDays=new Set();
    ext.forEach(x=>{
      if(!x||!x.date)return;
      const k=localDayKey(x.date);
      if(k)extDays.add(k);
    });
    const combined=new Set([...appDays,...extDays]);
    const sortedAsc=[...combined].filter(k=>k<=todayKey).sort();
    if(!sortedAsc.length){
      st.streak.current=0;
      st.streak.lastWorkoutAt=null;
      st.streak.lastWorkoutDay=null;
      st.streak.totalWorkoutDays=0;
      st.streak.activeDays=[];
    }else{
      let chain=1,maxChain=1;
      for(let i=1;i<sortedAsc.length;i++){
        const gap=diffLocalDays(sortedAsc[i],sortedAsc[i-1]);
        if(gap>0&&gap<=2)chain++;
        else chain=1;
        if(chain>maxChain)maxChain=chain;
      }
      const latestDay=sortedAsc[sortedAsc.length-1];
      let latestIso;
      if(latestAppTsByDay.has(latestDay)){
        latestIso=new Date(latestAppTsByDay.get(latestDay)).toISOString();
      }else if(latestDay===todayKey){
        latestIso=new Date(now).toISOString();
      }else{
        latestIso=new Date(latestDay+'T12:00:00').toISOString();
      }
      st.streak.current=chain;
      st.streak.best=Math.max(st.streak.best||0,maxChain,chain);
      st.streak.lastWorkoutDay=latestDay;
      st.streak.lastWorkoutAt=latestIso;
      st.streak.totalWorkoutDays=sortedAsc.length;
      st.streak.activeDays=sortedAsc.slice(-90);
    }
    persist(st);
    return st;
  }

  function awardChallengeBonusXp(amount){
    const add=Math.max(0,Math.min(100,Math.round(Number(amount)||0)));
    if(!add)return null;
    const st=load();
    const prev=calcLevelInfo(st.totalXp);
    st.totalXp+=add;
    st.stats.totalXpEarned=(st.stats.totalXpEarned||0)+add;
    const next=calcLevelInfo(st.totalXp);
    st.level=next.level;
    persist(st);
    return {added:add,prevLevelInfo:prev,nextLevelInfo:next};
  }

  return {
    RANKS,
    STORAGE_KEY,
    ICONS:{flame:FLAME_SVG,bolt:BOLT_SVG,shield:SHIELD_SVG,trophy:TROPHY_SVG},
    getSymbolSvg,
    load,
    exportState,
    importState,
    replaceState,
    recalculateStreakFromSources,
    getStreakView,
    awardChallengeBonusXp,
    xpForNextLevel,
    calcLevelInfo,
    getRank,
    getRankBadgeSVG,
    getRankEmblemSvg,
    getRankBadgeUri,
    getRankBadgeUris:()=>RANK_BADGE_URIS.slice(),
    estimateWorkoutXp,
    recordCompletedWorkout,
    renderStatusBar,
    renderAthleteCard,
    openRankModal,
    closeRankModal,
    openRankShowcaseModal,
    closeRankShowcaseModal,
    getActiveShowcaseRankShareData,
    getLastSummaryShareData:()=>lastSummaryShareData,
    openSummaryModal,
    closeSummaryModal
  };
})();


export function bindGamificationControls() {
document.addEventListener('click',e=>{
  if(e.target.closest&&e.target.closest('#gam-mshare')){
    const data=GamificationEngine.getLastSummaryShareData();
    if(data&&typeof EmomShare!=='undefined')EmomShare.open(data);
    return;
  }
  if(e.target.id==='gam-modal'||(e.target.closest&&e.target.closest('#gam-mclose'))){
    GamificationEngine.closeSummaryModal();
    return;
  }
  if(e.target.id==='rank-show-modal'||(e.target.closest&&e.target.closest('#rank-show-close'))){
    GamificationEngine.closeRankShowcaseModal();
    return;
  }
  if(e.target.closest&&(e.target.closest('#rank-show-share')||e.target.closest('#rank-show-share-cta'))){
    const data=GamificationEngine.getActiveShowcaseRankShareData();
    if(data&&data.unlocked&&typeof EmomShare!=='undefined')EmomShare.open(data);
    return;
  }
  const rankItem=e.target.closest&&e.target.closest('#rank-modal [data-rank-idx]');
  if(rankItem){
    GamificationEngine.openRankShowcaseModal(Number(rankItem.dataset.rankIdx));
    return;
  }
  if(e.target.id==='rank-modal'||e.target.id==='rank-mclose'||e.target.id==='rank-mbtn'){
    GamificationEngine.closeRankModal();
    return;
  }
  const rm=e.target.closest&&e.target.closest('[data-rankmodal]');
  if(rm){
    GamificationEngine.openRankModal();
  }
});

}

export default GamificationEngine;
