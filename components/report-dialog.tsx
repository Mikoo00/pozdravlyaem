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

export default function ReportDialog({open,busy,error,onClose,onSubmit}:{open:boolean;busy:boolean;error:string;onClose:()=>void;onSubmit:(reason:string,details:string)=>void}){
  const [reason,setReason]=useState('harassment');
  const [details,setDetails]=useState('');
  useEffect(()=>{if(open){setReason('harassment');setDetails('');}},[open]);
  useEffect(()=>{if(!open)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!busy)onClose();};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[open,busy,onClose]);
  if(!open)return null;
  if (typeof document === 'undefined') return null;
  return createPortal(<div className="report-overlay" role="presentation" onClick={event=>{if(event.target===event.currentTarget&&!busy)onClose();}}>
    <section className="report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title">
      <div className="report-dialog-head"><div><span className="report-dialog-kicker">WWISHES · БЕЗОПАСНОСТЬ</span><h2 id="report-dialog-title">Пожаловаться</h2></div><button type="button" className="report-dialog-close" onClick={onClose} disabled={busy} aria-label="Закрыть">×</button></div>
      <p className="report-dialog-description">Выберите причину. Жалоба поступит модератору для проверки.</p>
      <form className="report-dialog-form" onSubmit={event=>{event.preventDefault();if(!busy)onSubmit(reason,details.trim());}}>
      <label className="report-field-label" htmlFor="report-reason">Причина жалобы</label>
      <select id="report-reason" className="report-select" value={reason} onChange={event=>setReason(event.target.value)} disabled={busy}>{reasons.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
      <label className="report-field-label" htmlFor="report-details">Подробности <span>необязательно</span></label>
      <textarea id="report-details" className="report-textarea" value={details} onChange={event=>setDetails(event.target.value)} maxLength={1500} rows={4} placeholder="Расскажите, что именно нарушает правила…" disabled={busy}/>
      {error&&<p className="report-dialog-error" role="alert">{error}</p>}
      <div className="report-dialog-actions"><button type="button" className="button secondary" onClick={onClose} disabled={busy}>Отмена</button><button type="submit" className="button primary" disabled={busy}>{busy?'Отправка…':'Отправить жалобу'}</button></div>
      <p className="report-dialog-footnote">Ложные или повторные жалобы могут затруднить работу модерации.</p>
      </form>
    </section>
  </div>, document.body);
}
