'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const reasons = [
  ['harassment','Оскорбления и травля'],
  ['hate','Ненависть и дискриминация'],
  ['sexual_content','Эротический контент'],
  ['threats','Угрозы'],
  ['spam','Спам или мошенничество'],
  ['other','Другое нарушение'],
] as const;

const MAX_FILES=5;
const MAX_SIZE=20*1024*1024;
const allowedTypes=['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'];

export default function ReportDialog({open,busy,error,onClose,onSubmit}:{open:boolean;busy:boolean;error:string;onClose:()=>void;onSubmit:(reason:string,details:string,files:File[])=>void}){
  const [reason,setReason]=useState('harassment');
  const [details,setDetails]=useState('');
  const [files,setFiles]=useState<File[]>([]);
  const [fileError,setFileError]=useState('');
  useEffect(()=>{if(open){setReason('harassment');setDetails('');setFiles([]);setFileError('');}},[open]);
  useEffect(()=>{if(!open)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!busy)onClose();};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[open,busy,onClose]);
  if(!open||typeof document==='undefined')return null;
  function addFiles(list:FileList|null){
    if(!list)return;
    const incoming=Array.from(list);
    const next=[...files];
    for(const file of incoming){
      if(next.length>=MAX_FILES){setFileError('Можно прикрепить не более 5 файлов.');break;}
      if(!allowedTypes.includes(file.type)){setFileError('Поддерживаются изображения JPG, PNG, WebP, GIF и видео MP4, MOV, WebM.');continue;}
      if(file.size>MAX_SIZE){setFileError('Размер каждого файла не должен превышать 20 МБ.');continue;}
      if(next.some(existing=>existing.name===file.name&&existing.size===file.size)){continue;}
      next.push(file);
    }
    setFiles(next);
  }
  return createPortal(<div className="report-overlay" role="presentation" onClick={event=>{if(event.target===event.currentTarget&&!busy)onClose();}}>
    <section className="report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title">
      <div className="report-dialog-head"><div><span className="report-dialog-kicker">WWISHES · БЕЗОПАСНОСТЬ</span><h2 id="report-dialog-title">Пожаловаться</h2></div><button type="button" className="report-dialog-close" onClick={onClose} disabled={busy} aria-label="Закрыть">×</button></div>
      <p className="report-dialog-description">Выберите причину. Жалоба поступит модератору для проверки.</p>
      <form className="report-dialog-form" onSubmit={event=>{event.preventDefault();if(!busy)onSubmit(reason,details.trim(),files);}}>
        <label className="report-field-label" htmlFor="report-reason">Причина жалобы</label>
        <select id="report-reason" className="report-select" value={reason} onChange={event=>setReason(event.target.value)} disabled={busy}>{reasons.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
        <label className="report-field-label" htmlFor="report-details">Подробности <span>необязательно</span></label>
        <textarea id="report-details" className="report-textarea" value={details} onChange={event=>setDetails(event.target.value)} maxLength={1500} rows={4} placeholder="Расскажите, что именно нарушает правила…" disabled={busy}/>
        <div className="report-evidence">
          <label className="report-field-label" htmlFor="report-evidence-files">Доказательства <span>необязательно</span></label>
          <p>Прикрепите скриншоты или короткую видеозапись. До 5 файлов, каждый до 20 МБ. Материалы доступны только вам и модераторам.</p>
          <input id="report-evidence-files" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm" multiple disabled={busy||files.length>=MAX_FILES} onChange={event=>{addFiles(event.target.files);event.currentTarget.value='';}}/>
          {files.length>0&&<ul className="report-evidence-list">{files.map((file,index)=><li key={file.name+file.size}><span>{file.type.startsWith('video/')?'▶':'▧'} {file.name} · {(file.size/1024/1024).toFixed(1)} МБ</span><button type="button" disabled={busy} onClick={()=>setFiles(current=>current.filter((_,i)=>i!==index))} aria-label={'Удалить '+file.name}>×</button></li>)}</ul>}
          {fileError&&<p className="report-dialog-error" role="alert">{fileError}</p>}
        </div>
        {error&&<p className="report-dialog-error" role="alert">{error}</p>}
        <div className="report-dialog-actions"><button type="button" className="button secondary" onClick={onClose} disabled={busy}>Отмена</button><button type="submit" className="button primary" disabled={busy}>{busy?'Отправка…':'Отправить жалобу'}</button></div>
        <p className="report-dialog-footnote">Ложные или повторные жалобы могут затруднить работу модерации.</p>
      </form>
    </section>
  </div>,document.body);
}