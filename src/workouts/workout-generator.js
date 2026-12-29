/**
 * Rule-based workout generator for EMOM, Interval, AMRAP, and mixed plans.
 */
import { state } from "../core/state.js";
import { $, esc, fisherYatesShuffle } from "../core/utils.js";
import { t, modeLabel, exNameLabel } from "../data/defaults.js";
import { EX_DB, GEN_EQUIP_KEYS, getExEquip, normalizeEquipSelection, findEx } from "../data/exercises.js";
import { getSymbolSvg } from "../ui/components/icons.js";
import { triggerHaptic } from "../audio/haptics.js";
import { toast } from "../ui/components/toast.js";
import { render } from "../ui/screens/train-screen.js";
import { DEF } from "../data/defaults.js";
import { LIMITS } from "../data/defaults.js";

const _genLastByKey=new Map();

export function generateCalisthenicsWorkout(opts={}){
  const rawLvl=Number(opts.level);
  const level=Number.isFinite(rawLvl)?Math.max(1,Math.min(4,Math.round(rawLvl))):2;
  const equipment=normalizeEquipSelection(opts.equipment);
  const eqSet=new Set(equipment);
  const isPureBodyweight=equipment.length===1&&equipment[0]==='bodyweight';
  const hasPullGear=eqSet.has('bar')||eqSet.has('dumbbell')||eqSet.has('kettlebell');
  const goal=(opts.goal==='strength'||opts.goal==='conditioning')?opts.goal:'balanced';
  const rawMin=Number(opts.minutes);
  const minutes=Number.isFinite(rawMin)?Math.max(4,Math.min(40,Math.round(rawMin))):12;
  const rawMode=(opts.mode==='emom'||opts.mode==='mix'||opts.mode==='tab'||opts.mode==='interval')?opts.mode:'tab';
  const genMode=rawMode==='interval'?'tab':rawMode;
  const pace=(opts.pace==='tight'||opts.pace==='relaxed')?opts.pace:'balanced';

  const primaryPool=EX_DB.filter(x=>getExEquip(x).some(t=>eqSet.has(t)));
  const bwFallbackPool=EX_DB.filter(x=>getExEquip(x).includes('bodyweight'));

  const useFive=minutes>=15||(goal==='conditioning'&&minutes>=10);
  let patternSeq;
  if(goal==='conditioning'){
    if(isPureBodyweight||!hasPullGear){
      patternSeq=useFive?['push','legs','cardio','core','cardio']:['push','legs','cardio','core'];
    }else{
      patternSeq=useFive?['pull','legs','cardio','push','core']:['pull','push','legs','cardio'];
    }
  }else if(goal==='strength'){
    patternSeq=useFive?['pull','push','legs','core','push']:['pull','push','legs','core'];
  }else{
    patternSeq=useFive?['pull','push','legs','core','cardio']:['pull','push','legs','core'];
  }

  const genKey=`${genMode}|${minutes}|${goal}|${level}|${pace}|${equipment.join(',')}`;
  const prevEntry=_genLastByKey.get(genKey)||null;
  const prevIds=new Set(prevEntry?prevEntry.ids:[]);
  const prevSig=prevEntry?prevEntry.sig:'';

  const buildCandidate=()=>{
    const usedIds=new Set();
    const usedGear=new Set();
    const list=[];
    for(let idx=0;idx<patternSeq.length;idx++){
      const pat=patternSeq[idx];
      const prevPat=list.length?list[list.length-1].pattern:'';
      let candidates=primaryPool.filter(x=>x.pattern===pat&&!usedIds.has(x.id)&&x.lvl<=level);
      if(!candidates.length)candidates=primaryPool.filter(x=>x.pattern===pat&&!usedIds.has(x.id));
      if(!candidates.length)candidates=primaryPool.filter(x=>!usedIds.has(x.id)&&x.pattern!==prevPat&&x.lvl<=level);
      if(!candidates.length)candidates=primaryPool.filter(x=>!usedIds.has(x.id));
      if(!candidates.length)candidates=bwFallbackPool.filter(x=>x.pattern===pat&&!usedIds.has(x.id)&&x.lvl<=level);
      if(!candidates.length)candidates=bwFallbackPool.filter(x=>!usedIds.has(x.id));
      if(!candidates.length)break;

      const shuffled=fisherYatesShuffle(candidates);
      const fresh=shuffled.filter(x=>!prevIds.has(x.id));
      const pool=fresh.length?fresh:shuffled;
      const selectedNonBw=equipment.filter(t=>t!=='bodyweight'&&!usedGear.has(t));
      const gearMatch=selectedNonBw.length
        ?pool.filter(x=>getExEquip(x).some(t=>selectedNonBw.includes(t)))
        :[];
      const pickPool=gearMatch.length?gearMatch:pool;
      const pick=pickPool[0];
      usedIds.add(pick.id);
      getExEquip(pick).forEach(t=>{if(t!=='bodyweight')usedGear.add(t);});
      list.push(pick);
    }
    return list;
  };

  let chosen=[];
  let bestScore=Infinity;
  const maxAttempts=prevEntry?24:1;
  for(let attempt=0;attempt<maxAttempts;attempt++){
    const cand=buildCandidate();
    const candIds=cand.map(x=>x.id);
    const sig=candIds.join(',');
    const overlap=prevIds.size?candIds.filter(id=>prevIds.has(id)).length:0;
    const sameOrderPenalty=sig===prevSig?100:0;
    const score=overlap+sameOrderPenalty;
    if(score<bestScore){
      bestScore=score;
      chosen=cand;
    }
    if(score===0)break;
  }

  const chosenIds=chosen.map(x=>x.id);
  _genLastByKey.set(genKey,{ids:chosenIds,sig:chosenIds.join(',')});

  const exCount=Math.max(1,chosen.length);
  const clampStep=(v,min,max,step)=>Math.max(min,Math.min(max,Math.round(v/step)*step));
  const tabTable={
    tight:{balanced:[45,15,30],strength:[45,20,45],conditioning:[40,15,20]},
    balanced:{balanced:[40,20,60],strength:[40,25,60],conditioning:[35,20,45]},
    relaxed:{balanced:[30,30,90],strength:[35,35,90],conditioning:[30,25,60]}
  };
  const emomTable={
    tight:{balanced:[50,10,10],strength:[50,10,10],conditioning:[45,15,15]},
    balanced:{balanced:[40,20,20],strength:[40,20,20],conditioning:[40,20,20]},
    relaxed:{balanced:[35,25,60],strength:[35,25,60],conditioning:[30,30,60]}
  };
  const [twRaw,trRaw,trsRaw]=tabTable[pace][goal];
  const w=clampStep(twRaw,LIMITS.tab.w[0],LIMITS.tab.w[1],LIMITS.tab.w[2]);
  const tabRe=clampStep(trRaw,LIMITS.tab.re[0],LIMITS.tab.re[1],LIMITS.tab.re[2]);
  const tabRs=clampStep(trsRaw,LIMITS.tab.rs[0],LIMITS.tab.rs[1],LIMITS.tab.rs[2]);
  const [eiRaw,erRaw,ersRaw]=emomTable[pace][goal];
  const iv=clampStep(eiRaw,LIMITS.emom.iv[0],LIMITS.emom.iv[1],LIMITS.emom.iv[2]);
  const emomRe=clampStep(erRaw,LIMITS.emom.re[0],LIMITS.emom.re[1],LIMITS.emom.re[2]);
  const emomRs=clampStep(ersRaw,LIMITS.emom.rs[0],LIMITS.emom.rs[1],LIMITS.emom.rs[2]);

  if(genMode==='emom'){
    const roundSec=exCount*iv+Math.max(0,exCount-1)*emomRe;
    const d=Math.max(LIMITS.emom.d[0],Math.min(LIMITS.emom.d[1],Math.round((minutes*60+emomRs)/(roundSec+emomRs))));
    const emomCfg={d,iv,re:emomRe,rs:emomRs};
    const tabFallback={d,w,re:tabRe,rs:tabRs};
    return {
      mode:'emom',
      ex:chosen.map(x=>x.name),
      exIds:chosen.map(x=>x.id),
      emom:emomCfg,
      interval:tabFallback,
      tab:tabFallback,
      mix:null,
      meta:{level,equipment,goal,minutes,pace,patterns:chosen.map(x=>x.pattern)}
    };
  }
  if(genMode==='mix'){
    const mixRs=pace==='tight'?30:pace==='relaxed'?90:60;
    const emomRoundSec=exCount*iv+Math.max(0,exCount-1)*emomRe;
    const tabRoundSec=exCount*w+Math.max(0,exCount-1)*tabRe;
    const avgRoundSec=(emomRoundSec+tabRoundSec)/2;
    const d=Math.max(2,Math.min(LIMITS.tab.d[1],Math.round((minutes*60+mixRs)/(avgRoundSec+mixRs))));
    const emomCfg={d,iv,re:emomRe,rs:mixRs};
    const tabCfg={d,w,re:tabRe,rs:mixRs};
    const mixPlan={d,emom:{iv,re:emomRe},tab:{w,re:tabRe},rs:mixRs,pace};
    return {
      mode:'mix',
      ex:chosen.map(x=>x.name),
      exIds:chosen.map(x=>x.id),
      emom:emomCfg,
      interval:tabCfg,
      tab:tabCfg,
      mix:mixPlan,
      meta:{level,equipment,goal,minutes,pace,patterns:chosen.map(x=>x.pattern)}
    };
  }
  const roundSec=exCount*w+Math.max(0,exCount-1)*tabRe;
  const d=Math.max(LIMITS.tab.d[0],Math.min(LIMITS.tab.d[1],Math.round((minutes*60+tabRs)/(roundSec+tabRs))));
  const tabCfg={d,w,re:tabRe,rs:tabRs};
  return {
    mode:'tab',
    ex:chosen.map(x=>x.name),
    exIds:chosen.map(x=>x.id),
    emom:{d,iv,re:emomRe,rs:emomRs},
    interval:tabCfg,
    tab:tabCfg,
    mix:null,
    meta:{level,equipment,goal,minutes,pace,patterns:chosen.map(x=>x.pattern)}
  };
}

export const GEN_LBL={
  mode:{tab:'Intervall',emom:'EMOM',mix:'Mix'},
  pace:{tight:'Knapp',balanced:'Ausgewogen',relaxed:'Erholsam'},
  level:{1:'Einsteiger',2:'Mittel',3:'Fortgeschritten',4:'Pro'},
  equipment:{bodyweight:'Bodyweight',bar:'Klimmzugstange',kettlebell:'Kettlebell',dumbbell:'Kurzhantel'},
  goal:{balanced:'Ausgewogen',strength:'Kraft',conditioning:'Kondition'}
};
export function formatEquipSummary(list){
  const eq=normalizeEquipSelection(list);
  if(eq.length<=2)return eq.map(k=>GEN_LBL.equipment[k]||k).join(' + ');
  return `${GEN_LBL.equipment[eq[0]]||eq[0]} + ${eq.length-1} weitere`;
}
export function renderGeneratorCard(){
  const host=$('#gen-wrap');
  if(!host)return;
  if(state.genCfg.mode!=='emom'&&state.genCfg.mode!=='mix'&&state.genCfg.mode!=='tab')state.genCfg.mode='emom';
  if(state.genCfg.pace!=='tight'&&state.genCfg.pace!=='relaxed'&&state.genCfg.pace!=='balanced')state.genCfg.pace='balanced';
  const paceMap={tight:t('gen.paceTight'),balanced:t('gen.paceBalanced'),relaxed:t('gen.paceRelaxed')};
  const goalMap={balanced:t('gen.goalBalanced'),strength:t('gen.goalStrength'),conditioning:t('gen.goalCond')};
  const modeMap={tab:modeLabel('tab'),emom:modeLabel('emom'),mix:modeLabel('mix')};
  const summary=`${modeMap[state.genCfg.mode]} · ${paceMap[state.genCfg.pace]} · ${goalMap[state.genCfg.goal]} · ${state.genCfg.minutes} ${t('common.min')}`;
  host.innerHTML=`<details class="gen-card" id="gen-card"${state.genOpen?' open':''}>
    <summary class="gen-sum">
      <div class="gen-sum-left">
        <span class="gen-ico" aria-hidden="true">${getSymbolSvg('bolt','bolt')}</span>
        <div class="gen-sum-txt">
          <b>${esc(t('gen.title'))}</b>
          <small>${esc(summary)}</small>
        </div>
      </div>
      <svg class="gen-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
    </summary>
    <div class="gen-body">
      <div class="gen-row"><span class="gen-lbl">${esc(t('gen.mode'))}</span><div class="gen-seg c3">${[['tab',modeMap.tab],['emom',modeMap.emom],['mix',modeMap.mix]].map(([k,lbl])=>`<button type="button" data-genmode="${k}" class="${state.genCfg.mode===k?'on':''}">${esc(lbl)}</button>`).join('')}</div></div>
      <div class="gen-row"><span class="gen-lbl">${esc(t('gen.pace'))}</span><div class="gen-seg c3">${[['tight',paceMap.tight],['balanced',paceMap.balanced],['relaxed',paceMap.relaxed]].map(([k,lbl])=>`<button type="button" data-genpace="${k}" class="${state.genCfg.pace===k?'on':''}">${esc(lbl)}</button>`).join('')}</div></div>
      <div class="gen-row"><span class="gen-lbl">${esc(t('gen.goal'))}</span><div class="gen-seg c3">${[['balanced',goalMap.balanced],['strength',goalMap.strength],['conditioning',goalMap.conditioning]].map(([k,lbl])=>`<button type="button" data-gengoal="${k}" class="${state.genCfg.goal===k?'on':''}">${esc(lbl)}</button>`).join('')}</div></div>
      <div class="gen-row"><span class="gen-lbl">${esc(t('gen.duration'))}</span><div class="gen-seg c4">${[8,12,16,20].map(m=>`<button type="button" data-genmin="${m}" class="${state.genCfg.minutes===m?'on':''}">${m} ${esc(t('common.min'))}</button>`).join('')}</div></div>
      <button type="button" class="gen-go" data-gengo="1">${esc(t('gen.go'))}</button>
    </div>
  </details>`;
  const det=$('#gen-card');
  if(det)det.addEventListener('toggle',()=>{state.genOpen=det.open;});
}
export function applyGeneratedWorkout(){
  const res=generateCalisthenicsWorkout(state.genCfg);
  state.activeWorkoutName='';
  state.activeGenMix=res.mix||null;
  state.cfg.mode=res.mode==='mix'?'tab':(res.mode==='interval'?'tab':res.mode);
  state.cfg.ex=res.ex.slice();
  if(res.mode==='emom'){
    state.cfg.emom=Object.assign({},DEF().emom,res.emom);
  }else if(res.mode==='mix'){
    state.cfg.emom=Object.assign({},DEF().emom,res.emom);
    state.cfg.tab=Object.assign({},DEF().tab,res.tab||res.interval);
  }else{
    state.cfg.tab=Object.assign({},DEF().tab,res.tab||res.interval);
  }
  state.genOpen=false;
  renderGeneratorCard();
  render();
  const loadLbl=res.mode==='mix'?t('train.mixLabel'):(modeLabel(state.cfg.mode)||state.cfg.mode);
  toast(t('train.loadedToast',{label:loadLbl,n:state.cfg.ex.length}));
}

