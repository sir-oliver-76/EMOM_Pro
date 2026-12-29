/**
 * Curated preset workouts, mixed workout plans, quick presets, and legacy alias migration.
 */
import { state } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { DEF, PRESETS_KEY, t, modeLabel, presetDisplayTitle } from "../data/defaults.js";
import { triggerHaptic } from "../audio/haptics.js";
import { toast } from "../ui/components/toast.js";
import { render } from "../ui/screens/train-screen.js";
import { saveW } from "./saved-workouts.js";

export const QUICK_PRESETS=[
  {
    id:'shoulder_bar',
    title:'Schulter & Stange mobilisieren',
    short:'Schulter & Stange',
    sub:'4:15 Min · 30/15s',
    mode:'tab',
    ex:['Scapula Pull-ups','Wand-Liegestütze','Plank'],
    tab:{d:2,w:30,re:15,rs:0}
  },
  {
    id:'fullbody_ramp',
    title:'Ganzkörper-Ramp',
    short:'Ganzkörper-Ramp',
    sub:'5:40 Min · 40/20s',
    mode:'emom',
    ex:['Jumping Jacks','Squats','Knie-Liegestütze'],
    emom:{d:2,iv:40,re:20,rs:0}
  },
  {
    id:'pacing_check',
    title:'Tempo-/Pacing-Check',
    short:'Tempo-Pacing',
    sub:'5:00 Min · EMOM 60s',
    mode:'emom',
    ex:['Squats','Liegestütze','Australian Pull-ups','Plank','Jumping Jacks'],
    emom:{d:1,iv:60,re:0,rs:0}
  }
];
export function renderQuickPresets(){
  const host=$('#qpre-wrap');
  if(!host)return;
  host.innerHTML=`<div class="qpre-bar" aria-label="${esc(t('gen.quickAria'))}">
    <span class="qpre-lbl">${esc(t('gen.quickLabel'))}</span>
    <div class="qpre-list">${QUICK_PRESETS.map(p=>{
      const on=state.activeWorkoutName===p.title&&state.cfg.mode===p.mode;
      const pTitle=t('qpre.'+p.id+'.title',undefined,p.title);
      const pShort=t('qpre.'+p.id+'.short',undefined,p.short);
      const pSub=t('qpre.'+p.id+'.sub',undefined,p.sub);
      return `<button type="button" class="qpre-btn${on?' on':''}" data-qpre="${p.id}" title="${esc(pTitle)}">
        <b>${esc(pShort)}</b>
        <small>${esc(pSub)}</small>
      </button>`;
    }).join('')}</div>
  </div>`;
}
export function applyQuickPreset(id){
  const p=QUICK_PRESETS.find(x=>x.id===id);
  if(!p)return;
  state.cfg.mode=p.mode;
  state.cfg.ex=p.ex.slice();
  if(p.mode==='emom'&&p.emom)state.cfg.emom=Object.assign({},DEF().emom,p.emom);
  if(p.mode==='tab'&&p.tab)state.cfg.tab=Object.assign({},DEF().tab,p.tab);
  state.activeWorkoutName=p.title;
  state.activeGenMix=null;
  render();
  toast(t('train.presetLoaded',{title:t('qpre.'+p.id+'.title',undefined,p.title)}));
}


export const PRESET_WORKOUTS={
  'Full Body Marathon':{mode:'tab',ex:['Squats','Liegestütze','Klimmzüge','Dips'],tab:{d:5,w:35,re:20,rs:50}},
  'Basis-Welle':{mode:'tab',ex:['Australian Pull-ups','Liegestütze','Dead Bug','Superman Hold'],emom:{d:4,iv:40,re:20,rs:40},tab:{d:4,w:35,re:20,rs:40}},
  'Stange & Boden':{mode:'emom',ex:['Klimmzüge','Australian Pull-ups','Liegestütze','Dips','Plank'],emom:{d:3,iv:40,re:20,rs:30}},
  'Minuten-Schliff':{mode:'emom',ex:['Kettlebell Swings','Goblet Squats','Kettlebell Clean & Press','Plank'],emom:{d:3,iv:40,re:20,rs:30}}
};
export const PRESET_MIX_PLANS={
  'Basis-Welle':{d:4,emom:{iv:40,re:20},tab:{w:35,re:20},rs:40,pace:'balanced'}
};
export const PRESET_IDS=Object.freeze({
  'Full Body Marathon':'full_body_marathon',
  'Basis-Welle':'basis_welle',
  'Stange & Boden':'stange_boden',
  'Minuten-Schliff':'minuten_schliff'
});
export const PRESET_LEGACY_ALIASES=Object.freeze({
  '10 Runden Full Body':'Full Body Marathon',
  'full_body_marathon':'Full Body Marathon',
  'basis_welle':'Basis-Welle',
  'stange_boden':'Stange & Boden',
  'minuten_schliff':'Minuten-Schliff'
});
export const PRESET_DISPLAY_META={
  'Full Body Marathon':{id:'full_body_marathon',labelKey:'mode.tab',label:'Intervall',focusKey:'preset.fullBodyMarathonFocus',focus:'Ganzkörper · Technik'},
  'Basis-Welle':{id:'basis_welle',labelKey:'mode.mix',label:'Mix',focusKey:'preset.basisWelleFocus',focus:'Zug · Druck · Core'},
  'Stange & Boden':{id:'stange_boden',labelKey:'preset.bodyweight',label:'Bodyweight',focusKey:'preset.stangeBodenFocus',focus:'Pull · Push · Rumpf'},
  'Minuten-Schliff':{id:'minuten_schliff',labelKey:'mode.emom',label:'EMOM',focusKey:'preset.minutenSchliffFocus',focus:'Kettlebell · Stabilität'}
};
export function resolvePresetKey(name){
  if(!name||typeof name!=='string')return null;
  if(Object.prototype.hasOwnProperty.call(PRESET_WORKOUTS,name))return name;
  return Object.prototype.hasOwnProperty.call(PRESET_LEGACY_ALIASES,name)?PRESET_LEGACY_ALIASES[name]:null;
}
export function getPresetDisplayMeta(name){
  const key=resolvePresetKey(name);
  const raw=key?PRESET_DISPLAY_META[key]:null;
  if(!raw)return null;
  return {
    id:raw.id,
    label:t(raw.labelKey,undefined,raw.label),
    focus:t(raw.focusKey,undefined,raw.focus)
  };
}
export function ensurePresetWorkouts(opts={}){
  const saveIfChanged=opts.saveIfChanged!==false;
  if(!state.W||typeof state.W!=='object'||Array.isArray(state.W))state.W={};
  let changed=false;
  // Map legacy preset keys/IDs onto canonical stored keys without touching custom workouts
  const migrated={};
  let aliasMoved=false;
  for(const [k,v] of Object.entries(state.W)){
    if(k==='__proto__'||k==='constructor'||k==='prototype')continue;
    const canon=Object.prototype.hasOwnProperty.call(PRESET_LEGACY_ALIASES,k)?PRESET_LEGACY_ALIASES[k]:null;
    if(canon&&!Object.prototype.hasOwnProperty.call(state.W,canon)&&!Object.prototype.hasOwnProperty.call(migrated,canon)){
      migrated[canon]=(canon==='Full Body Marathon'&&k==='10 Runden Full Body')
        ?JSON.parse(JSON.stringify(PRESET_WORKOUTS[canon]))
        :v;
      aliasMoved=true;
    }else if(!canon){
      migrated[k]=v;
    }else if(Object.prototype.hasOwnProperty.call(state.W,canon)){
      // Keep canonical entry; drop redundant legacy alias only if identical alias id
      if(k==='10 Runden Full Body')migrated[k]=v;
      else aliasMoved=true;
    }
  }
  if(aliasMoved){state.W=migrated;changed=true;}
  const fbm=state.W['Full Body Marathon'];
  if(fbm&&fbm.mode==='emom'&&fbm.emom&&((fbm.emom.d===10||fbm.emom.d===5)&&fbm.emom.iv===30&&fbm.emom.re===30&&fbm.emom.rs===0)&&Array.isArray(fbm.ex)&&fbm.ex.join('|')==='Squats|Liegestütze|Klimmzüge|Dips'){
    state.W['Full Body Marathon']=JSON.parse(JSON.stringify(PRESET_WORKOUTS['Full Body Marathon']));
    changed=true;
  }
  for(const [name,preset] of Object.entries(PRESET_WORKOUTS)){
    const cur=state.W[name];
    if(!Object.prototype.hasOwnProperty.call(state.W,name)||!cur||typeof cur!=='object'||Array.isArray(cur)||!cur.mode){
      state.W[name]=JSON.parse(JSON.stringify(preset));
      changed=true;
    }
  }
  if(changed&&saveIfChanged)saveW();
  return changed;
}
try{
  const hadPresetsFlag=Boolean(localStorage.getItem(PRESETS_KEY));
  ensurePresetWorkouts({saveIfChanged:true});
  if(!hadPresetsFlag)localStorage.setItem(PRESETS_KEY,'1');
}catch(e){}
