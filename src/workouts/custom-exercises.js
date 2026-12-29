/**
 * Exercise picker modal and persistent custom exercise library.
 */
import { state } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { COMMON, findEx } from "../data/exercises.js";
import { save, t, exNameLabel, pickGroupLabel } from "../data/defaults.js";
import { exIcon } from "../ui/components/icons.js";
import { triggerHaptic } from "../audio/haptics.js";
import { toast } from "../ui/components/toast.js";
import { render } from "../ui/screens/train-screen.js";

// state.pi, armDelCust, armDelTimer live in state
export function renderPickGroups(){
  const curEx=(state.pi>=0&&state.pi<state.cfg.ex.length)?(state.cfg.ex[state.pi]||'').trim().toLowerCase():'';
  let h='';
  if(state.cfg.customEx&&state.cfg.customEx.length){
    h+=`<div class="pg">${esc(t('pick.groupOwn'))}</div><div class="chips">`+state.cfg.customEx.map((n,i)=>`<span class="chip-own${curEx&&curEx===n.toLowerCase()?' on':''}"><button data-chip="${esc(n)}">${esc(n)}</button><button data-delcust="${i}" aria-label="${esc(t('common.delete'))}">${state.armDelCust===i?esc(t('common.confirm')):'✕'}</button></span>`).join('')+'</div>';
  }
  h+=COMMON.map(([g,l])=>`<div class="pg">${esc(pickGroupLabel(g))}</div><div class="chips">${l.map(n=>`<button data-chip="${esc(n)}" class="${curEx&&curEx===n.toLowerCase()?'on':''}">${esc(exNameLabel(n))}</button>`).join('')}</div>`).join('');
  $('#pgrps').innerHTML=h;
}
export function openPick(i){
  state.pi=typeof i==='number'?i:-1;
  state.armDelCust=null;
  $('#cust').value=(state.pi>=0&&state.pi<state.cfg.ex.length)?(state.cfg.ex[state.pi]||''):'';
  renderPickGroups();
  $('#pick').hidden=false;
}
export function closePick(){
  $('#pick').hidden=true;
  $('#cust').value='';
  state.pi=-1;
  state.armDelCust=null;
}
export function setEx(v){
  const val=(v||'').trim();
  if(!val){toast(t('pick.enterFirst'));return;}
  if(state.pi>=0&&state.pi<state.cfg.ex.length)state.cfg.ex[state.pi]=val;
  else state.cfg.ex.push(val);
  closePick();
  render();
}
export function saveAndSetEx(v){
  const val=(v||'').trim();
  if(!val){toast(t('pick.enterFirst'));return;}
  if(!state.cfg.customEx.some(x=>x.toLowerCase()===val.toLowerCase())){
    state.cfg.customEx.unshift(val);
  }
  setEx(val);
  toast(t('pick.savedToast',{name:val}));
}
export function delCustomEx(i){
  if(state.armDelCust===i){
    clearTimeout(state.armDelTimer);state.armDelCust=null;
    state.cfg.customEx.splice(i,1);save();renderPickGroups();toast(t('pick.removedToast'));
    return;
  }
  state.armDelCust=i;renderPickGroups();
  clearTimeout(state.armDelTimer);
  state.armDelTimer=setTimeout(()=>{state.armDelCust=null;renderPickGroups();},2500);
}
$('#pick').addEventListener('click',e=>{if(e.target.id==='pick'){triggerHaptic('medium');closePick();}});
$('#pclose').onclick=()=>{triggerHaptic('medium');closePick();};
