/**
 * Web Audio synthesizer, sound banks, master/reverb routing, volume sliders, and mute control.
 */
import { state } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { START_SND_KEY, FINAL_SND_KEY, VOICE_DISABLED, VOICE_MIGRATION_KEY, save, t } from "../data/defaults.js";
import { VOICE_ICON } from "../ui/components/icons.js";
import { cancelSpeech } from "./voice.js";
import { toast } from "../ui/components/toast.js";
import { applyTheme } from "../ui/theme.js";
import { triggerHaptic } from "./haptics.js";
import { onc } from "../core/utils.js";
import { ensureAmbientAudioSession, setExternalAudioDucking } from "../platform/capacitor.js";

const getCfg = () => state.cfg;

let ac=null;
export function getAudioContext(){return ac;}
export const START_SOUNDS=[
  ['classic','Klassisch (Piep)','Klarer, sportlicher Beep'],
  ['whistle','Schiedsrichter-Pfeife','Sportlicher Trillerpfiff'],
  ['digital','Digital (Smartwatch)','Knackiger High-Tech-Doppelimpuls'],
  ['gong','Box-Gong (Start)','Metallischer Glockenschlag'],
  ['woodblock','Woodblock (Klick)','Trockener Holzblock-Impuls'],
  ['soft','Sanft (Pulse)','Warmer, weicher Sinuston']
];
export const FINAL_SOUNDS=[
  ['tada_modern','Modernes „Ta-da!“','Sportlicher Auftakt auf C6'],
  ['tada_chord','Voller „Ta-da!“-Akkord','Dur-Akkord Fanfare'],
  ['box_bell','Box-Glocke (Abpfiff)','Dreifaches „Ding-Ding-Ding!“'],
  ['ref_final','Schiedsrichter-Abpfiff','Zweistufiger Schlusspfiff'],
  ['fanfare','Champion-Fanfare','Aufsteigende Siegesmelodie'],
  ['classic_triple','Klassischer Abschluss-Piep','Hoher Dreifach-Abschlusston']
];
export const startSndId=(k=state.cfg.startSnd)=>START_SOUNDS.some(t=>t[0]===k)?k:'classic';
export const finalSndId=(k=state.cfg.finalSnd)=>FINAL_SOUNDS.some(t=>t[0]===k)?k:'tada_modern';
try{
  const lsStart=localStorage.getItem(START_SND_KEY);
  const lsFinal=localStorage.getItem(FINAL_SND_KEY);
  if(lsStart&&START_SOUNDS.some(t=>t[0]===lsStart))state.cfg.startSnd=lsStart;
  else localStorage.setItem(START_SND_KEY,startSndId());
  if(lsFinal&&FINAL_SOUNDS.some(t=>t[0]===lsFinal))state.cfg.finalSnd=lsFinal;
  else localStorage.setItem(FINAL_SND_KEY,finalSndId());
}catch(e){}
export const sndId=(k=state.cfg.startSnd)=>startSndId(k);
let master=null,toneDuck=null,voiceOut=null,comp=null,rvb=null,noiseB=null,_audioPrimed=false,_ducked=false;
export const clampSignalVol=(v=state.cfg.signalVol)=>{
  const n=Number(v);
  if(!Number.isFinite(n))return 1;
  return Math.max(0.2,Math.min(1.5,Math.round(n*20)/20));
};
export const MASTER_GAIN_BOOST=1.65;
export const VOICE_GAIN_BOOST=1.05;
export const VOICE_DUCK_GAIN=0.48;
export const isVoiceDuckingEnabled=()=>state.cfg?.voiceDucking!==false;
function resetAudioGraph(){
  master=null;toneDuck=null;voiceOut=null;comp=null;rvb=null;noiseB=null;_audioPrimed=false;
}
function ensureAudioGraph(){
  if(!ac||ac.state==='closed')return false;
  if(!comp||comp.context!==ac){
    master=null;toneDuck=null;voiceOut=null;rvb=null;noiseB=null;
    try{
      comp=ac.createDynamicsCompressor();
      comp.threshold.value=-8;comp.knee.value=12;comp.ratio.value=10;comp.attack.value=.002;comp.release.value=.14;
      comp.connect(ac.destination);
    }catch(e){
      comp=null;
    }
  }
  const dest=comp||ac.destination;
  if(!toneDuck||toneDuck.context!==ac){
    toneDuck=ac.createGain();
    toneDuck.gain.value=(_ducked&&isVoiceDuckingEnabled())?VOICE_DUCK_GAIN:1;
    toneDuck.connect(dest);
  }
  if(!master||master.context!==ac){
    master=ac.createGain();rvb=null;noiseB=null;
    master.connect(toneDuck);
  }
  if(!voiceOut||voiceOut.context!==ac){
    voiceOut=ac.createGain();
    voiceOut.connect(dest);
  }
  return true;
}
export function syncVoiceOutputGain(){
  if(!ac||ac.state==='closed'||!voiceOut||voiceOut.context!==ac)return;
  const rawVol=Number(state.cfg.vol);
  const baseVol=(state.cfg.vol==null||state.cfg.vol===''||!Number.isFinite(rawVol))?1:Math.max(0,Math.min(1,rawVol));
  const gain=baseVol*VOICE_GAIN_BOOST;
  voiceOut.gain.value=gain;
  try{
    if(voiceOut.gain.cancelScheduledValues)voiceOut.gain.cancelScheduledValues(0);
    if(voiceOut.gain.setValueAtTime)voiceOut.gain.setValueAtTime(gain,ac.currentTime);
  }catch(_){}
}
export function getVoiceOutput(){
  if(!ensureAudioGraph())return null;
  syncVoiceOutputGain();
  return voiceOut;
}
export function setVoiceDucking(active){
  const next=Boolean(active)&&isVoiceDuckingEnabled();
  if(_ducked===next)return;
  _ducked=next;
  setExternalAudioDucking(next,{level:VOICE_DUCK_GAIN});
  if(!ac||ac.state==='closed'||!toneDuck||toneDuck.context!==ac)return;
  const now=ac.currentTime;
  const target=next?VOICE_DUCK_GAIN:1;
  const tc=next?0.045:0.18;
  try{
    if(toneDuck.gain.cancelScheduledValues)toneDuck.gain.cancelScheduledValues(now);
    if(toneDuck.gain.setTargetAtTime)toneDuck.gain.setTargetAtTime(target,now,tc);
    else toneDuck.gain.value=target;
  }catch(_){
    try{toneDuck.gain.value=target;}catch(__){}
  }
}
export function out(){
  if(!ensureAudioGraph())return null;
  const rawVol=Number(state.cfg.vol);
  const baseVol=(state.cfg.vol==null||state.cfg.vol===''||!Number.isFinite(rawVol))?1:Math.max(0,Math.min(1,rawVol));
  const sigVol=clampSignalVol(state.cfg.signalVol);
  const gain=baseVol*sigVol*MASTER_GAIN_BOOST;
  master.gain.value=gain;
  try{
    if(master.gain.cancelScheduledValues)master.gain.cancelScheduledValues(0);
    if(master.gain.setValueAtTime)master.gain.setValueAtTime(gain,ac.currentTime);
  }catch(e){}
  syncVoiceOutputGain();
  return master;
}
export function reverb(){
  if(rvb)return rvb;
  const len=Math.floor(ac.sampleRate*1.6),b=ac.createBuffer(2,len,ac.sampleRate);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
  rvb=ac.createConvolver();rvb.buffer=b;rvb.connect(out());return rvb;
}
export function noiseBuf(){
  if(noiseB)return noiseB;
  const b=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  noiseB=b;return b;
}

export const clampCdLevel=(v=state.cfg.cdLevel)=>{
  const n=Number(v);
  if(!Number.isFinite(n))return 0.6;
  return Math.max(0.4,Math.min(0.8,Math.round(n*20)/20));
};

export function primeSilentAudioBuffer(ctx){
  if(!ctx||ctx.state==='closed')return;
  try{
    const b=ctx.createBuffer(1,1,ctx.sampleRate||22050);
    const s=ctx.createBufferSource();
    s.buffer=b;s.connect(ctx.destination);s.start(0);
  }catch(e){}
}

export function unlockAudio(){
  ensureAmbientAudioSession();
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return Promise.resolve(false);
    if(!ac||ac.state==='closed'||ac.state==='interrupted'){
      if(ac&&ac.state==='interrupted'){try{ac.close().catch(()=>{});}catch(e){}}
      resetAudioGraph();
      ac=new AC();
    }
    out();
    const needsResume=ac.state!=='running';
    let resumeP=null;
    if(needsResume){
      try{resumeP=ac.resume();}catch(e){}
    }
    if(needsResume||!_audioPrimed){
      _audioPrimed=true;
      primeSilentAudioBuffer(ac);
    }
    if(resumeP&&typeof resumeP.then==='function'){
      return resumeP.then(()=>{
        if(ac&&ac.state==='running'){out();return true;}
        return false;
      }).catch(()=>false);
    }
    return Promise.resolve(Boolean(ac&&ac.state==='running'));
  }catch(e){
    return Promise.resolve(false);
  }
}

const futureAudioNodes=new Set();
export function cancelScheduledAudio(){
  if(!ac||!futureAudioNodes.size){
    futureAudioNodes.clear();
    return;
  }
  const now=ac.currentTime;
  for(const entry of futureAudioNodes){
    if(entry.startAc>now-0.005){
      try{if(entry.gain&&entry.gain.gain){entry.gain.gain.cancelScheduledValues(0);entry.gain.gain.setValueAtTime(0.0001,now);}}catch(_){}
      try{if(entry.node&&typeof entry.node.stop==='function')entry.node.stop(now);}catch(_){}
      try{if(entry.node&&typeof entry.node.disconnect==='function')entry.node.disconnect();}catch(_){}
    }
  }
  futureAudioNodes.clear();
}

export function runAudio(fn,whenPerfMs){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return Promise.resolve(false);
    if(!ac||ac.state==='closed'){
      resetAudioGraph();
      ac=new AC();
    }
  }catch(e){return Promise.resolve(false);}
  if(!ac||ac.state==='closed')return Promise.resolve(false);
  const exec=()=>{
    if(!ac||ac.state==='closed')return false;
    const o=out();
    if(!o)return false;
    let offsetSec=0;
    if(Number.isFinite(whenPerfMs)){
      const rawDeltaSec=(whenPerfMs-performance.now())/1000;
      if(rawDeltaSec>0){
        const hwLat=Number(ac.outputLatency)||Number(ac.baseLatency)||0;
        const latComp=Math.max(0,Math.min(0.055,hwLat-0.008));
        offsetSec=Math.max(0,rawDeltaSec-latComp);
      }
    }
    const t=ac.currentTime+offsetSec;
    const trackFuture=(node,gain,startAc)=>{
      if(offsetSec<=0.002||!node)return;
      const entry={node,gain,startAc};
      futureAudioNodes.add(entry);
      try{
        const prevOnEnded=node.onended;
        node.onended=()=>{
          futureAudioNodes.delete(entry);
          if(typeof prevOnEnded==='function')prevOnEnded();
        };
      }catch(_){}
    };
    const chain=(n,fl)=>{for(const flt of (fl||[])){const b=ac.createBiquadFilter();b.type=flt[0];b.frequency.value=flt[1];if(flt[2])b.Q.value=flt[2];n.connect(b);n=b;}return n;};
    const V=q=>{try{
      const a=t+(q.dl||0),s=ac.createOscillator(),g=ac.createGain(),v=Math.max(.0002,q.vol||.3),at=Math.max(.005,q.atk||.007),rl=Math.max(.015,q.rel||.045);
      s.type=q.type||'sine';
      if(q.scoop){s.frequency.setValueAtTime(q.fr*(1-q.scoop),a);s.frequency.exponentialRampToValueAtTime(q.fr,a+(q.sct||.04));}
      else if(q.drop){s.frequency.setValueAtTime(q.fr,a);s.frequency.exponentialRampToValueAtTime(q.drop,a+Math.min(q.dur,.045));}
      else s.frequency.setValueAtTime(q.fr,a);
      if(q.to)s.frequency.linearRampToValueAtTime(q.to,a+q.dur);
      if(q.lfo){
        const l=ac.createOscillator(),lg=ac.createGain();
        l.frequency.value=q.lfo[0];
        lg.gain.value=q.lfo[1];
        l.connect(lg);lg.connect(s.frequency);
        l.start(a);l.stop(a+q.dur+.05);
        trackFuture(l,lg,a);
      }
      const n=chain(s,q.fl);
      g.gain.setValueAtTime(.0001,a);
      g.gain.linearRampToValueAtTime(v,a+at);
      if(q.decay)g.gain.exponentialRampToValueAtTime(.0001,a+Math.max(at+.01,q.dur));
      else{
        g.gain.setValueAtTime(v,a+Math.max(at+.004,q.dur-rl));
        g.gain.linearRampToValueAtTime(.0001,a+q.dur);
      }
      n.connect(g);g.connect(o);
      if(q.wet){const w=ac.createGain();w.gain.value=q.wet;g.connect(w);w.connect(reverb());}
      trackFuture(s,g,a);
      s.start(a);s.stop(a+q.dur+.05);
    }catch(e){}};
    const N=q=>{try{
      const a=t+(q.dl||0),s=ac.createBufferSource(),g=ac.createGain(),v=Math.max(.0002,q.vol||.08),at=Math.max(.005,q.atk||.006),rl=Math.max(.015,q.rel||.04);
      s.buffer=noiseBuf();s.loop=true;
      const n=chain(s,q.fl);
      g.gain.setValueAtTime(.0001,a);
      g.gain.linearRampToValueAtTime(v,a+at);
      if(q.decay)g.gain.exponentialRampToValueAtTime(.0001,a+Math.max(at+.01,q.dur));
      else{g.gain.setValueAtTime(v,a+Math.max(at+.004,q.dur-rl));g.gain.linearRampToValueAtTime(.0001,a+q.dur);}
      n.connect(g);g.connect(o);
      if(q.wet){const w=ac.createGain();w.gain.value=q.wet;g.connect(w);w.connect(reverb());}
      trackFuture(s,g,a);
      s.start(a);s.stop(a+q.dur+.05);
    }catch(e){}};
    fn(V,N);
    return true;
  };
  if(ac.state==='running')return Promise.resolve(exec());
  let settled=false;
  return new Promise(resolve=>{
    const done=ok=>{if(settled)return;settled=true;resolve(Boolean(ok));};
    const tryExec=()=>{if(settled)return;settled=true;resolve(exec());};
    try{
      const p=ac.resume();
      if(p&&typeof p.then==='function')p.then(()=>tryExec()).catch(()=>done(false));
    }catch(e){done(false);}
    if(ac.state==='running')tryExec();
    setTimeout(()=>done(false),240);
  });
}

export function playStartSound(kind='work',style,force,opts){
  if(!state.cfg.beep&&!force)return;
  const o=opts&&typeof opts==='object'?opts:{};
  const st=startSndId(style||state.cfg.startSnd);
  const splitOn=state.cfg.phaseSplit===true;
  const rrOn=state.cfg.roundRestCue!==false;
  const rcOn=!!state.cfg.roundCountCue;
  const isPreview=kind==='preview';
  const isCd=kind==='countdown';
  const isRoundRest=kind==='roundRest';
  const isRest=kind==='rest'||(isRoundRest&&!rrOn);
  const isWork=kind==='work'||kind==='start'||kind==='phase'||isPreview;
  const isInitial=kind==='start'||!!o.isInitial||isPreview;
  const cdScale=clampCdLevel(state.cfg.cdLevel);
  const gainMul=isCd?cdScale:1;
  const playRoundTicks=(V,baseDelay)=>{
    if(!rcOn||!o.isNewRound)return;
    const n=Math.max(1,Math.min(3,Math.round(Number(o.round)||1)));
    for(let i=0;i<n;i++){
      const dl=baseDelay+i*0.105;
      V({type:'triangle',fr:1320,dur:.048,vol:.18,atk:.005,decay:1,dl,fl:[['bandpass',1500,2.2]]});
      V({type:'sine',fr:1980,dur:.036,vol:.08,atk:.005,decay:1,dl});
    }
  };
  runAudio((V,N)=>{
    if(isRoundRest&&rrOn){
      [0,.165].forEach((dl,i)=>{
        const fr=i===0?220:174.61;
        V({type:'triangle',fr,to:fr*.9,dur:.14,vol:.27,atk:.007,decay:1,dl,fl:[['lowpass',900]]});
        V({type:'sine',fr:fr*.75,to:fr*.68,dur:.145,vol:.22,atk:.008,decay:1,dl});
      });
      return;
    }
    const gv=v=>v*gainMul;
    const restMode=isRest&&splitOn;
    const workSplit=isWork&&splitOn&&!isCd;
    switch(st){
      case 'whistle':{
        const dur=isCd?.15:(isInitial?.34:.28);
        const f0=restMode?1950:(workSplit?2760:2830);
        const fTo=restMode?1580:(workSplit?3120:0);
        V({type:'sine',fr:f0,to:fTo,dur,vol:gv(.22),atk:.009,rel:.055,lfo:[35,42],scoop:fTo?0:.03,sct:.035,wet:.06});
        V({type:'triangle',fr:f0*1.02,to:fTo?fTo*1.02:0,dur,vol:gv(.09),atk:.009,rel:.055,lfo:[35,38],fl:[['bandpass',f0,3]]});
        N({dur,vol:gv(.052),atk:.009,rel:.04,fl:[['bandpass',restMode?2200:3100,5]]});
        playRoundTicks(V,dur+.08);
        break;
      }
      case 'digital':{
        if(isCd){
          V({type:'sine',fr:1360,dur:.072,vol:gv(.28),atk:.005,decay:1});
          V({type:'triangle',fr:2720,dur:.042,vol:gv(.09),atk:.005,decay:1});
        }else if(restMode){
          V({type:'sine',fr:1396.9,dur:.072,vol:gv(.26),atk:.005,decay:1});
          V({type:'triangle',fr:2793.8,dur:.04,vol:gv(.07),atk:.005,decay:1});
          V({type:'sine',fr:987.8,dur:.13,vol:gv(.28),atk:.006,decay:1,dl:.085});
        }else{
          V({type:'sine',fr:1480,dur:.07,vol:gv(.26),atk:.005,decay:1});
          V({type:'triangle',fr:2960,dur:.04,vol:gv(.08),atk:.005,decay:1});
          V({type:'sine',fr:workSplit?2093:1975.5,dur:.12,vol:gv(.3),atk:.005,decay:1,dl:.085});
          V({type:'triangle',fr:workSplit?4186:3951,dur:.06,vol:gv(.08),atk:.005,decay:1,dl:.085});
        }
        if(!isCd&&!restMode)playRoundTicks(V,.28);
        break;
      }
      case 'gong':{
        const dur=isCd?.22:.42;
        const mul=restMode?.68:(workSplit?1.08:1);
        [[820*mul,.26],[1245*mul,.18],[1960*mul,.11],[2620*mul,.06]].forEach(([fr,vol],i)=>{
          V({type:i===0?'triangle':'sine',fr,to:restMode?fr*.9:(workSplit&&i===0?fr*1.04:0),dur:dur/(1+i*.18),vol:gv(vol),atk:.006,decay:1,wet:.16});
        });
        N({dur:.025,vol:gv(.048),atk:.005,decay:1,fl:[['highpass',restMode?1400:2600]]});
        if(!isCd&&!restMode)playRoundTicks(V,.34);
        break;
      }
      case 'woodblock':{
        const dur=isCd?.08:.11;
        if(restMode){
          V({type:'triangle',fr:620,drop:480,dur,vol:gv(.32),atk:.005,decay:1,fl:[['bandpass',760,2.2]]});
          V({type:'sine',fr:880,drop:680,dur:dur*.8,vol:gv(.18),atk:.005,decay:1,dl:.075});
        }else{
          V({type:'triangle',fr:workSplit?860:790,to:workSplit?1060:0,drop:workSplit?0:690,dur,vol:gv(.34),atk:.005,decay:1,fl:[['bandpass',1080,2.2]]});
          V({type:'sine',fr:workSplit?1290:1190,to:workSplit?1540:0,drop:workSplit?0:1040,dur:dur*.8,vol:gv(.2),atk:.005,decay:1});
        }
        N({dur:.018,vol:gv(.055),atk:.005,decay:1,fl:[['bandpass',1600,2]]});
        if(!isCd&&!restMode)playRoundTicks(V,.22);
        break;
      }
      case 'soft':{
        const dur=isCd?.14:.26;
        const fr=isCd?440:(restMode?392:523.25);
        const fTo=restMode?293.66:(workSplit?659.25:0);
        V({type:'sine',fr,to:fTo,dur,vol:gv(.28),atk:.01,rel:.08,wet:.08});
        V({type:'sine',fr:fr*.5,to:fTo?fTo*.5:0,dur,vol:gv(.12),atk:.01,rel:.08});
        if(!isCd&&!restMode)playRoundTicks(V,dur+.06);
        break;
      }
      case 'classic':
      default:{
        if(isCd){
          const fr=880;
          V({type:'square',fr,dur:.12,vol:gv(.15),atk:.005,rel:.03,fl:[['lowpass',2400]]});
          V({type:'sine',fr,dur:.12,vol:gv(.2),atk:.005,rel:.03});
        }else if(restMode){
          V({type:'square',fr:740,to:523.25,dur:.22,vol:gv(.14),atk:.006,rel:.04,fl:[['lowpass',2000]]});
          V({type:'sine',fr:740,to:523.25,dur:.22,vol:gv(.21),atk:.006,rel:.04});
        }else{
          const fr=workSplit?987.77:(isInitial?1100:1046.5);
          const fTo=workSplit?1318.51:0;
          const dur=isInitial?.24:.2;
          V({type:'square',fr,to:fTo,dur,vol:gv(.16),atk:.005,rel:.03,fl:[['lowpass',2600]]});
          V({type:'sine',fr,to:fTo,dur,vol:gv(.21),atk:.005,rel:.03});
        }
        if(!isCd&&!restMode)playRoundTicks(V,(isInitial?.24:.2)+.07);
        break;
      }
    }
  },o.whenPerf);
}

export function playFinalSound(style,force,opts){
  if(!state.cfg.beep&&!force)return Promise.resolve(false);
  const st=finalSndId(style||state.cfg.finalSnd);
  const whenPerf=opts&&typeof opts==='object'?opts.whenPerf:undefined;
  return runAudio((V,N)=>{
    switch(st){
      case 'tada_chord':{
        V({type:'triangle',fr:783.99,dur:.14,vol:.24,atk:.006,rel:.035,fl:[['lowpass',3400]],wet:.1});
        V({type:'sine',fr:783.99,dur:.14,vol:.16,atk:.006,rel:.035});
        [[523.25,.18],[659.25,.16],[783.99,.15],[1046.50,.22]].forEach(([fr,vol])=>{
          V({type:'triangle',fr,dur:.85,vol:vol*.65,atk:.01,decay:1,dl:.14,fl:[['lowpass',3800]],wet:.22});
          V({type:'sine',fr,dur:.85,vol:vol*.75,atk:.01,decay:1,dl:.14,wet:.18});
        });
        break;
      }
      case 'box_bell':{
        for(let i=0;i<3;i++){
          const dl=i*.185;
          [[820,.25],[1245,.18],[1960,.11],[2590,.06]].forEach(([fr,vol],j)=>{
            V({type:j===0?'triangle':'sine',fr,dur:.45/(1+j*.16),vol,atk:.005,decay:1,dl,wet:.18});
          });
          N({dur:.022,vol:.05,atk:.002,decay:1,dl,fl:[['highpass',2600]]});
        }
        break;
      }
      case 'ref_final':{
        V({type:'sine',fr:2830,dur:.18,vol:.21,atk:.01,rel:.04,lfo:[35,45],scoop:.03,sct:.035,wet:.06});
        V({type:'triangle',fr:2900,dur:.18,vol:.08,atk:.01,rel:.04,lfo:[35,42],fl:[['bandpass',2880,3]]});
        N({dur:.18,vol:.05,atk:.01,rel:.035,fl:[['bandpass',3100,5]]});

        V({type:'sine',fr:2870,dur:.72,vol:.22,atk:.012,rel:.14,dl:.24,lfo:[36,46],scoop:.025,sct:.04,wet:.08});
        V({type:'triangle',fr:2940,dur:.72,vol:.08,atk:.012,rel:.14,dl:.24,lfo:[36,42],fl:[['bandpass',2900,3]]});
        N({dur:.72,vol:.055,atk:.015,rel:.12,dl:.24,fl:[['bandpass',3100,5]]});
        break;
      }
      case 'fanfare':{
        const notes=[[523.25,0,.13,.22],[659.25,.11,.13,.23],[783.99,.22,.13,.24],[1046.50,.34,.68,.28]];
        notes.forEach(([fr,dl,dur,vol],idx)=>{
          const isLast=idx===3;
          V({type:'triangle',fr,dur,vol:vol*.7,atk:.007,decay:isLast?1:0,rel:.03,dl,fl:[['lowpass',3500]],wet:isLast?.22:.1});
          V({type:'sine',fr,dur,vol:vol*.7,atk:.007,decay:isLast?1:0,rel:.03,dl,wet:isLast?.18:.08});
        });
        V({type:'sine',fr:523.25,dur:.68,vol:.16,atk:.01,decay:1,dl:.34,wet:.16});
        break;
      }
      case 'classic_triple':{
        [[660,0,.15,.22],[880,.20,.15,.24],[1100,.40,.42,.28]].forEach(([fr,dl,dur,vol])=>{
          V({type:'square',fr,dur,vol:vol*.65,atk:.005,rel:.035,dl,fl:[['lowpass',2800]]});
          V({type:'sine',fr,dur,vol:vol*.85,atk:.005,rel:.035,dl});
        });
        break;
      }
      case 'tada_modern':
      default:{
        V({type:'triangle',fr:783.99,dur:.14,vol:.24,atk:.006,rel:.03,fl:[['lowpass',3400]],wet:.1});
        V({type:'sine',fr:783.99,dur:.14,vol:.16,atk:.006,rel:.03});
        V({type:'triangle',fr:1046.50,dur:.62,vol:.22,atk:.008,decay:1,dl:.14,fl:[['lowpass',3800]],wet:.18});
        V({type:'sine',fr:1046.50,dur:.62,vol:.24,atk:.008,decay:1,dl:.14,wet:.16});
        V({type:'sine',fr:523.25,dur:.62,vol:.18,atk:.01,decay:1,dl:.14,wet:.14});
        break;
      }
    }
  },whenPerf);
}

export function beep(f=880,d=.15,style,force,whenPerf){
  if(!state.cfg.beep&&!force)return;
  if(style==='tick'){
    runAudio(V=>{V({type:'square',fr:f,dur:.032,vol:.08,atk:.005,rel:.015,fl:[['lowpass',2400]]});},whenPerf);
    return;
  }
  playStartSound(d>=.25?'work':'countdown',style,force,{whenPerf});
}


export function playCompleteTone(){
  playFinalSound();
}
export function playStartPhaseTone(kind='work',opts){
  playStartSound(kind,undefined,false,opts);
}
export function playPhaseTone(){
  playStartSound('work');
}

export function setMute(){
  const b=$('#mute');
  const active=!VOICE_DISABLED&&state.cfg.voice;
  b.innerHTML=VOICE_ICON(!active)+`<small>${esc(t('timer.voice'))}</small>`;
  b.disabled=VOICE_DISABLED;
  b.setAttribute('aria-label',VOICE_DISABLED?t('timer.voiceSoon'):(active?t('timer.voiceOn'):t('timer.voiceOff')));
  b.setAttribute('aria-pressed',String(!active));
}


export function playVolumeFeedback(){
  if((state.cfg.vol==null?1:state.cfg.vol)<=0)return;
  playStartSound('countdown',startSndId(),true);
}
export function setVolumePct(pct,withFeedback){
  const clamped=Math.max(0,Math.min(100,Math.round(pct)));
  state.cfg.vol=clamped/100;
  syncVoiceOutputGain();
  const sl=$('#svol'),vl=$('#svol-v');
  if(sl){
    if(Number(sl.value)!==clamped)sl.value=clamped;
    sl.setAttribute('aria-valuetext',clamped+' %');
  }
  if(vl)vl.textContent=clamped+' %';
  save();
  if(withFeedback&&clamped>0)playVolumeFeedback();
  return clamped;
}
export function setCdLevelPct(pct,withFeedback){
  const clamped=Math.max(40,Math.min(80,Math.round(pct/5)*5));
  state.cfg.cdLevel=clamped/100;
  const sl=$('#scdlvl'),vl=$('#scdlvl-v');
  if(sl){
    if(Number(sl.value)!==clamped)sl.value=clamped;
    sl.setAttribute('aria-valuetext',clamped+' %');
  }
  if(vl)vl.textContent=clamped+' %';
  save();
  if(withFeedback)playStartSound('countdown',startSndId(),true,{sec:2});
  return clamped;
}
export function setSignalVolPct(pct,withFeedback){
  const clamped=Math.max(20,Math.min(150,Math.round(pct/5)*5));
  state.cfg.signalVol=clamped/100;
  const sl=$('#ssigvol'),vl=$('#ssigvol-v');
  if(sl){
    if(Number(sl.value)!==clamped)sl.value=clamped;
    sl.setAttribute('aria-valuetext',clamped+' %');
  }
  if(vl)vl.textContent=clamped+' %';
  save();
  if(withFeedback&&(state.cfg.vol==null?1:state.cfg.vol)>0)playStartSound('preview',startSndId(),true);
  return clamped;
}
export function preview(k){
  playStartSound('preview',k,true);
}

export function bindAudioControls() {
  const muteBtn = $("#mute");
  if (muteBtn) {
    muteBtn.onclick = () => {
      if (VOICE_DISABLED) return;
      state.cfg.voice = !state.cfg.voice;
      state.cfg.voiceTouched = true;
      try { localStorage.setItem(VOICE_MIGRATION_KEY, '1'); } catch (_) {}
      setMute();
      if (!state.cfg.voice) cancelSpeech();
      save();
      toast(state.cfg.voice ? t("timer.voiceOn") : t("timer.voiceOff"));
    };
  }
  (function(){
  const SLIDERS={
    svol:{min:0,max:100,step:1,cur:()=>Math.round((state.cfg.vol==null?1:state.cfg.vol)*100),set:setVolumePct},
    ssigvol:{min:20,max:150,step:5,cur:()=>Math.round(clampSignalVol(state.cfg.signalVol)*100),set:setSignalVolPct},
    scdlvl:{min:40,max:80,step:5,cur:()=>Math.round(clampCdLevel(state.cfg.cdLevel)*100),set:setCdLevelPct},
  };
  let dragId=null,dragKey=null;
  const pctFromPointer=(el,clientX,spec)=>{
    const r=el.getBoundingClientRect();
    if(!r.width)return spec.cur();
    const pad=Math.min(10,r.width*.08);
    const span=Math.max(1,r.width-pad*2);
    const raw=spec.min+Math.max(0,Math.min(1,(clientX-r.left-pad)/span))*(spec.max-spec.min);
    return Math.max(spec.min,Math.min(spec.max,Math.round(raw/spec.step)*spec.step));
  };
  document.addEventListener('pointerdown',e=>{
    const t=e.target;
    if(!t||!SLIDERS[t.id])return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    unlockAudio();
    const spec=SLIDERS[t.id];
    dragId=e.pointerId;dragKey=t.id;
    e.preventDefault();
    try{t.setPointerCapture(e.pointerId);}catch(_){}
    spec.set(pctFromPointer(t,e.clientX,spec),false);
  });
  document.addEventListener('pointermove',e=>{
    if(dragId===null||e.pointerId!==dragId)return;
    const spec=SLIDERS[dragKey];
    const t=dragKey?$('#'+dragKey):null;
    if(!t||!spec){dragId=null;dragKey=null;return;}
    spec.set(pctFromPointer(t,e.clientX,spec),false);
  });
  const endDrag=(e,withSound)=>{
    if(dragId===null||e.pointerId!==dragId)return;
    const key=dragKey,spec=SLIDERS[key];
    dragId=null;dragKey=null;
    const t=key?$('#'+key):null;
    if(t&&spec){
      try{if(t.hasPointerCapture(e.pointerId))t.releasePointerCapture(e.pointerId);}catch(_){}
      spec.set(pctFromPointer(t,e.clientX,spec),withSound);
    }
  };
  document.addEventListener('pointerup',e=>endDrag(e,true));
  document.addEventListener('pointercancel',e=>endDrag(e,false));
})();
  document.addEventListener('change',e=>{
  if(e.target.id==='svol')setVolumePct(+e.target.value,true);
  else if(e.target.id==='ssigvol')setSignalVolPct(+e.target.value,true);
  else if(e.target.id==='scdlvl')setCdLevelPct(+e.target.value,true);
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='svol'){setVolumePct(+t.value,false);return;}
  if(t.id==='ssigvol'){setSignalVolPct(+t.value,false);return;}
  if(t.id==='scdlvl'){setCdLevelPct(+t.value,false);return;}
  if(t.id==='cacc'){state.cfg.acc=t.value;applyTheme();document.querySelectorAll('#sw button').forEach(b=>b.classList.toggle('on',b.dataset.sw===t.value.toLowerCase()));const md=document.querySelector('[data-accmode="custom"] .acc-mode-dot');if(md)md.style.background=t.value;const td=document.querySelector('.theme-card.is-custom .theme-sw i');if(td){td.style.background=t.value;td.style.boxShadow=`0 0 10px ${t.value}`;}document.querySelectorAll('.srow-acc-dot').forEach(el=>{el.style.background=t.value;el.style.boxShadow=`0 0 8px ${t.value}`;});save();}
  else if(t.dataset&&t.dataset.pc){state.cfg.pc[t.dataset.pc]=t.value;applyTheme();t.parentElement.style.background=t.value;t.parentElement.style.color=onc(t.value);save();}
});
}
