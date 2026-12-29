/**
 * Backup reminder banner, import preview modal, and export/import file controls.
 */
import { state } from "../../core/state.js";
import { $, esc, dayKey } from "../../core/utils.js";
import { t, tp } from "../../data/defaults.js";
import {
  getBackupReminderStatus, buildFullStorageSnapshot, markBackupSynced,
  parseBackupPayload, extractBackupPreview, applyBackupPayload
} from "../../core/storage.js";
import { triggerHaptic } from "../../audio/haptics.js";
import { toast } from "../components/toast.js";

export function renderBackupReminder(now=Date.now()){
  const badge=$('#backup-due-badge'),sub=$('#backup-due-sub'),card=$('#backup-card');
  if(!badge&&!sub&&!card)return;
  const st=getBackupReminderStatus(now);
  if(badge)badge.hidden=!st.due;
  if(sub){
    sub.hidden=!st.due;
    sub.textContent=st.due?st.text:'';
  }
  if(card)card.classList.toggle('io-due',st.due);
}

/* Übungs-Silhouetten */

export function closeImportPreview(){
  state.pendingBackupImport=null;
  const modal=$('#imp-modal');
  if(modal)modal.hidden=true;
}

export function openImportPreview(parsed,fileName){
  const info=extractBackupPreview(parsed,fileName);
  state.pendingBackupImport=parsed;
  const rows=[];
  rows.push(`<div class="gam-row"><small>${esc(t('backup.rowDate'))}</small><b>${esc(info.exportedLabel)}</b></div>`);
  if(info.versionTxt)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowVersion'))}</small><b>${esc(info.versionTxt)}</b></div>`);
  if(info.xpTxt)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowXp'))}</small><b>${esc(info.xpTxt)}</b></div>`);
  if(info.streakTxt)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowStreak'))}</small><b>${esc(info.streakTxt)}</b></div>`);
  if(info.workoutCount!==null)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowWorkouts'))}</small><b>${info.workoutCount}</b></div>`);
  if(info.histCount!==null)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowHistory'))}</small><b>${esc(tp('unit.entry',info.histCount))}</b></div>`);
  if(info.extCount!==null)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowExt'))}</small><b>${esc(tp('unit.entry',info.extCount))}</b></div>`);
  if(info.themeLabel||info.accColor){
    const accPart=info.accColor
      ?`<span class="imp-val-acc"><i class="imp-swatch" style="background:${esc(info.accColor)}"></i>${esc(info.themeLabel?`${info.themeLabel} · ${info.accColor}`:info.accColor)}</span>`
      :esc(info.themeLabel);
    rows.push(`<div class="gam-row"><small>${esc(t('backup.rowTheme'))}</small><b>${accPart}</b></div>`);
  }
  if(info.layoutLabel)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowLayout'))}</small><b>${esc(info.layoutLabel)}</b></div>`);
  if(info.langLabel)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowLang'))}</small><b>${esc(info.langLabel)}</b></div>`);
  if(info.audioTxt)rows.push(`<div class="gam-row"><small>${esc(t('backup.rowAudio'))}</small><b>${esc(info.audioTxt)}</b></div>`);
  if(info.keyCount!==null){
    rows.push(`<div class="gam-row"><small>${esc(t('backup.rowKeys'))}</small><b>${esc(t('backup.keysCount',{n:info.keyCount}))}</b></div>`);
  }

  const sheet=$('#imp-msheet');
  sheet.innerHTML=`
    <div class="gam-mhead">
      <div class="gam-mico" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
      </div>
      <h2 class="gam-mtitle" id="imp-mtitle">${esc(t('backup.previewTitle'))}</h2>
      <div class="gam-msub">${esc(t('backup.previewSub'))}</div>
      <span class="imp-file">${esc(info.fileName)}</span>
    </div>
    <div class="gam-card">${rows.join('')}</div>
    <div class="imp-warn">${esc(t('backup.previewWarn'))}</div>
    <div class="imp-actions">
      <button type="button" class="imp-cancel" id="imp-cancel">${esc(t('common.cancel'))}</button>
      <button type="button" class="gam-btn" id="imp-confirm">${esc(t('backup.confirm'))}</button>
    </div>
  `;
  $('#imp-modal').hidden=false;
  $('#imp-cancel').onclick=()=>{triggerHaptic('light');closeImportPreview();};
  $('#imp-confirm').onclick=()=>{
    const toApply=state.pendingBackupImport;
    closeImportPreview();
    if(toApply)applyBackupPayload(toApply);
  };
}


export function bindBackupModalControls() {
$('#wexp').onclick=()=>{
  try{
    triggerHaptic('medium');
    const data=buildFullStorageSnapshot();
    const keyCount=Object.keys(data.storage).length;
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=`emom-pro-backup-${dayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    markBackupSynced();
    toast(t('backup.savedToast',{n:keyCount}),3400);
  }catch(e){toast(t('backup.exportFail'));}
};
$('#wimp').onclick=()=>{triggerHaptic('medium');$('#wfile').click();};

$('#imp-modal').addEventListener('click',e=>{
  if(e.target.id==='imp-modal'){triggerHaptic('light');closeImportPreview();}
});
document.addEventListener('keydown',e=>{
  const im=$('#imp-modal');
  if(e.key==='Escape'&&im&&!im.hidden)closeImportPreview();
});

$('#wfile').onchange=e=>{
  const file=e.target.files&&e.target.files[0];
  e.target.value='';
  if(!file)return;
  const reader=new FileReader();
  reader.onerror=()=>{
    toast(t('backup.readFail'),3200);
  };
  reader.onload=()=>{
    try{
      const parsed=parseBackupPayload(reader.result);
      openImportPreview(parsed,file.name);
    }catch(err){
      const msg=(err&&err.message&&err.message!=='invalid')?err.message:t('backup.invalidJson');
      toast(t('backup.invalidSuffix',{msg}),3600);
    }
  };
  reader.readAsText(file);
};

/* Design & Einstellungen */
}
