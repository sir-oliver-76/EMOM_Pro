/**
 * Achievement definitions, metal tiers, crest artwork SVG/HTML builders,
 * progress metric computation, and unlock/reconciliation engine.
 */
import { state } from "../core/state.js";
import { $, esc, toLocalDayKey, diffLocalDays } from "../core/utils.js";
import { EmomI18n, t, tp, achTierLabel, achTitleLabel, achDescLabel, achDescDoneLabel, achBannerLabel, fmtLocaleNumStr } from "../data/defaults.js";
import { findEx } from "../data/exercises.js";
import { loadHistory, loadExternalActivities, getEntryExercises } from "../workouts/workout-history.js";
import { GamificationEngine } from "./challenges.js";
import { bumpUnsavedBackupChanges } from "../core/storage.js";
import { toast } from "../ui/components/toast.js";

import { ACH_UNLOCKED_KEY } from "../data/defaults.js";
import { detectExtendedLocale } from "../data/defaults.js";
import { getExEquip } from "../data/exercises.js";
import { pad } from "../core/utils.js";
export { ACH_UNLOCKED_KEY };
export const ACH_DEFS=[
  {id:'sess_1',tier:'Bronze',title:'Erster Start',desc:'1 App-Workout abschließen',metric:'sessions',target:1},
  {id:'sess_10',tier:'Silber',title:'Im Rhythmus',desc:'10 App-Workouts abschließen',metric:'sessions',target:10},
  {id:'sess_50',tier:'Gold',title:'Dauerbrenner',desc:'50 App-Workouts abschließen',metric:'sessions',target:50},
  {id:'sess_100',tier:'Platin',title:'Zenturio',desc:'100 App-Workouts abschließen',metric:'sessions',target:100},
  {id:'streak_3',tier:'Bronze',title:'Dreier-Serie',desc:'3 Tage Streak erreichen',metric:'streak',target:3},
  {id:'streak_7',tier:'Silber',title:'Wochen-Serie',desc:'7 Tage Streak erreichen',metric:'streak',target:7},
  {id:'streak_30',tier:'Gold',title:'Monats-Serie',desc:'30 Tage Streak erreichen',metric:'streak',target:30},
  {id:'min_60',tier:'Bronze',title:'Erste Stunde',desc:'60 Min. App-Training gesamt',metric:'minutes',target:60},
  {id:'min_300',tier:'Silber',title:'Ausdauer-Motor',desc:'300 Min. App-Training gesamt',metric:'minutes',target:300},
  {id:'min_1500',tier:'Gold',title:'Volumen-Meister',desc:'1.500 Min. App-Training gesamt',metric:'minutes',target:1500},
  {id:'modes_2',tier:'Bronze',title:'Abwechslung',desc:'2 Timer-Modi abschließen',metric:'modes',target:2},
  {id:'modes_3',tier:'Silber',title:'Allrounder',desc:'EMOM, Intervall & AMRAP testen',metric:'modes',target:3},
  {id:'sec_early',tier:'Geheim',unlockTier:'Gold',secret:true,title:'Frühaufsteher',desc:'Vor 07:30 Uhr ein App-Workout beendet',metric:'early',target:1},
  {id:'sec_double',tier:'Geheim',unlockTier:'Platin',secret:true,title:'Doppelschicht',desc:'2 App-Workouts am selben Kalendertag',metric:'doubleDay',target:2},
  {id:'early_quit',tier:'Bronze',title:'Frühzeitig abgebrochen',desc:'1 Workout vor dem Ende stoppen',metric:'earlyQuit',target:1},
  {id:'lightweight',tier:'Bronze',title:'Federgewicht',desc:'5 Einheiten mit Fokus auf Level-1-Basis',metric:'lightweight',target:5},
  {id:'heavyweight',tier:'Gold',title:'Schwergewicht',desc:'5 Einheiten mit Level-3- oder Level-4-Übungen',metric:'heavyweight',target:5},
  {id:'bar_duty',tier:'Silber',title:'Stangendienst',desc:'5 Einheiten an der Klimmzugstange',metric:'barDuty',target:5},
  {id:'rope_rhythm',tier:'Silber',title:'Seilspringer-Takt',desc:'3 Einheiten mit Seilspringen / Double-Unders',metric:'ropeRhythm',target:3},
  {id:'db_commuter',tier:'Silber',title:'Kurzhantel-Pendler',desc:'5 Einheiten mit Kurzhantel-Übungen',metric:'dbCommuter',target:5},
  {id:'mixed_bag',tier:'Bronze',title:'Gemischte Tüte',desc:'1 Einheit mit mind. 3 Bewegungsmustern',metric:'mixedBag',target:1},
  {id:'iron_streak',tier:'Gold',title:'Eiserne Serie',desc:'14 Tage Streak am Stück erreichen',metric:'ironStreak',target:14}
];
export const ACH_METAL_TIERS={
  bronze:{
    key:'bronze',label:'Bronze',rimSw:'2.2',
    rim:['#f5cfa8','#d2874d','#945225','#4b250d'],
    core:['#2a1d15','#17110d','#0e0a08'],
    metal:['#f7d9bb','#cf864e','#7b431d'],
    accent:['#f0c093','#c87a42','#80441c'],
    stroke:'#c87f49',bevel:'#f5cfa8',bevelOp:'.32',innerOp:'.07',contourOp:'.36'
  },
  silver:{
    key:'silver',label:'Silber',rimSw:'2.3',
    rim:['#ffffff','#d5dde7','#8d9cae','#3b4655'],
    core:['#252b36','#151a23','#0c1017'],
    metal:['#ffffff','#ccd6e2','#58677b'],
    accent:['#f1f5f9','#b7c6d7','#53647a'],
    stroke:'#a2b2c6',bevel:'#ffffff',bevelOp:'.40',innerOp:'.08',contourOp:'.46'
  },
  gold:{
    key:'gold',label:'Gold',rimSw:'2.5',
    rim:['#fff6c8','#e9b844','#bd8017','#613c06'],
    core:['#2c2313','#19140c','#0e0b06'],
    metal:['#fff7d0','#e8b948','#996310'],
    accent:['#fde68a','#dfa426','#97600a'],
    stroke:'#dca635',bevel:'#fef0b2',bevelOp:'.45',innerOp:'.10',contourOp:'.56'
  },
  platinum:{
    key:'platinum',label:'Platin',rimSw:'2.5',
    rim:['#ffffff','#dceeff','#91b4d6','#445f7a'],
    core:['#1e2938','#121a26','#090e16'],
    metal:['#ffffff','#d8ebff','#6182a3'],
    accent:['#ffffff','#cbe3fb','#5f80a1'],
    stroke:'#9cc0e3',bevel:'#ffffff',bevelOp:'.50',innerOp:'.11',contourOp:'.64'
  }
};
export function resolveAchievementTierInfo(def,unlocked){
  const raw=(def&&def.secret&&unlocked&&def.unlockTier)?def.unlockTier:(def&&def.tier?def.tier:'Bronze');
  const norm=String(raw).trim().toLowerCase();
  let key='bronze';
  if(norm==='platin'||norm==='platinum')key='platinum';
  else if(norm==='gold'||norm==='meister')key='gold';
  else if(norm==='silber'||norm==='silver'||norm==='fortgeschritten')key='silver';
  else if(norm==='bronze'||norm==='basis')key='bronze';
  else if(norm==='geheim')key=unlocked?'gold':'bronze';
  const pal=ACH_METAL_TIERS[key];
  const label=achTierLabel(def,unlocked,pal.key,pal.label);
  return {key:pal.key,label,pal};
}
export function sanitizeAchievementsState(raw){
  const out={unlocked:{},seen:{},challenges:{},counters:{aborted:0}};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  if(raw.unlocked&&typeof raw.unlocked==='object'&&!Array.isArray(raw.unlocked)){
    for(const [k,v] of Object.entries(raw.unlocked)){
      if(k==='__proto__'||k==='constructor'||k==='prototype')continue;
      if(typeof v==='string'&&v)out.unlocked[k]=v;
    }
  }
  if(raw.seen&&typeof raw.seen==='object'&&!Array.isArray(raw.seen)){
    for(const [k,v] of Object.entries(raw.seen)){
      if(k==='__proto__'||k==='constructor'||k==='prototype')continue;
      if(v)out.seen[k]=true;
    }
  }
  if(raw.challenges&&typeof raw.challenges==='object'&&!Array.isArray(raw.challenges)){
    for(const [k,v] of Object.entries(raw.challenges)){
      if(k==='__proto__'||k==='constructor'||k==='prototype')continue;
      if(v&&typeof v==='object'){
        const xp=Math.max(0,Math.min(100,Math.round(Number(v.xp)||0)));
        const at=typeof v.at==='string'&&v.at?v.at:new Date().toISOString();
        out.challenges[k]={xp,at};
      }
    }
  }
  if(raw.counters&&typeof raw.counters==='object'&&!Array.isArray(raw.counters)){
    const ab=Math.floor(Number(raw.counters.aborted)||0);
    out.counters.aborted=Math.max(0,Math.min(99999,ab));
  }
  return out;
}
export function loadAchievementsState(){
  try{
    return sanitizeAchievementsState(JSON.parse(localStorage.getItem(ACH_UNLOCKED_KEY)||'null'));
  }catch(e){return sanitizeAchievementsState(null);}
}
export function saveAchievementsState(st){
  const clean=sanitizeAchievementsState(st);
  try{localStorage.setItem(ACH_UNLOCKED_KEY,JSON.stringify(clean));}catch(e){}
  return clean;
}
function localWeekStartKey(now=Date.now()){
  const d=now instanceof Date?new Date(now.getTime()):new Date(now);
  const dow=(d.getDay()+6)%7;
  const mon=new Date(d.getFullYear(),d.getMonth(),d.getDate()-dow);
  return toLocalDayKey(mon.getTime());
}
export function isValidAppSession(h){
  if(!h||!h.dateISO||h.mode==='rest')return false;
  if(h.xpStatus==='too_short'||h.xpStatus==='incomplete_zero')return false;
  return (Number(h.durationSec)||0)>0;
}
export function computeAchievementsMetrics(now=Date.now()){
  const hist=loadHistory().filter(isValidAppSession);
  const todayKey=toLocalDayKey(now);
  const weekStart=localWeekStartKey(now);
  const weekIdx=Math.abs(Math.floor(diffLocalDays(weekStart,'2026-01-05')/7));
  const gam=GamificationEngine.load();
  const sv=GamificationEngine.getStreakView?GamificationEngine.getStreakView(gam,now):null;
  const bestStreak=Math.max(0,Number(gam.streak&&gam.streak.best)||0,Number(gam.streak&&gam.streak.current)||0,sv?Number(sv.active)||0:0);

  let totalSec=0,weekSessions=0,weekSec=0,todaySec=0,earlyHit=0,maxPerDay=0;
  let lightCount=0,heavyCount=0,barCount=0,ropeCount=0,dbCount=0,mixedHit=0;
  const modesSet=new Set();
  const dayCounts=new Map();
  const achStateNow=loadAchievementsState();
  const abortedCount=Math.max(0,Number(achStateNow.counters&&achStateNow.counters.aborted)||0);

  for(const h of hist){
    const sec=Math.max(0,Number(h.durationSec)||0);
    totalSec+=sec;
    if(h.mode==='emom'||h.mode==='tab'||h.mode==='amrap')modesSet.add(h.mode);
    const dk=toLocalDayKey(h.dateISO);
    if(dk){
      const c=(dayCounts.get(dk)||0)+1;
      dayCounts.set(dk,c);
      if(c>maxPerDay)maxPerDay=c;
      if(dk===todayKey)todaySec+=sec;
      if(dk>=weekStart&&dk<=todayKey){
        weekSessions++;
        weekSec+=sec;
      }
    }
    const dt=new Date(h.dateISO);
    if(!Number.isNaN(dt.getTime())){
      const minsOfDay=dt.getHours()*60+dt.getMinutes();
      if(minsOfDay<7*60+30)earlyHit=1;
    }
    const rawNames=[];
    if(Array.isArray(h.exercises)){
      for(const it of h.exercises){
        const nm=typeof it==='string'?it:(it&&it.name?it.name:'');
        if(nm)rawNames.push(nm);
      }
    }
    if(h.timerConfig&&Array.isArray(h.timerConfig.ex)){
      for(const nm of h.timerConfig.ex){
        if(typeof nm==='string'&&nm)rawNames.push(nm);
      }
    }
    const seenIds=new Set();
    const patterns=new Set();
    let lvlCount=0,lvl1Count=0,hasHeavy=false,hasBar=false,hasRope=false,hasDb=false;
    for(const rawNm of rawNames){
      const low=rawNm.toLowerCase();
      if(/seilspring|jump\s*rope|double[\s-]*under/.test(low))hasRope=true;
      const meta=findEx(rawNm);
      if(!meta||seenIds.has(meta.id))continue;
      seenIds.add(meta.id);
      if(meta.pattern)patterns.add(meta.pattern);
      lvlCount++;
      if(meta.lvl===1)lvl1Count++;
      if(meta.lvl>=3)hasHeavy=true;
      const eqList=getExEquip(meta);
      if(eqList.includes('bar'))hasBar=true;
      if(eqList.includes('dumbbell'))hasDb=true;
      if(meta.id==='jump_rope'||meta.id==='double_unders')hasRope=true;
    }
    if(lvlCount>0&&lvl1Count/lvlCount>=0.5)lightCount++;
    if(hasHeavy)heavyCount++;
    if(hasBar)barCount++;
    if(hasRope)ropeCount++;
    if(hasDb)dbCount++;
    if(patterns.size>=3)mixedHit=1;
  }

  const weekGoal=(weekIdx%2===0)
    ?{id:'W:'+weekStart,kind:t('ach.ch.weekKind'),title:t('ach.ch.weekSessionsTitle'),current:weekSessions,target:3,unit:t('ach.ch.unitSessions'),xp:75}
    :{id:'W:'+weekStart,kind:t('ach.ch.weekKind'),title:t('ach.ch.weekMinutesTitle'),current:Math.floor(weekSec/60),target:90,unit:t('ach.ch.unitMin'),xp:75};
  const dailyGoal={id:'D:'+todayKey,kind:t('ach.ch.dailyKind'),title:t('ach.ch.dailyMinutesTitle'),current:Math.floor(todaySec/60),target:15,unit:t('ach.ch.unitMin'),xp:25};

  return {
    sessions:hist.length,
    minutes:Math.floor(totalSec/60),
    streak:bestStreak,
    modes:modesSet.size,
    early:earlyHit,
    doubleDay:maxPerDay,
    earlyQuit:abortedCount,
    lightweight:lightCount,
    heavyweight:heavyCount,
    barDuty:barCount,
    ropeRhythm:ropeCount,
    dbCommuter:dbCount,
    mixedBag:mixedHit,
    ironStreak:bestStreak,
    challenges:[weekGoal,dailyGoal]
  };
}
export function getAchievementCategoryLabel(def){
  if(!def)return t('ach.cat.award');
  if(def.secret)return t('ach.cat.secret');
  if(def.metric==='sessions')return t('ach.cat.milestones');
  if(def.metric==='streak'||def.metric==='ironStreak')return t('ach.cat.consistency');
  if(def.metric==='minutes')return t('ach.cat.volume');
  if(def.metric==='modes')return t('ach.cat.modes');
  if(['earlyQuit','lightweight','heavyweight','barDuty','ropeRhythm','dbCommuter','mixedBag'].includes(def.metric))return t('ach.cat.style');
  return t('ach.cat.award');
}
export const ACH_CREST_IMAGES={
  sess_1:'/assets/badges/erster_start_bronze.webp',
  sess_10:'/assets/badges/im_rhythmus_silber.webp',
  sess_50:'/assets/badges/dauerbrenner_gold.webp',
  sess_100:'/assets/badges/zenturio_platin.webp',
  streak_3:'/assets/badges/dreier_serie_bronze.webp',
  streak_7:'/assets/badges/7_tage_serie_silber.webp',
  streak_30:'/assets/badges/monats_serie_gold.webp',
  min_60:'/assets/badges/erste_stunde_bronze.webp',
  min_300:'/assets/badges/ausdauer_motor_silber.webp',
  min_1500:'/assets/badges/volumen_meister_gold.webp',
  modes_2:'/assets/badges/abwechslung_bronze.webp',
  modes_3:'/assets/badges/allrounder_silber.webp',
  sec_early:'/assets/badges/fruehaufsteher_gold.webp',
  sec_double:'/assets/badges/doppelschicht_platin.webp',
  early_quit:'/assets/badges/abbruch_bronze.webp',
  lightweight:'/assets/badges/federgewicht_bronze.webp',
  heavyweight:'/assets/badges/schwergewicht_gold.webp',
  bar_duty:'/assets/badges/stangendienst_silber.webp',
  rope_rhythm:'/assets/badges/seil_takt_silber.webp',
  db_commuter:'/assets/badges/kurzhantel_pendler_silber.webp',
  mixed_bag:'/assets/badges/gemischte_tuete_bronze.webp',
  iron_streak:'/assets/badges/eiserne_serie_gold.webp'
};
// Exact 512x512 ribbon/plaque geometry. For curved ribbons, yMid is the true curve midpoint (ctrlY = 2*yMid - ye).
// bakedDe=true ONLY for the 2 legacy assets that still have German stamped into the image (opaque beveled cover plate used on non-de locales).
export const ACH_CREST_BANNERS={
  sess_1:    {kind:'curved',x0:124,x1:388,ye:406,yMid:428,ink:'#24150a',fs:26,bakedDe:false,metal:'bronze',clipH:48},
  sess_10:   {kind:'curved',x0:112,x1:400,ye:377,yMid:362,ink:'#131820',fs:25,bakedDe:false,metal:'silver',clipH:50,maxFrac:0.86,ls:1.1},
  sess_50:   {kind:'curved',x0:128,x1:384,ye:403,yMid:424,ink:'#231707',fs:26,bakedDe:false,metal:'gold',clipH:48},
  sess_100:  {kind:'flat',  x:108,y:314,w:296,h:84,      ink:'#12161d',fs:30,bakedDe:true, metal:'platinum',rx:10},
  streak_3:  {kind:'curved',x0:112,x1:400,ye:386,yMid:368,ink:'#24150a',fs:26,bakedDe:false,metal:'bronze',clipH:52,maxFrac:0.86,ls:1.1},
  streak_7:  {kind:'curved',x0:124,x1:388,ye:396,yMid:383,ink:'#131820',fs:25,bakedDe:false,metal:'silver',clipH:48,maxFrac:0.86,ls:1.0},
  streak_30: {kind:'curved',x0:116,x1:396,ye:404,yMid:421,ink:'#231707',fs:25,bakedDe:false,metal:'gold',  clipH:46,maxFrac:0.86,ls:1.0},
  min_60:    {kind:'curved',x0:112,x1:400,ye:391,yMid:366,ink:'#24150a',fs:26,bakedDe:true, metal:'bronze',sw:54},
  min_300:   {kind:'curved',x0:128,x1:384,ye:409,yMid:430,ink:'#131820',fs:26,bakedDe:false,metal:'silver',clipH:44},
  min_1500:  {kind:'curved',x0:126,x1:386,ye:407,yMid:428,ink:'#231707',fs:25,bakedDe:false,metal:'gold',clipH:46,maxFrac:0.82},
  modes_2:   {kind:'flat',  x:122,y:302,w:268,h:64,      ink:'#24150a',fs:28,bakedDe:false,metal:'bronze'},
  modes_3:   {kind:'flat',  x:128,y:329,w:256,h:64,      ink:'#131820',fs:26,bakedDe:false,metal:'silver'},
  sec_early: {kind:'curved',x0:130,x1:382,ye:375,yMid:363,ink:'#231707',fs:25,bakedDe:false,metal:'gold',clipH:46,maxFrac:0.82},
  sec_double:{kind:'flat',  x:126,y:333,w:260,h:68,      ink:'#12161d',fs:25,bakedDe:false,metal:'platinum',maxFrac:0.82},
  early_quit:  {kind:'curved',x0:124,x1:388,ye:406,yMid:428,ink:'#24150a',fs:25,bakedDe:false,metal:'bronze',clipH:48},
  lightweight: {kind:'curved',x0:124,x1:388,ye:406,yMid:428,ink:'#24150a',fs:24,bakedDe:false,metal:'bronze',clipH:48},
  heavyweight: {kind:'curved',x0:116,x1:396,ye:404,yMid:421,ink:'#231707',fs:24,bakedDe:false,metal:'gold',  clipH:46,maxFrac:0.86,ls:1.0},
  bar_duty:    {kind:'curved',x0:124,x1:388,ye:396,yMid:383,ink:'#131820',fs:24,bakedDe:false,metal:'silver',clipH:48,maxFrac:0.86,ls:1.0},
  rope_rhythm: {kind:'curved',x0:124,x1:388,ye:396,yMid:383,ink:'#131820',fs:24,bakedDe:false,metal:'silver',clipH:48,maxFrac:0.86,ls:1.0},
  db_commuter: {kind:'curved',x0:124,x1:388,ye:396,yMid:383,ink:'#131820',fs:24,bakedDe:false,metal:'silver',clipH:48,maxFrac:0.86,ls:1.0},
  mixed_bag:   {kind:'curved',x0:124,x1:388,ye:406,yMid:428,ink:'#24150a',fs:25,bakedDe:false,metal:'bronze',clipH:48},
  iron_streak: {kind:'curved',x0:116,x1:396,ye:404,yMid:421,ink:'#231707',fs:24,bakedDe:false,metal:'gold',  clipH:46,maxFrac:0.86,ls:1.0}
};
export function bannerMetalGrad(gid,metal){
  if(metal==='gold')return `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#7c6c46"/><stop offset="22%" stop-color="#b49e6b"/><stop offset="50%" stop-color="#d8c89e"/><stop offset="78%" stop-color="#ab9562"/><stop offset="100%" stop-color="#6e5f3d"/></linearGradient>`;
  if(metal==='bronze')return `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#5d5044"/><stop offset="22%" stop-color="#8f7863"/><stop offset="50%" stop-color="#bba28a"/><stop offset="78%" stop-color="#88715c"/><stop offset="100%" stop-color="#51463b"/></linearGradient>`;
  if(metal==='platinum')return `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#5b636e"/><stop offset="20%" stop-color="#a6b0bc"/><stop offset="50%" stop-color="#dce2e9"/><stop offset="80%" stop-color="#9fa9b5"/><stop offset="100%" stop-color="#545c67"/></linearGradient>`;
  return `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#545d68"/><stop offset="22%" stop-color="#909aa6"/><stop offset="50%" stop-color="#c6ced8"/><stop offset="78%" stop-color="#8b95a1"/><stop offset="100%" stop-color="#4e5762"/></linearGradient>`;
}
export function buildCrestBannerOverlaySvg(def,unlocked=true,scope='grid'){
  if(!def||!def.id)return '';
  const cfg=ACH_CREST_BANNERS[def.id];
  if(!cfg)return '';
  const loc=detectExtendedLocale();
  const isSecretLocked=Boolean(def.secret&&!unlocked);
  // Legacy baked-German assets show untouched die-stamped art on German only when not secret-masked
  if(cfg.bakedDe&&loc==='de'&&!isSecretLocked)return '';
  const label=isSecretLocked?'???':String(achBannerLabel(def)||'').toUpperCase();
  if(!label)return '';
  const pid=`abn-${scope}-${def.id}-${++_achSvgSeq}`;
  const ls=cfg.ls!=null?cfg.ls:(cfg.kind==='flat'?1.4:1.3);
  const fitLen=(txt,maxW,baseFs)=>{
    const est=txt.length*baseFs*0.64+Math.max(0,txt.length-1)*ls;
    if(est<=maxW)return baseFs;
    const avail=Math.max(20,maxW-Math.max(0,txt.length-1)*ls);
    return Math.max(15,Math.floor(avail/(Math.max(1,txt.length)*0.64)));
  };
  const strokeCol=cfg.metal==='gold'?'#4a3512':cfg.metal==='bronze'?'#3b200f':'#262d36';
  const needCover=Boolean(cfg.bakedDe&&(loc!=='de'||isSecretLocked));
  let defs=`<defs>${needCover?bannerMetalGrad(pid+'-g',cfg.metal):''}`;
  let body='';
  if(cfg.kind==='flat'){
    const maxW=cfg.w*(cfg.maxFrac!=null?cfg.maxFrac:0.86);
    const fs=fitLen(label,maxW,cfg.fs);
    const cx=cfg.x+cfg.w/2,cy=cfg.y+cfg.h/2;
    if(needCover){
      // 100% opaque beveled forged-metal plate seals out legacy German engraving completely
      const rx=cfg.rx||8;
      body+=`<rect x="${cfg.x}" y="${cfg.y}" width="${cfg.w}" height="${cfg.h}" rx="${rx}" fill="url(#${pid}-g)" stroke="${strokeCol}" stroke-width="3.5"/>`;
      body+=`<rect x="${cfg.x+4}" y="${cfg.y+4}" width="${cfg.w-8}" height="${cfg.h-8}" rx="${Math.max(4,rx-3)}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>`;
    }
    body+=`<text x="${cx}" y="${cy}" dy="0.35em" text-anchor="middle" style="line-height:1" font-family="'Space Grotesk',system-ui,-apple-system,sans-serif" font-size="${fs}" font-weight="900" letter-spacing="${ls}" fill="${cfg.ink}">${esc(label)}</text>`;
  }else if(cfg.kind==='curved'){
    // True quadratic Bézier midpoint math: y(0.5) = 0.5*ye + 0.5*ctrlY  =>  ctrlY = 2*yMid - ye
    const cx=cfg.cx!=null?cfg.cx:256;
    const ctrlY=Math.round(2*cfg.yMid-cfg.ye);
    const d=`M${cfg.x0} ${cfg.ye} Q${cx} ${ctrlY} ${cfg.x1} ${cfg.ye}`;
    defs+=`<path id="${pid}-p" d="${d}"/>`;
    let clipAttr='';
    if(cfg.clipH){
      const h2=Math.round(cfg.clipH/2);
      const clipD=`M${cfg.x0} ${cfg.ye-h2} Q${cx} ${ctrlY-h2} ${cfg.x1} ${cfg.ye-h2} L${cfg.x1} ${cfg.ye+h2} Q${cx} ${ctrlY+h2} ${cfg.x0} ${cfg.ye+h2} Z`;
      defs+=`<clipPath id="${pid}-c"><path d="${clipD}"/></clipPath>`;
      clipAttr=` clip-path="url(#${pid}-c)"`;
    }
    if(needCover){
      const sw=cfg.sw||60;
      body+=`<path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="${sw+6}" stroke-linecap="round"/>`;
      body+=`<path d="${d}" fill="none" stroke="url(#${pid}-g)" stroke-width="${sw}" stroke-linecap="round"/>`;
    }
    const maxFrac=cfg.maxFrac!=null?cfg.maxFrac:0.84;
    const fs=fitLen(label,(cfg.x1-cfg.x0)*maxFrac,cfg.fs);
    const dyAttr=cfg.dy!=null?cfg.dy:'0.35em';
    body+=`<g${clipAttr}><text style="line-height:1" font-family="'Space Grotesk',system-ui,-apple-system,sans-serif" font-size="${fs}" font-weight="900" letter-spacing="${ls}" text-anchor="middle" fill="${cfg.ink}"><textPath href="#${pid}-p" startOffset="50%" method="align" spacing="auto"><tspan dy="${dyAttr}">${esc(label)}</tspan></textPath></text></g>`;
  }
  defs+='</defs>';
  return `<svg class="ach-crest-banner-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" stroke-linecap="round" stroke-linejoin="round" overflow="hidden" aria-hidden="true">${defs}${body}</svg>`;
}
if(typeof window!=='undefined'&&!window.__emomAchImgFallback){
  window.__emomAchImgFallback=function(img){
    if(!img)return;
    const cur=img.getAttribute('src')||'';
    if(!img.dataset.retried&&cur.startsWith('/')){
      img.dataset.retried='1';
      img.setAttribute('src',cur.slice(1));
      return;
    }
    img.onerror=null;
    const id=img.dataset.achId||'';
    const unlocked=img.dataset.achUnlocked==='1';
    const sz=Math.max(48,Math.round(Number(img.dataset.achSize)||96));
    const scope=img.dataset.achScope||'grid';
    const def=(typeof ACH_DEFS!=='undefined'?ACH_DEFS.find(d=>d.id===id):null)||null;
    const svgHtml=def
      ?getAchievementCrestSvg(def,unlocked,sz,scope)
      :`<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="20,5 44,5 58,19 58,43 44,59 20,59 6,43 6,19" fill="#101319" stroke="var(--accent,#64748b)" stroke-opacity=".65" stroke-width="2"/><polygon points="22,9 42,9 54,21 54,41 42,55 22,55 10,41 10,21" fill="#171b23" stroke="rgba(255,255,255,0.16)" stroke-width="1"/><path d="M24 32l6 6 12-13" stroke="var(--accent,#94a3b8)" stroke-width="3"/></svg>`;
    const host=img.closest('.ach-crest-wrap');
    if(host&&host.parentNode){
      const tmp=document.createElement('span');
      tmp.innerHTML=svgHtml;
      const el=tmp.firstElementChild;
      if(el)host.parentNode.replaceChild(el,host);
    }else if(img.parentNode){
      const tmp=document.createElement('span');
      tmp.innerHTML=svgHtml;
      const el=tmp.firstElementChild;
      if(el)img.parentNode.replaceChild(el,img);
    }
  };
}
export function getAchievementCrestHtml(def,unlocked,sizePx=96,scope='grid'){
  const id=def&&def.id?def.id:'';
  const imgSrc=(id&&ACH_CREST_IMAGES[id])||'';
  if(imgSrc){
    const sz=Math.max(48,Math.round(Number(sizePx)||96));
    const alt=(def.secret&&!unlocked)?t('ach.secretTitle'):(achTitleLabel(def)||'EMOM Pro');
    const overlay=buildCrestBannerOverlaySvg(def,unlocked,scope);
    return `<span class="ach-crest-wrap"><img class="ach-crest-img${unlocked?'':' is-locked'}" src="${imgSrc}" width="${sz}" height="${sz}" data-ach-id="${esc(id)}" data-ach-unlocked="${unlocked?'1':'0'}" data-ach-size="${sz}" data-ach-scope="${esc(scope)}" alt="${esc(alt)}" loading="eager" decoding="sync" referrerpolicy="no-referrer" onerror="window.__emomAchImgFallback&&window.__emomAchImgFallback(this)">${overlay}</span>`;
  }
  return getAchievementCrestSvg(def,unlocked,sizePx,scope);
}
let _achSvgSeq=0;
export function getAchievementCrestSvg(def,unlocked,sizePx=96,scope='grid'){
  const w=Math.max(36,Math.round(Number(sizePx)||96));
  const h=Math.round(w*112/120);
  const id=def&&def.id?def.id:'ach';
  const tierInfo=resolveAchievementTierInfo(def,unlocked);
  const tierKey=tierInfo.key;
  const pal=tierInfo.pal;
  const gId=`ach-${scope}-${id}-${unlocked?tierKey:'l'}-${++_achSvgSeq}`;
  const isPlatinum=unlocked&&tierKey==='platinum';
  const isGoldPlus=unlocked&&(tierKey==='gold'||tierKey==='platinum');
  const isSilverPlus=unlocked&&tierKey!=='bronze';
  const rimSw=unlocked?pal.rimSw:'2.1';
  const showMicroBrand=w>=88;

  const defs=`<defs>
    <linearGradient id="${gId}-rim" x1="18" y1="6" x2="102" y2="106" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.rim[0]}"/><stop offset="28%" stop-color="${pal.rim[1]}"/><stop offset="68%" stop-color="${pal.rim[2]}"/><stop offset="100%" stop-color="${pal.rim[3]}"/>`
        :`<stop offset="0%" stop-color="#8b97a8" stop-opacity=".72"/><stop offset="48%" stop-color="#5a6575" stop-opacity=".86"/><stop offset="100%" stop-color="#2b3340"/>`}
    </linearGradient>
    <linearGradient id="${gId}-rim-inv" x1="102" y1="10" x2="18" y2="104" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.rim[3]}"/><stop offset="50%" stop-color="${pal.rim[1]}"/><stop offset="100%" stop-color="${pal.rim[0]}"/>`
        :`<stop offset="0%" stop-color="#242b36"/><stop offset="55%" stop-color="#4e5868"/><stop offset="100%" stop-color="#7c8798"/>`}
    </linearGradient>
    <linearGradient id="${gId}-core" x1="22" y1="10" x2="98" y2="98" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.core[0]}"/><stop offset="52%" stop-color="${pal.core[1]}"/><stop offset="100%" stop-color="${pal.core[2]}"/>`
        :`<stop offset="0%" stop-color="#202530"/><stop offset="55%" stop-color="#141820"/><stop offset="100%" stop-color="#0d1016"/>`}
    </linearGradient>
    <radialGradient id="${gId}-vig" cx="50%" cy="44%" r="54%">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.bevel}" stop-opacity=".14"/><stop offset="60%" stop-color="${pal.core[1]}" stop-opacity=".02"/><stop offset="100%" stop-color="#000000" stop-opacity=".46"/>`
        :`<stop offset="0%" stop-color="#ffffff" stop-opacity=".05"/><stop offset="100%" stop-color="#000000" stop-opacity=".52"/>`}
    </radialGradient>
    <linearGradient id="${gId}-metal" x1="26" y1="14" x2="94" y2="94" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.metal[0]}"/><stop offset="44%" stop-color="${pal.metal[1]}"/><stop offset="100%" stop-color="${pal.metal[2]}"/>`
        :`<stop offset="0%" stop-color="#9aa6b8" stop-opacity=".75"/><stop offset="55%" stop-color="#626e80" stop-opacity=".72"/><stop offset="100%" stop-color="#36404f" stop-opacity=".86"/>`}
    </linearGradient>
    <linearGradient id="${gId}-shade" x1="28" y1="18" x2="92" y2="92" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.metal[1]}"/><stop offset="100%" stop-color="${pal.rim[3]}"/>`
        :`<stop offset="0%" stop-color="#5d6879" stop-opacity=".68"/><stop offset="100%" stop-color="#1b222c" stop-opacity=".90"/>`}
    </linearGradient>
    <linearGradient id="${gId}-accent" x1="30" y1="20" x2="90" y2="90" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.accent[0]}"/><stop offset="48%" stop-color="${pal.accent[1]}"/><stop offset="100%" stop-color="${pal.accent[2]}"/>`
        :`<stop offset="0%" stop-color="#919db0" stop-opacity=".70"/><stop offset="100%" stop-color="#404b5c" stop-opacity=".86"/>`}
    </linearGradient>
    <linearGradient id="${gId}-rib" x1="20" y1="74" x2="100" y2="92" gradientUnits="userSpaceOnUse">
      ${unlocked
        ?`<stop offset="0%" stop-color="${pal.rim[3]}"/><stop offset="22%" stop-color="${pal.rim[1]}"/><stop offset="50%" stop-color="${pal.metal[0]}"/><stop offset="78%" stop-color="${pal.rim[1]}"/><stop offset="100%" stop-color="${pal.rim[3]}"/>`
        :`<stop offset="0%" stop-color="#262d38"/><stop offset="50%" stop-color="#5b6575"/><stop offset="100%" stop-color="#262d38"/>`}
    </linearGradient>
  </defs>`;

  const rivet=(cx,cy,r=1.8)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".6" stroke-width=".75"/><circle cx="${(cx-.45).toFixed(2)}" cy="${(cy-.45).toFixed(2)}" r="${(r*.38).toFixed(2)}" fill="#ffffff" fill-opacity="${unlocked?'.55':'.22'}"/>`;

  const wingPair=(spreadY=52,scale=1)=>{
    const wPathL=scale>0.9
      ?`M44 ${spreadY-8} L10 ${spreadY-26} L16 ${spreadY-15} L42 ${spreadY-1} Z M42 ${spreadY-1} L12 ${spreadY-13} L19 ${spreadY-3} L42 ${spreadY+7} Z M43 ${spreadY+7} L18 ${spreadY} L25 ${spreadY+9} L45 ${spreadY+14} Z M45 ${spreadY+14} L27 ${spreadY+11} L33 ${spreadY+18} L48 ${spreadY+20} Z`
      :`M44 ${spreadY-6} L15 ${spreadY-21} L20 ${spreadY-11} L42 ${spreadY} Z M42 ${spreadY} L18 ${spreadY-8} L24 ${spreadY+1} L43 ${spreadY+7} Z M44 ${spreadY+7} L24 ${spreadY+5} L29 ${spreadY+12} L46 ${spreadY+14} Z`;
    const wPathR=wPathL.replace(/(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)/g,(_,x,y)=>`${(120-Number(x)).toFixed(1)} ${y}`);
    return `<g>
      <path d="${wPathL} ${wPathR}" fill="#05070b" fill-opacity=".48" transform="translate(0 2.2)"/>
      <path d="${wPathL} ${wPathR}" fill="url(#${gId}-metal)" stroke="url(#${gId}-rim-inv)" stroke-width="1.1"/>
      <path d="M18 ${spreadY-18} L41 ${spreadY-5} M20 ${spreadY-7} L41 ${spreadY+2} M102 ${spreadY-18} L79 ${spreadY-5} M100 ${spreadY-7} L79 ${spreadY+2}" stroke="#090c12" stroke-opacity=".35" stroke-width="1"/>
    </g>`;
  };

  const laurelPair=(cy=54)=>{
    const leavesL=`M34 ${cy+28} C16 ${cy+18} 12 ${cy-2} 20 ${cy-22}`;
    const leavesR=`M86 ${cy+28} C104 ${cy+18} 108 ${cy-2} 100 ${cy-22}`;
    const blades=`M29 ${cy+25} L21 ${cy+28} L26 ${cy+20} Z M23 ${cy+16} L14 ${cy+17} L20 ${cy+10} Z M19 ${cy+6} L10 ${cy+4} L17 ${cy-1} Z M17 ${cy-4} L10 ${cy-9} L17 ${cy-11} Z M19 ${cy-14} L14 ${cy-22} L21 ${cy-20} Z M91 ${cy+25} L99 ${cy+28} L94 ${cy+20} Z M97 ${cy+16} L106 ${cy+17} L100 ${cy+10} Z M101 ${cy+6} L110 ${cy+4} L103 ${cy-1} Z M103 ${cy-4} L110 ${cy-9} L103 ${cy-11} Z M101 ${cy-14} L106 ${cy-22} L99 ${cy-20} Z`;
    return `<g>
      <path d="${leavesL} ${leavesR}" stroke="#05070b" stroke-opacity=".46" stroke-width="3.8" transform="translate(0 1.8)"/>
      <path d="${leavesL} ${leavesR}" stroke="url(#${gId}-metal)" stroke-width="2.4"/>
      <path d="${blades}" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".4" stroke-width=".85"/>
    </g>`;
  };

  const bottomBanner=(y=74,hasMicro=false)=>{
    const plaque=hasMicro
      ?`<path d="M41 ${y+16} H79 L75 ${y+26} H45 Z" fill="url(#${gId}-core)" stroke="url(#${gId}-rim)" stroke-width="1.2"/>
        ${showMicroBrand?`<text x="60" y="${y+23.2}" text-anchor="middle" font-family="Space Grotesk,system-ui,sans-serif" font-size="5.6" font-weight="800" letter-spacing="0.9" fill="${unlocked?pal.bevel:'#94a3b8'}" fill-opacity="${unlocked?'.82':'.55'}">EMOM PRO</text>`:`<line x1="50" y1="${y+21}" x2="70" y2="${y+21}" stroke="url(#${gId}-metal)" stroke-opacity=".5" stroke-width="1.2"/>`}`
      :'';
    return `<g>
      ${plaque}
      <path d="M18 ${y+1} L28 ${y+3} L28 ${y+15} L18 ${y+13} L22 ${y+8} Z M102 ${y+1} L92 ${y+3} L92 ${y+15} L102 ${y+13} L98 ${y+8} Z" fill="url(#${gId}-shade)" stroke="#090c12" stroke-opacity=".52" stroke-width="1"/>
      <path d="M26 ${y-1} Q60 ${y+10} 94 ${y-1} L94 ${y+13} Q60 ${y+24} 26 ${y+13} Z" fill="#05070b" fill-opacity=".45" transform="translate(0 2)"/>
      <path d="M26 ${y-1} Q60 ${y+10} 94 ${y-1} L94 ${y+13} Q60 ${y+24} 26 ${y+13} Z" fill="url(#${gId}-rib)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.1"/>
      <path d="M29 ${y+2} Q60 ${y+12} 91 ${y+2}" stroke="#ffffff" stroke-opacity="${unlocked?'.36':'.14'}" stroke-width=".9"/>
    </g>`;
  };

  // Secret locked crest: muted matte steel winged diamond with engraved padlock/question
  if(def&&def.secret&&!unlocked){
    return `<svg viewBox="0 0 120 112" width="${w}" height="${h}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${defs}
      ${wingPair(52,0.88)}
      <polygon points="60,12 92,53 60,94 28,53" fill="#06080d" fill-opacity=".48" transform="translate(0 2.5)"/>
      <polygon points="60,12 92,53 60,94 28,53" fill="url(#${gId}-core)" stroke="url(#${gId}-rim)" stroke-width="2.4"/>
      <polygon points="60,20 84,53 60,86 36,53" fill="url(#${gId}-vig)" stroke="#64748b" stroke-opacity=".42" stroke-width="1.3" stroke-dasharray="4 3"/>
      <path d="M54.5 44 C54.5 39.8 57.1 37.2 60.4 37.2 C63.9 37.2 66.2 39.5 66.2 42.8 C66.2 46 63.1 47.4 61.2 49.1 C60.3 49.9 60 51.1 60 53.2" stroke="url(#${gId}-metal)" stroke-width="4.2"/>
      <circle cx="60" cy="61.5" r="2.6" fill="url(#${gId}-metal)"/>
      ${rivet(60,18,1.5)}${rivet(60,88,1.5)}
    </svg>`;
  }

  let frame='';
  let emblem='';
  const m=def?def.metric:'sessions';

  if(m==='sessions'){
    // Kategorie 1: Meilensteine -> Skulptiertes Stahl-/Gold-/Platin-Schild mit Seitenfins & Banner
    frame=`
      <path d="M24 31 L14 37 L18 60 L26 66 Z M96 31 L106 37 L102 60 L94 66 Z" fill="url(#${gId}-shade)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.1"/>
      <path d="M60 7 L95 19 V49 C95 73 80 89 60 99 C40 89 25 73 25 49 V19 Z" fill="#05070b" fill-opacity=".5" transform="translate(0 3)"/>
      <path d="M60 7 L95 19 V49 C95 73 80 89 60 99 C40 89 25 73 25 49 V19 Z" fill="url(#${gId}-rim)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
      <path d="M60 12.5 L89.5 22.8 V48.5 C89.5 69.5 76.5 83.6 60 92.6 C43.5 83.6 30.5 69.5 30.5 48.5 V22.8 Z" fill="url(#${gId}-core)" stroke="url(#${gId}-rim-inv)" stroke-width="1.6"/>
      <path d="M60 17 L85 25.8 V48 C85 66.2 74 79 60 87 C46 79 35 66.2 35 48 V25.8 Z" fill="url(#${gId}-vig)" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity="${unlocked?pal.bevelOp:'.18'}" stroke-width="1.2"/>
      ${isSilverPlus?`<path d="M60 20.5 L81.8 28.4 V47.8 C81.8 63.4 72 75 60 82.2 C48 75 38.2 63.4 38.2 47.8 V28.4 Z" stroke="${pal.stroke}" stroke-opacity="${pal.contourOp}" stroke-width="${isPlatinum?'1.5':'1.1'}"/>`:''}
      <path d="M31.5 23.8 L60 13.8 L78 20 L31.5 55 Z" fill="#ffffff" fill-opacity="${unlocked?'.07':'.03'}"/>
      ${rivet(40,26.5,1.6)}${rivet(80,26.5,1.6)}${rivet(60,15.5,1.7)}
      ${isGoldPlus?`<path d="M47 71 L48.3 73.8 L51.3 74.1 L49 76.1 L49.6 79 L47 77.5 L44.4 79 L45 76.1 L42.7 74.1 L45.7 73.8 Z M60 69.5 L61.5 72.7 L65 73.1 L62.3 75.4 L63 78.8 L60 77 L57 78.8 L57.7 75.4 L55 73.1 L58.5 72.7 Z M73 71 L74.3 73.8 L77.3 74.1 L75 76.1 L75.6 79 L73 77.5 L70.4 79 L71 76.1 L68.7 74.1 L71.7 73.8 Z" fill="url(#${gId}-metal)"/>`:''}
      ${bottomBanner(77,false)}`;

    if(id==='sess_1'){
      emblem=`
        <path d="M55.8 31 L42.5 65.5 H50 L60 39.5 L70 65.5 H77.5 L64.2 31 Z" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.3"/>
        <path d="M57 32.5 L45.5 63.5 H49.2 L60 36 Z" fill="url(#${gId}-accent)" fill-opacity=".85"/>
        <rect x="46" y="50" width="28" height="5.2" rx="2" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".5" stroke-width="1.1"/>
        <circle cx="60" cy="27.5" r="5.6" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.2"/>
        <circle cx="60" cy="27.5" r="2.2" fill="url(#${gId}-core)"/>`;
    }else if(id==='sess_10'){
      emblem=`
        <path d="M50.5 41 C48.5 29.8 52.8 25 60 25 C67.2 25 71.5 29.8 69.5 41" stroke="#090c12" stroke-opacity=".55" stroke-width="7"/>
        <path d="M50.5 41 C48.5 29.8 52.8 25 60 25 C67.2 25 71.5 29.8 69.5 41" stroke="url(#${gId}-metal)" stroke-width="5.2"/>
        <path d="M50.8 40.5 C49 30.2 53.2 25.6 60 25.6" stroke="#ffffff" stroke-opacity="${unlocked?'.55':'.22'}" stroke-width="1.6"/>
        <path d="M48.5 39.8 H71.5 C77 44 78.5 52.5 75.5 60 C73.2 65.2 69.2 67.8 65 68.5 H55 C50.8 67.8 46.8 65.2 44.5 60 C41.5 52.5 43 44 48.5 39.8 Z" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".6" stroke-width="1.4"/>
        <path d="M60 40.4 H71 C76.2 44.5 77.6 52.4 74.8 59.6 C72.6 64.4 68.8 67 64.8 67.7 H60 Z" fill="url(#${gId}-shade)" fill-opacity=".48"/>
        <circle cx="60" cy="54.2" r="9.4" fill="url(#${gId}-core)" stroke="url(#${gId}-accent)" stroke-width="1.8"/>
        <circle cx="60" cy="54.2" r="5.6" stroke="url(#${gId}-metal)" stroke-opacity=".55" stroke-width="1.2"/>
        <path d="M49.5 48 A8.5 8.5 0 0 1 58 43.2" stroke="#ffffff" stroke-opacity="${unlocked?'.62':'.26'}" stroke-width="1.8"/>`;
    }else if(id==='sess_50'){
      emblem=`
        <rect x="37" y="29" width="46" height="5" rx="2.2" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.1"/>
        <line x1="43.5" y1="34" x2="43.5" y2="66" stroke="url(#${gId}-metal)" stroke-width="4.6"/>
        <line x1="76.5" y1="34" x2="76.5" y2="66" stroke="url(#${gId}-metal)" stroke-width="4.6"/>
        <path d="M43.5 41 L50 34 M76.5 41 L70 34" stroke="url(#${gId}-metal)" stroke-width="2.6"/>
        <line x1="53" y1="34" x2="53" y2="48" stroke="url(#${gId}-metal)" stroke-width="2.2"/>
        <line x1="67" y1="34" x2="67" y2="48" stroke="url(#${gId}-metal)" stroke-width="2.2"/>
        <circle cx="53" cy="53.5" r="5.6" fill="url(#${gId}-core)" stroke="url(#${gId}-accent)" stroke-width="3.2"/>
        <circle cx="67" cy="53.5" r="5.6" fill="url(#${gId}-core)" stroke="url(#${gId}-accent)" stroke-width="3.2"/>`;
    }else{
      emblem=`
        <rect x="44" y="26" width="32" height="4.8" rx="1.8" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1"/>
        <rect x="44" y="65" width="32" height="4.8" rx="1.8" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1"/>
        <line x1="47.2" y1="30.8" x2="47.2" y2="65" stroke="url(#${gId}-metal)" stroke-opacity=".65" stroke-width="1.8"/>
        <line x1="72.8" y1="30.8" x2="72.8" y2="65" stroke="url(#${gId}-metal)" stroke-opacity=".65" stroke-width="1.8"/>
        <path d="M49.5 30.8 H70.5 L62.4 47.9 L70.5 65 H49.5 L57.6 47.9 Z" fill="url(#${gId}-core)" stroke="url(#${gId}-metal)" stroke-width="2.6"/>
        <path d="M53.8 34.5 H66.2 L60 44.5 Z" fill="url(#${gId}-accent)" fill-opacity=".68"/>
        <path d="M52 62.6 H68 L60 51.8 Z" fill="url(#${gId}-accent)" fill-opacity=".95"/>
        <line x1="60" y1="44.5" x2="60" y2="52" stroke="url(#${gId}-accent)" stroke-width="1.7"/>`;
    }
  }else if(m==='streak'){
    // Kategorie 2: Konstanz -> Skulptiertes Hexagon mit Lorbeer & Metall-Flügeln + Banner
    frame=`
      ${laurelPair(52)}
      ${id==='streak_7'||id==='streak_30'?wingPair(48,id==='streak_30'?0.98:0.94):''}
      <polygon points="60,8 96,29 96,72 60,93 24,72 24,29" fill="#05070b" fill-opacity=".52" transform="translate(0 3)"/>
      <polygon points="60,8 96,29 96,72 60,93 24,72 24,29" fill="url(#${gId}-rim)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
      <polygon points="60,13.5 90.8,31.5 90.8,69.5 60,87.5 29.2,69.5 29.2,31.5" fill="url(#${gId}-core)" stroke="url(#${gId}-rim-inv)" stroke-width="1.5"/>
      <polygon points="60,18 86.5,33.8 86.5,67.2 60,83 33.5,67.2 33.5,33.8" fill="url(#${gId}-vig)" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity="${unlocked?pal.bevelOp:'.18'}" stroke-width="1.15"/>
      <path d="M30 32.5 L60 15 L80 26.8 L30 57 Z" fill="#ffffff" fill-opacity="${unlocked?'.06':'.025'}"/>
      ${rivet(60,14.5,1.6)}${rivet(32,33,1.35)}${rivet(88,33,1.35)}
      ${bottomBanner(76,false)}`;

    if(id==='streak_3'){
      emblem=`
        <line x1="34" y1="65" x2="86" y2="65" stroke="url(#${gId}-accent)" stroke-width="2.6"/>
        <circle cx="75.5" cy="36" r="4.6" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width="1"/>
        <path d="M70 40.5 C67.8 39.2 64.5 39.8 60.8 41.8 L46 51 L34 59.5 L36.8 62.6 L48.5 55.5 L62 49.5 L69.5 46 Z" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width="1"/>
        <path d="M67 45.5 L71 63.5" stroke="url(#${gId}-metal)" stroke-width="4.6"/>
        <path d="M69 41 L47.5 51.2" stroke="url(#${gId}-accent)" stroke-opacity=".85" stroke-width="2"/>`;
    }else if(id==='streak_7'){
      emblem=`
        <path d="M49.5 39 C47 26 52 21 60 21 C68 21 73 26 70.5 39" stroke="#090c12" stroke-opacity=".58" stroke-width="7.2"/>
        <path d="M49.5 39 C47 26 52 21 60 21 C68 21 73 26 70.5 39" stroke="url(#${gId}-metal)" stroke-width="5.2"/>
        <path d="M49.8 38.4 C47.6 26.8 52.2 21.8 60 21.8" stroke="#ffffff" stroke-opacity="${unlocked?'.58':'.24'}" stroke-width="1.6"/>
        <path d="M46.5 37.5 H73.5 C79.8 42.2 81.5 52 78.2 61 C75.8 67.2 71.2 70.5 66.2 71.5 H53.8 C48.8 70.5 44.2 67.2 41.8 61 C38.5 52 40.2 42.2 46.5 37.5 Z" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".6" stroke-width="1.4"/>
        <path d="M60 38.2 H72.8 C78.6 42.8 80.2 51.8 77.2 60.4 C75 66 70.6 69.2 65.8 70.2 H60 Z" fill="url(#${gId}-shade)" fill-opacity=".46"/>
        <circle cx="60" cy="54.8" r="11.8" fill="url(#${gId}-core)" stroke="url(#${gId}-accent)" stroke-width="2.2"/>
        <path d="M62.4 46.6 L55.4 55.6 H60.2 L57.8 63 L65 53.6 H60.2 Z" fill="url(#${gId}-accent)"/>`;
    }else{
      // Crossed mini barbells behind precision stopwatch (streak_30, inspired by IRON WILL)
      emblem=`
        <g stroke="url(#${gId}-metal)" stroke-linecap="round">
          <line x1="39" y1="31" x2="81" y2="69" stroke="#090c12" stroke-opacity=".5" stroke-width="6"/>
          <line x1="81" y1="31" x2="39" y2="69" stroke="#090c12" stroke-opacity=".5" stroke-width="6"/>
          <line x1="39" y1="31" x2="81" y2="69" stroke-width="3.6"/>
          <line x1="81" y1="31" x2="39" y2="69" stroke-width="3.6"/>
          <rect x="35" y="29" width="6" height="10" rx="1.5" transform="rotate(-43 38 34)" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width=".9"/>
          <rect x="79" y="61" width="6" height="10" rx="1.5" transform="rotate(-43 82 66)" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width=".9"/>
          <rect x="79" y="29" width="6" height="10" rx="1.5" transform="rotate(43 82 34)" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width=".9"/>
          <rect x="35" y="61" width="6" height="10" rx="1.5" transform="rotate(43 38 66)" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width=".9"/>
        </g>
        <rect x="54.8" y="25.2" width="10.4" height="3.8" rx="1.5" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width=".9"/>
        <line x1="60" y1="29" x2="60" y2="33" stroke="url(#${gId}-metal)" stroke-width="3.6"/>
        <circle cx="60" cy="50" r="17.2" fill="url(#${gId}-core)" stroke="url(#${gId}-metal)" stroke-width="3.6"/>
        <circle cx="60" cy="50" r="13.2" fill="url(#${gId}-vig)" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity=".35" stroke-width="1.2"/>
        <path d="M60 39.2 V41.6 M60 58.4 V60.8 M49.2 50 H51.6 M68.4 50 H70.8" stroke="url(#${gId}-metal)" stroke-width="1.6"/>
        <path d="M60 50 V41.5 M60 50 L67.2 54.4" stroke="url(#${gId}-accent)" stroke-width="3"/>
        <circle cx="60" cy="50" r="2.5" fill="url(#${gId}-metal)"/>`;
    }
  }else if(m==='minutes'){
    // Kategorie 3: Dauer / Volumen -> Massives Zahnrad- & Lorbeer-Siegel (MORGEN-KRIEGER Stil)
    const teeth=[];
    for(let k=0;k<16;k++){
      const ang=(k/16)*Math.PI*2;
      teeth.push(`<rect x="55.2" y="6.5" width="9.6" height="9" rx="1.6" transform="rotate(${(ang*180/Math.PI).toFixed(1)} 60 51)"/>`);
    }
    frame=`
      <g fill="#05070b" fill-opacity=".48" transform="translate(0 2.5)">${teeth.join('')}<circle cx="60" cy="51" r="39.5"/></g>
      <g fill="url(#${gId}-rim)" stroke="#090c12" stroke-opacity=".58" stroke-width="1.1">${teeth.join('')}</g>
      <circle cx="60" cy="51" r="39" fill="url(#${gId}-rim)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
      <circle cx="60" cy="51" r="32.5" fill="url(#${gId}-core)" stroke="url(#${gId}-rim-inv)" stroke-width="1.6"/>
      <circle cx="60" cy="51" r="27" fill="url(#${gId}-vig)" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity="${unlocked?pal.bevelOp:'.20'}" stroke-width="1.2"/>
      ${isSilverPlus?wingPair(49,0.92):''}
      ${laurelPair(50)}
      ${bottomBanner(76,false)}`;

    if(id==='min_60'){
      emblem=`
        <polygon points="60,31 65.2,43 78.2,44.4 68.5,53.2 71.1,66 60,59.4 48.9,66 51.5,53.2 41.8,44.4 54.8,43" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.3"/>
        <polygon points="60,31 60,50 54.8,43" fill="#ffffff" fill-opacity="${unlocked?'.36':'.16'}"/>
        <polygon points="60,50 65.2,43 78.2,44.4" fill="url(#${gId}-shade)" fill-opacity=".35"/>
        <polygon points="60,50 68.5,53.2 71.1,66 60,59.4" fill="url(#${gId}-shade)" fill-opacity=".46"/>`;
    }else if(id==='min_300'){
      emblem=`
        <circle cx="60" cy="50" r="18.5" fill="url(#${gId}-core)" stroke="url(#${gId}-metal)" stroke-width="3.2"/>
        <path d="M46.5 58 A15.6 15.6 0 1 1 73.5 58" stroke="url(#${gId}-accent)" stroke-width="3.6"/>
        <path d="M60 35 V38.5 M45.5 48 H49 M71 48 H74.5" stroke="url(#${gId}-metal)" stroke-width="1.9"/>
        <path d="M60 51.5 L68.8 41.5" stroke="url(#${gId}-metal)" stroke-width="3.2"/>
        <circle cx="60" cy="51.5" r="3.4" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".5" stroke-width="1"/>`;
    }else{
      emblem=`
        <path d="M43 58 L39.5 39 L50 46.5 L60 33 L70 46.5 L80.5 39 L77 58 Z" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.5"/>
        <polygon points="60,33 60,58 77,58 80.5,39 70,46.5" fill="url(#${gId}-shade)" fill-opacity=".38"/>
        <circle cx="60" cy="32" r="2.5" fill="url(#${gId}-metal)"/>
        <circle cx="39.5" cy="38.2" r="2.1" fill="url(#${gId}-metal)"/>
        <circle cx="80.5" cy="38.2" r="2.1" fill="url(#${gId}-metal)"/>
        <rect x="43.5" y="60.5" width="33" height="4.6" rx="1.6" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".5" stroke-width=".9"/>`;
    }
  }else{
    // Kategorie 4: Modi & enthüllte Geheim-Abzeichen -> Genietete Rauten-Stahlplatte (1000 REPS Stil)
    frame=`
      <rect x="26" y="19" width="68" height="68" rx="4" fill="#05070b" fill-opacity=".46" transform="translate(0 3)"/>
      <rect x="26" y="19" width="68" height="68" rx="4" fill="url(#${gId}-rim-inv)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
      <polygon points="60,6 104,51 60,96 16,51" fill="#05070b" fill-opacity=".5" transform="translate(0 3)"/>
      <polygon points="60,6 104,51 60,96 16,51" fill="url(#${gId}-rim)" stroke="#090c12" stroke-opacity=".65" stroke-width="1.3"/>
      <polygon points="60,13.5 96.5,51 60,88.5 23.5,51" fill="url(#${gId}-core)" stroke="url(#${gId}-rim-inv)" stroke-width="1.5"/>
      <polygon points="60,19 91,51 60,83 29,51" fill="url(#${gId}-vig)" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity="${unlocked?pal.bevelOp:'.20'}" stroke-width="1.15"/>
      ${isSilverPlus?wingPair(50,0.88):''}
      ${rivet(60,14,1.9)}${rivet(96,51,1.9)}${rivet(24,51,1.9)}${rivet(32,25,1.6)}${rivet(88,25,1.6)}
      ${bottomBanner(76,false)}`;

    if(id==='modes_2'){
      emblem=`
        <polygon points="60,31 76,51 60,71 44,51" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.4"/>
        <polygon points="60,31 76,51 60,71" fill="url(#${gId}-shade)" fill-opacity=".42"/>
        <line x1="60" y1="31.5" x2="60" y2="70.5" stroke="#ffffff" stroke-opacity="${unlocked?'.42':'.18'}" stroke-width="1.4"/>`;
    }else if(id==='modes_3'){
      emblem=`
        <polygon points="60,30 78.5,62.5 41.5,62.5" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width="1.5"/>
        <polygon points="60,30 78.5,62.5 60,52" fill="url(#${gId}-shade)" fill-opacity=".42"/>
        <circle cx="60" cy="51.5" r="4.2" fill="url(#${gId}-core)" stroke="url(#${gId}-metal)" stroke-width="1.6"/>`;
    }else if(m==='early'){
      emblem=`
        <line x1="41" y1="59" x2="79" y2="59" stroke="url(#${gId}-metal)" stroke-width="3.2"/>
        <path d="M46.5 59 A13.5 13.5 0 0 1 73.5 59" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".5" stroke-width="1.5"/>
        <line x1="60" y1="33" x2="60" y2="40" stroke="url(#${gId}-metal)" stroke-width="2.8"/>
        <line x1="45.8" y1="39.5" x2="50.4" y2="44.1" stroke="url(#${gId}-metal)" stroke-width="2.4"/>
        <line x1="74.2" y1="39.5" x2="69.6" y2="44.1" stroke="url(#${gId}-metal)" stroke-width="2.4"/>`;
    }else if(id==='early_quit'){
      emblem=`
        <g transform="translate(0 2)" opacity=".48">
          <rect x="55" y="25.5" width="10" height="4.2" rx="1.6" fill="#05070b"/>
          <circle cx="60" cy="51.5" r="16.8" fill="#05070b"/>
        </g>
        <rect x="54.8" y="25" width="10.4" height="3.8" rx="1.5" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1"/>
        <line x1="60" y1="28.8" x2="60" y2="33.5" stroke="url(#${gId}-metal)" stroke-width="3.6"/>
        <line x1="72.5" y1="35" x2="75.8" y2="31.7" stroke="url(#${gId}-metal)" stroke-width="3.2"/>
        <circle cx="60" cy="51" r="16.6" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
        <circle cx="60" cy="51" r="13.2" fill="url(#${gId}-core)" stroke="url(#${gId}-rim-inv)" stroke-width="1.4"/>
        <circle cx="60" cy="51" r="11.2" fill="url(#${gId}-vig)" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity=".28" stroke-width=".9"/>
        <path d="M60 41 V43 M60 59 V61 M50 51 H52 M68 51 H70" stroke="url(#${gId}-metal)" stroke-opacity=".72" stroke-width="1.4"/>
        <rect x="52.4" y="43.8" width="5.2" height="14.4" rx="1.4" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width="1"/>
        <line x1="53.6" y1="45" x2="53.6" y2="57" stroke="#ffffff" stroke-opacity="${unlocked?'.44':'.16'}" stroke-width="1"/>
        <rect x="62.4" y="43.8" width="5.2" height="14.4" rx="1.4" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".55" stroke-width="1"/>
        <line x1="63.6" y1="45" x2="63.6" y2="57" stroke="#ffffff" stroke-opacity="${unlocked?'.44':'.16'}" stroke-width="1"/>
        <line x1="45.2" y1="66.2" x2="75.2" y2="36.2" stroke="#090c12" stroke-opacity=".62" stroke-width="5.2"/>
        <line x1="45.2" y1="65.8" x2="75.2" y2="35.8" stroke="url(#${gId}-accent)" stroke-width="2.9"/>
        <line x1="46.2" y1="64.8" x2="74.2" y2="36.8" stroke="#ffffff" stroke-opacity="${unlocked?'.52':'.18'}" stroke-width=".9"/>`;
    }else if(id==='lightweight'){
      emblem=`
        <path d="M76 28.5 C57 31 44.5 44.5 41.5 66.5 C55.5 63.5 68.5 52.5 76 28.5 Z" fill="#05070b" fill-opacity=".48" transform="translate(0 2.5)"/>
        <path d="M76 28.5 C57 31 44.5 44.5 41.5 66.5 C55.5 63.5 68.5 52.5 76 28.5 Z" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".60" stroke-width="1.4"/>
        <path d="M75.5 29 C65 44 54 55 42.5 65.5 C55.5 62.8 68 52 75.5 29 Z" fill="url(#${gId}-shade)" fill-opacity=".46"/>
        <path d="M73.5 30.8 C60 33.8 50 43.2 44.8 58.2" stroke="#ffffff" stroke-opacity="${unlocked?'.44':'.16'}" stroke-width="1.3"/>
        <path d="M38.5 70 L74.2 30.5" stroke="#090c12" stroke-opacity=".55" stroke-width="4.4"/>
        <path d="M38.5 70 L74.2 30.5" stroke="url(#${gId}-metal)" stroke-width="2.6"/>
        <path d="M39.5 69 L72 32.5" stroke="#ffffff" stroke-opacity="${unlocked?'.50':'.20'}" stroke-width=".9"/>
        <path d="M56.5 39.2 L65.8 39.0 M51.2 47.0 L62.8 46.2 M46.5 55.2 L58.2 54.0 M59.5 49.2 L62.5 52.5 M52.0 56.5 L55.0 59.5" stroke="#090c12" stroke-opacity=".48" stroke-width="1.35"/>`;
    }else if(id==='heavyweight'){
      emblem=`
        <g transform="translate(0 2.5)" fill="#05070b" fill-opacity=".50">
          <rect x="28" y="48.2" width="64" height="5.4" rx="1.6"/>
          <rect x="36" y="32.5" width="10" height="36.5" rx="2.4"/>
          <rect x="74" y="32.5" width="10" height="36.5" rx="2.4"/>
          <rect x="30" y="38.5" width="6" height="24.5" rx="1.8"/>
          <rect x="84" y="38.5" width="6" height="24.5" rx="1.8"/>
        </g>
        <rect x="28" y="48" width="64" height="5.6" rx="1.8" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".58" stroke-width="1.1"/>
        <line x1="46.5" y1="49.5" x2="73.5" y2="49.5" stroke="#ffffff" stroke-opacity="${unlocked?'.50':'.18'}" stroke-width="1"/>
        <path d="M52 48.2 V53.4 M55.5 48.2 V53.4 M64.5 48.2 V53.4 M68 48.2 V53.4" stroke="#090c12" stroke-opacity=".42" stroke-width=".9"/>
        <rect x="36" y="32.5" width="9.8" height="36.5" rx="2.4" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.25"/>
        <rect x="40.8" y="33.5" width="4.4" height="34.5" rx="1" fill="url(#${gId}-shade)" fill-opacity=".38"/>
        <line x1="38.2" y1="34.8" x2="38.2" y2="66.8" stroke="#ffffff" stroke-opacity="${unlocked?'.42':'.16'}" stroke-width="1.1"/>
        <rect x="74.2" y="32.5" width="9.8" height="36.5" rx="2.4" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.25"/>
        <rect x="79" y="33.5" width="4.4" height="34.5" rx="1" fill="url(#${gId}-shade)" fill-opacity=".38"/>
        <line x1="76.4" y1="34.8" x2="76.4" y2="66.8" stroke="#ffffff" stroke-opacity="${unlocked?'.42':'.16'}" stroke-width="1.1"/>
        <rect x="30" y="38.5" width="6" height="24.5" rx="1.8" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".58" stroke-width="1.1"/>
        <line x1="31.8" y1="40.5" x2="31.8" y2="60.8" stroke="#ffffff" stroke-opacity="${unlocked?'.44':'.18'}" stroke-width=".9"/>
        <rect x="84" y="38.5" width="6" height="24.5" rx="1.8" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".58" stroke-width="1.1"/>
        <line x1="85.8" y1="40.5" x2="85.8" y2="60.8" stroke="#ffffff" stroke-opacity="${unlocked?'.44':'.18'}" stroke-width=".9"/>
        <rect x="45.8" y="45" width="3" height="11.6" rx="1" fill="url(#${gId}-rim-inv)" stroke="#090c12" stroke-opacity=".52" stroke-width=".85"/>
        <rect x="71.2" y="45" width="3" height="11.6" rx="1" fill="url(#${gId}-rim-inv)" stroke="#090c12" stroke-opacity=".52" stroke-width=".85"/>`;
    }else if(id==='bar_duty'){
      emblem=`
        <g transform="translate(0 2.5)" opacity=".50">
          <line x1="34" y1="34.5" x2="86" y2="34.5" stroke="#05070b" stroke-width="7"/>
          <circle cx="47.5" cy="56.5" r="7.2" fill="none" stroke="#05070b" stroke-width="5.2"/>
          <circle cx="72.5" cy="56.5" r="7.2" fill="none" stroke="#05070b" stroke-width="5.2"/>
        </g>
        <line x1="34" y1="34.5" x2="86" y2="34.5" stroke="#090c12" stroke-opacity=".62" stroke-width="6.8"/>
        <line x1="34" y1="34.5" x2="86" y2="34.5" stroke="url(#${gId}-metal)" stroke-width="4.4"/>
        <line x1="35.5" y1="33.2" x2="84.5" y2="33.2" stroke="#ffffff" stroke-opacity="${unlocked?'.56':'.22'}" stroke-width="1.1"/>
        <rect x="44.8" y="31.2" width="5.4" height="6.8" rx="1.4" fill="url(#${gId}-rim-inv)" stroke="#090c12" stroke-opacity=".58" stroke-width=".9"/>
        <rect x="69.8" y="31.2" width="5.4" height="6.8" rx="1.4" fill="url(#${gId}-rim-inv)" stroke="#090c12" stroke-opacity=".58" stroke-width=".9"/>
        ${rivet(47.5,34.6,1.1)}${rivet(72.5,34.6,1.1)}
        <rect x="45.8" y="37.8" width="3.4" height="12.2" rx="1" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".52" stroke-width=".85"/>
        <rect x="70.8" y="37.8" width="3.4" height="12.2" rx="1" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".52" stroke-width=".85"/>
        <circle cx="47.5" cy="56.5" r="7.2" fill="none" stroke="#090c12" stroke-opacity=".62" stroke-width="5.6"/>
        <circle cx="47.5" cy="56.5" r="7.2" fill="none" stroke="url(#${gId}-accent)" stroke-width="3.4"/>
        <path d="M42.8 52.8 A7.2 7.2 0 0 1 51.8 51.8" fill="none" stroke="#ffffff" stroke-opacity="${unlocked?'.52':'.20'}" stroke-width="1"/>
        <circle cx="72.5" cy="56.5" r="7.2" fill="none" stroke="#090c12" stroke-opacity=".62" stroke-width="5.6"/>
        <circle cx="72.5" cy="56.5" r="7.2" fill="none" stroke="url(#${gId}-accent)" stroke-width="3.4"/>
        <path d="M67.8 52.8 A7.2 7.2 0 0 1 76.8 51.8" fill="none" stroke="#ffffff" stroke-opacity="${unlocked?'.52':'.20'}" stroke-width="1"/>`;
    }else if(id==='rope_rhythm'){
      emblem=`
        <path d="M40 54 C40 24.5 80 24.5 80 54 C80 65.5 40 65.5 40 54" fill="none" stroke="#05070b" stroke-opacity=".48" stroke-width="5.8" transform="translate(0 2.5)"/>
        <path d="M40 54 C40 24.5 80 24.5 80 54 C80 65.5 40 65.5 40 54" fill="none" stroke="#090c12" stroke-opacity=".62" stroke-width="5.6"/>
        <path d="M40 54 C40 24.5 80 24.5 80 54 C80 65.5 40 65.5 40 54" fill="none" stroke="url(#${gId}-accent)" stroke-width="3.4"/>
        <path d="M42.5 44 C46.5 29.5 73.5 29.5 77.5 44" fill="none" stroke="#ffffff" stroke-opacity="${unlocked?'.46':'.16'}" stroke-width="1"/>
        <path d="M49 51 Q60 39 71 51" fill="none" stroke="url(#${gId}-metal)" stroke-opacity=".75" stroke-width="2" stroke-dasharray="3.2 2.4"/>
        <rect x="36.2" y="51.2" width="7.6" height="15.2" rx="2.6" fill="#05070b" fill-opacity=".46" transform="translate(0 2)"/>
        <rect x="36.2" y="51.2" width="7.6" height="15.2" rx="2.6" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.2"/>
        <path d="M37.4 55.2 H42.6 M37.4 58.8 H42.6 M37.4 62.4 H42.6" stroke="#090c12" stroke-opacity=".45" stroke-width="1"/>
        <rect x="37.2" y="48.8" width="5.6" height="3" rx="1" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width=".8"/>
        <rect x="76.2" y="51.2" width="7.6" height="15.2" rx="2.6" fill="#05070b" fill-opacity=".46" transform="translate(0 2)"/>
        <rect x="76.2" y="51.2" width="7.6" height="15.2" rx="2.6" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.2"/>
        <path d="M77.4 55.2 H82.6 M77.4 58.8 H82.6 M77.4 62.4 H82.6" stroke="#090c12" stroke-opacity=".45" stroke-width="1"/>
        <rect x="77.2" y="48.8" width="5.6" height="3" rx="1" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".55" stroke-width=".8"/>`;
    }else if(id==='db_commuter'){
      emblem=`
        <g transform="rotate(-32 60 51)">
          <g transform="translate(0 2.6)" fill="#05070b" fill-opacity=".50">
            <rect x="43" y="47.8" width="34" height="6.4" rx="1.8"/>
            <polygon points="35.5,38 44,38 46.5,51 44,64 35.5,64 33,51"/>
            <polygon points="76,38 84.5,38 87,51 84.5,64 76,64 73.5,51"/>
          </g>
          <rect x="43" y="47.6" width="34" height="6.8" rx="1.8" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".6" stroke-width="1.1"/>
          <line x1="48" y1="49.2" x2="72" y2="49.2" stroke="#ffffff" stroke-opacity="${unlocked?'.52':'.20'}" stroke-width="1"/>
          <path d="M52.5 47.8 V54.2 M56.5 47.8 V54.2 M63.5 47.8 V54.2 M67.5 47.8 V54.2" stroke="#090c12" stroke-opacity=".38" stroke-width=".9"/>
          <polygon points="35.5,37.8 44,37.8 46.5,51 44,64.2 35.5,64.2 33,51" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
          <polygon points="39.8,38.4 43.8,38.4 46,51 43.8,63.6 39.8,63.6" fill="url(#${gId}-shade)" fill-opacity=".40"/>
          <polygon points="37.2,41.8 42.4,41.8 43.8,51 42.4,60.2 37.2,60.2 35.8,51" fill="none" stroke="#ffffff" stroke-opacity="${unlocked?'.36':'.14'}" stroke-width=".95"/>
          <polygon points="76,37.8 84.5,37.8 87,51 84.5,64.2 76,64.2 73.5,51" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.3"/>
          <polygon points="80.2,38.4 84.2,38.4 86.4,51 84.2,63.6 80.2,63.6" fill="url(#${gId}-shade)" fill-opacity=".40"/>
          <polygon points="77.6,41.8 82.8,41.8 84.2,51 82.8,60.2 77.6,60.2 76.2,51" fill="none" stroke="#ffffff" stroke-opacity="${unlocked?'.36':'.14'}" stroke-width=".95"/>
        </g>`;
    }else if(id==='mixed_bag'){
      emblem=`
        <polygon points="60,31 76,58.5 44,58.5" fill="none" stroke="#05070b" stroke-opacity=".48" stroke-width="6.2" transform="translate(0 2.4)"/>
        <polygon points="60,31 76,58.5 44,58.5" fill="none" stroke="#090c12" stroke-opacity=".58" stroke-width="5.6"/>
        <polygon points="60,31 76,58.5 44,58.5" fill="none" stroke="url(#${gId}-metal)" stroke-width="3.2"/>
        <polygon points="60,35.5 72.5,56.5 47.5,56.5" fill="none" stroke="${unlocked?pal.bevel:'#94a3b8'}" stroke-opacity=".35" stroke-width="1"/>
        ${rivet(60,49,2.3)}
        <circle cx="60" cy="31" r="7.2" fill="#05070b" fill-opacity=".45" transform="translate(0 2)"/>
        <circle cx="60" cy="31" r="7" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.25"/>
        <circle cx="60" cy="31" r="4.2" fill="url(#${gId}-core)" stroke="#ffffff" stroke-opacity="${unlocked?'.46':'.18'}" stroke-width=".95"/>
        <circle cx="44" cy="58.5" r="7.2" fill="#05070b" fill-opacity=".45" transform="translate(0 2)"/>
        <circle cx="44" cy="58.5" r="7" fill="url(#${gId}-metal)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.25"/>
        <circle cx="44" cy="58.5" r="4.2" fill="url(#${gId}-core)" stroke="#ffffff" stroke-opacity="${unlocked?'.42':'.16'}" stroke-width=".95"/>
        <circle cx="76" cy="58.5" r="7.2" fill="#05070b" fill-opacity=".45" transform="translate(0 2)"/>
        <circle cx="76" cy="58.5" r="7" fill="url(#${gId}-shade)" stroke="url(#${gId}-accent)" stroke-width="1.8"/>
        <circle cx="76" cy="58.5" r="4.2" fill="url(#${gId}-core)" stroke="url(#${gId}-metal)" stroke-width="1"/>`;
    }else if(id==='iron_streak'){
      emblem=`
        <g transform="translate(0 2.4)" opacity=".48" fill="none" stroke="#05070b" stroke-width="6.6">
          <rect x="36.5" y="42.5" width="23.5" height="17" rx="8.5"/>
          <rect x="60" y="42.5" width="23.5" height="17" rx="8.5"/>
        </g>
        <rect x="36.5" y="42.5" width="23.5" height="17" rx="8.5" fill="none" stroke="#090c12" stroke-opacity=".64" stroke-width="6.6"/>
        <rect x="36.5" y="42.5" width="23.5" height="17" rx="8.5" fill="none" stroke="url(#${gId}-metal)" stroke-width="4.2"/>
        <path d="M40.5 46.2 H54" stroke="#ffffff" stroke-opacity="${unlocked?'.52':'.20'}" stroke-width="1.1"/>
        <rect x="60" y="42.5" width="23.5" height="17" rx="8.5" fill="none" stroke="#090c12" stroke-opacity=".64" stroke-width="6.6"/>
        <rect x="60" y="42.5" width="23.5" height="17" rx="8.5" fill="none" stroke="url(#${gId}-accent)" stroke-width="4.2"/>
        <path d="M64.5 46.2 H78.5" stroke="#ffffff" stroke-opacity="${unlocked?'.48':'.18'}" stroke-width="1.1"/>
        <path d="M55 42.5 H60" stroke="url(#${gId}-metal)" stroke-width="4.2"/>
        <path d="M64.2 31.5 L53.5 50.8 H60.2 L55.8 70.5 L67.8 47.6 H60.8 Z" fill="#05070b" fill-opacity=".52" transform="translate(0 2)"/>
        <path d="M64.2 31.5 L53.5 50.8 H60.2 L55.8 70.5 L67.8 47.6 H60.8 Z" fill="url(#${gId}-accent)" stroke="#090c12" stroke-opacity=".62" stroke-width="1.25"/>
        <path d="M64.2 31.5 L60.8 47.6 H67.8 L55.8 70.5 L60.2 50.8" fill="url(#${gId}-shade)" fill-opacity=".34"/>
        <path d="M62.4 36.2 L55.6 49.4" stroke="#ffffff" stroke-opacity="${unlocked?'.58':'.22'}" stroke-width="1.1"/>`;
    }else{
      emblem=`
        <path d="M44.5 49 L60 34.5 L75.5 49" stroke="#090c12" stroke-opacity=".5" stroke-width="6.5"/>
        <path d="M44.5 49 L60 34.5 L75.5 49" stroke="url(#${gId}-accent)" stroke-width="4.4"/>
        <path d="M44.5 62 L60 47.5 L75.5 62" stroke="#090c12" stroke-opacity=".5" stroke-width="6.5"/>
        <path d="M44.5 62 L60 47.5 L75.5 62" stroke="url(#${gId}-metal)" stroke-width="4.4"/>`;
    }
  }

  const techFrame=`<g pointer-events="none"><polygon points="34,4 86,4 114,30 114,82 86,108 34,108 6,82 6,30" stroke="${unlocked?'var(--accent,'+pal.bevel+')':'#64748b'}" stroke-opacity="${unlocked?'.28':'.14'}" stroke-width="1.05"/></g>`;
  return `<svg viewBox="0 0 120 112" width="${w}" height="${h}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${defs}${techFrame}${frame}${emblem}</svg>`;
}
export function fmtAchUnlockDate(iso){
  const d=new Date(iso);
  if(Number.isNaN(d.getTime()))return '';
  try{
    return d.toLocaleDateString(EmomI18n.getDateLocale(),{day:'2-digit',month:'2-digit',year:'numeric'});
  }catch(_){
    return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()}`;
  }
}
export function markAchievementSeen(achId){
  if(!achId)return false;
  const st=loadAchievementsState();
  if(!st.unlocked[achId]||st.seen[achId])return false;
  st.seen[achId]=true;
  saveAchievementsState(st);
  return true;
}

export function evaluateAchievementsAndChallenges({awardBonus=false,reconcile=false,now=Date.now()}={}){
  const m=computeAchievementsMetrics(now);
  const st=loadAchievementsState();
  const nowIso=new Date(now).toISOString();
  let bonusXpAwarded=0;

  for(const def of ACH_DEFS){
    const val=Math.max(0,Number(m[def.metric])||0);
    const earned=val>=def.target;
    if(earned){
      if(!st.unlocked[def.id]){
        st.unlocked[def.id]=nowIso;
        if(reconcile)st.seen[def.id]=true;
      }
    }else if(reconcile){
      delete st.unlocked[def.id];
      delete st.seen[def.id];
    }
  }

  for(const ch of m.challenges){
    const done=ch.current>=ch.target;
    if(done&&!st.challenges[ch.id]){
      st.challenges[ch.id]={xp:ch.xp,at:nowIso};
      if(awardBonus){
        const res=GamificationEngine.awardChallengeBonusXp(ch.xp);
        if(res&&res.added)bonusXpAwarded+=res.added;
      }
    }
  }

  saveAchievementsState(st);
  return {metrics:m,state:st,bonusXpAwarded};
}
export function reconcileAchievementsWithHistory(opts={}){
  return evaluateAchievementsAndChallenges({awardBonus:false,reconcile:true,now:opts.now||Date.now()});
}
