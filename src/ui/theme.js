/**
 * Design themes, typography presets, timer layouts, color palettes, and applyTheme().
 */
import { state } from "../core/state.js";
import { normHex6, lum, onc } from "../core/utils.js";
import { syncRunPhaseColor, fitTimeDisplay } from "../timer/timer-display.js";
import { isAppStandalone } from "../platform/notifications.js";
import { makeAppIcon } from "./components/icons.js";
import { $ } from "../core/utils.js";
import { IS_PRO_VERSION } from "../data/defaults.js";

export const LAYOUTS=[
  ['classic','Klassisch','Farbverlauf & Pill-Badge'],
  ['minimal','Minimal','Ruhig mit Top-Akzent'],
  ['ring','Ring','Dunkel mit Leuchtring'],
  ['combo','Voll + Ring','Farbfläche mit Leuchtring'],
  ['bar','Balken + Zahl','Große Zeit mit Restzeitbalken'],
  ['oled','OLED Minimal-HUD','Tiefschwarz, Haarlinien & schmale Randleiste'],
  ['carbonring','Carbon Ring','Carbon-Foto-Hintergrund & Phasenfortschritt-Ring'],
  ['dotmatrixdepth','Dot Matrix Depth','Tiefenschärfe-Bokeh, Vignette & Leuchtring'],
  ['ringmatrix','Ring Matrix Mix','Geschlossener Ring, Dot-Raster & feine Ticks'],
  ['warp','Ember','Carbon-Waben, Glühkanten & Leuchtring'],
  ['eclipse','Eclipse','Stahlrahmen & großer Leuchtring']
];
export const FONTS=[
  ['grotesk','Modern','Space Grotesk',"'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",1,false],
  ['chakra','Cyber','Chakra Petch',"'Chakra Petch',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",1.02,false],
  ['orbitron','Futuristisch','Orbitron',"'Orbitron',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",.9,false],
  ['oxanium','Präzise','Oxanium',"'Oxanium',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",1,false],
  ['sora','Geometrisch','Sora',"'Sora',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",.96,false],
  ['exo2','Dynamisch','Exo 2',"'Exo 2',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",1.01,false],
  ['audiowide','Arcade','Audiowide',"'Audiowide',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",.92,false]
];
export const LEGACY_FONTS=[
  ['sys','Standard','Systemschrift',"system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",1,false],
  ['oswald','Sport','Oswald',"'Oswald',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif",1,false]
];
export const ALL_FONTS=[...FONTS,...LEGACY_FONTS];
export const SW=[['Lila','#9B7BFF'],['Dark Platinum','#64748B'],['Rot','#EF4444'],['Eisblau','#38BDF8'],['Amber','#F59E0B'],['Volt','#A3E635']];

export const THEME_PRESETS={
  'obsidian-violet':{name:'Obsidian / Violet',sub:'Tiefes Violett-Schwarz',bg:'#0b0c0e',surface:'#131519',acc:'#8B70E0'},
  carbon:{name:'Carbon / Signal',sub:'Carbon & Signalrot',bg:'#0b0c0e',surface:'#131519',acc:'#D44A4A'},
  ice:{name:'Ice / Steel',sub:'Blau-Grau & Eisblau',bg:'#0b0c0e',surface:'#131519',acc:'#3A9FD0'},
  amber:{name:'Amber / Forge',sub:'Anthrazit & Amber',bg:'#0b0c0e',surface:'#131519',acc:'#D49022'},
  acid:{name:'Acid / Volt',sub:'Dunkel & Volt-Lime',bg:'#0b0c0e',surface:'#131519',acc:'#8CB83E'}
};
export const VALID_THEMES=[...Object.keys(THEME_PRESETS),'original-purple','dark','light','auto'];
export function resolveThemeId(th){
  if(th==='original-purple'||th==='dark')return 'obsidian-violet';
  return THEME_PRESETS[th]?th:'obsidian-violet';
}
export function getPresetAccentHex(){
  const resolved=resolveThemeId(document.documentElement.dataset.theme||state.cfg.theme||'obsidian-violet');
  const p=THEME_PRESETS[resolved]||THEME_PRESETS['obsidian-violet'];
  return p.acc;
}
export function getEffectiveAccentHex(){
  return normHex6(state.cfg.acc)||getPresetAccentHex();
}
export function selectThemePreset(th){
  if(!VALID_THEMES.includes(th))return;
  state.cfg.theme=(th==='dark'||th==='original-purple')?'obsidian-violet':th;
  state.cfg.acc='';
  applyTheme();
}
export function applyTheme(){
  const r=document.documentElement,st=r.style;
  let resolved='obsidian-violet';
  if(state.cfg.theme==='auto'){
    const dark=window.matchMedia&&window.matchMedia('(prefers-color-scheme:dark)').matches;
    resolved=dark?'obsidian-violet':'light';
  }else if(state.cfg.theme==='dark'||state.cfg.theme==='original-purple'){
    resolved='obsidian-violet';
  }else if(VALID_THEMES.includes(state.cfg.theme)){
    resolved=state.cfg.theme;
  }
  r.dataset.theme=resolved;
  const preset=THEME_PRESETS[resolved]||THEME_PRESETS['obsidian-violet'];
  const mt=$('meta[name="theme-color"]');
  if(mt)mt.content=resolved==='light'?'#e6e9ef':preset.bg;
  const sb=$('meta[name="apple-mobile-web-app-status-bar-style"]');
  if(sb)sb.content=resolved==='light'?'default':'black-translucent';
  r.dataset.standalone=isAppStandalone()?'1':'0';

  const customAcc=normHex6(state.cfg.acc);
  const effPresetAcc=resolved==='light'?'#7F63D8':preset.acc;
  const effAcc=customAcc||effPresetAcc;
  const effLum=lum(effAcc);
  const effRgbHex=normHex6(effAcc)||'#8B70E0';
  const effRgbInt=parseInt(effRgbHex.slice(1),16);
  const effRgbStr=((effRgbInt>>16)&255)+','+((effRgbInt>>8)&255)+','+(effRgbInt&255);
  st.setProperty('--accent-rgb',effRgbStr);
  st.setProperty('--acc-rgb',effRgbStr);
  if(customAcc){
    const onCol=onc(customAcc);
    const accInk=resolved==='light'
      ?(effLum>0.24?`color-mix(in srgb,${customAcc} 54%,#0f172a)`:`color-mix(in srgb,${customAcc} 76%,#0f172a)`)
      :(effLum<0.22?`color-mix(in srgb,${customAcc} 44%,#e2e8f0)`:customAcc);
    r.dataset.customAcc='1';
    st.setProperty('--acc',customAcc);
    st.setProperty('--acc2',`color-mix(in srgb,${customAcc} 72%,#000000)`);
    st.setProperty('--acc-ink',accInk);
    st.setProperty('--accent',customAcc);
    st.setProperty('--accent-soft',`color-mix(in srgb,${customAcc} 15%,transparent)`);
    st.setProperty('--ring-glow',`color-mix(in srgb,${customAcc} 36%,transparent)`);
    st.setProperty('--on',onCol);
    st.setProperty('--cta-acc',customAcc);
    st.setProperty('--cta-on',onCol);
    st.setProperty('--cta-soft',`color-mix(in srgb,${customAcc} 16%,transparent)`);
    st.setProperty('--cta-glow',`color-mix(in srgb,${customAcc} 40%,transparent)`);
  }else{
    r.removeAttribute('data-custom-acc');
    st.removeProperty('--acc');st.removeProperty('--acc2');st.removeProperty('--acc-ink');
    st.removeProperty('--accent');st.removeProperty('--accent-soft');st.removeProperty('--ring-glow');st.removeProperty('--on');
    st.removeProperty('--cta-acc');st.removeProperty('--cta-on');st.removeProperty('--cta-soft');st.removeProperty('--cta-glow');
  }
  const effDotHex=getEffectiveAccentHex();
  document.querySelectorAll('.srow-acc-dot').forEach(el=>{el.style.background=effDotHex;el.style.boxShadow=`0 0 8px ${effDotHex}`;});
  const pb=$('#pro-badge');if(pb)pb.hidden=!IS_PRO_VERSION;
  makeAppIcon();
  if(!LAYOUTS.some(l=>l[0]===state.cfg.layout))state.cfg.layout='ring';
  r.dataset.num=state.cfg.num;r.dataset.layout=state.cfg.layout;
  r.dataset.cues=state.cfg.showCues===false?'0':'1';
  r.dataset.pacingSector=state.cfg.showPacingSector===false?'0':'1';
  const FO=ALL_FONTS.find(f=>f[0]===state.cfg.font)||FONTS[0];
  state.cfg.font=FO[0];r.dataset.font=FO[0];st.setProperty('--font',FO[3]);st.setProperty('--fs',FO[4]);
  if(FO[5])r.dataset.up='1';else r.removeAttribute('data-up');
  const tonePhase=(hex,k)=>{
    const h=normHex6(hex);if(!h)return hex;
    if(k==='work'&&h==='#22C55E')return '#1FA354';
    if(k==='rest'&&h==='#F43F5E')return '#C93E56';
    if(k==='prep'&&h==='#F59E0B')return '#D49022';
    return h;
  };
  for(const k of ['work','rest','prep']){
    const disp=tonePhase(state.cfg.pc[k],k);
    const h6=normHex6(disp);
    st.setProperty('--c-'+k,disp);
    if(h6){const pn=parseInt(h6.slice(1),16);st.setProperty('--c-'+k+'-rgb',((pn>>16)&255)+','+((pn>>8)&255)+','+(pn&255));}
    st.setProperty('--t-'+k,onc(disp));
  }
  if(typeof syncRunPhaseColor==='function')syncRunPhaseColor();
  if(typeof fitTimeDisplay==='function')fitTimeDisplay(true);
}

export const THEMES=[['obsidian-violet','Obsidian / Violet'],['carbon','Carbon / Signal'],['ice','Ice / Steel'],['amber','Amber / Forge'],['acid','Acid / Volt']];
export const NUMS=[['bold','Fett'],['thin','Digital'],['mono','Mono']];
export const RATES=[[.9,'Langsam'],[1.05,'Normal'],[1.25,'Schnell']];
export const PREPS=[0,5,10,15,20,30];
