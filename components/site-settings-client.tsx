'use client';
import Link from 'next/link';
import { useSitePreferences } from '@/components/site-preferences';
import {useEffect,useState} from 'react';
export default function SiteSettingsClient(){
 const {preferences,update}=useSitePreferences();\n const [savedPublic,setSavedPublic]=useState(false);const [privacyBusy,setPrivacyBusy]=useState(false);const [privacyMessage,setPrivacyMessage]=useState('');\n useEffect(()=>{fetch('/api/profile/activity?type=save').then(r=>r.json()).then(async()=>{const p=await fetch('/api/profile/privacy');if(p.ok){const d=await p.json();setSavedPublic(Boolean(d.savedPublic));}}).catch(()=>{});},[]);\n async function changeSavedPrivacy(enabled:boolean){setPrivacyBusy(true);setPrivacyMessage('');try{const r=await fetch('/api/profile/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'privacy',enabled})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось сохранить настройку.');setSavedPublic(enabled);setPrivacyMessage('Настройка сохранена.');}catch(e){setPrivacyMessage(e instanceof Error?e.message:'Ошибка сохранения.');}finally{setPrivacyBusy(false);}}
 return <main className="app-shell settings-shell">
  <header className="settings-page-header"><Link href="/profile" className="settings-back">‹</Link><div><p className="eyebrow">WWISHES</p><h1>Настройки сайта</h1></div></header>
  <section className="settings-panel settings-page-panel">
   <h2>Внешний вид и язык</h2><p>Настройки сохраняются в этом браузере и применяются при следующих посещениях сайта.</p>
   <div className="settings-grid">
    <label>Язык интерфейса<select value={preferences.language} onChange={e=>update({language:e.target.value as 'ru'|'en'})}><option value="ru">Русский</option><option value="en">English</option></select></label>
    <label>Тема сайта<select value={preferences.theme} onChange={e=>update({theme:e.target.value as 'light'|'dark'|'system'})}><option value="light">Светлая</option><option value="dark">Тёмная</option><option value="system">Как в системе</option></select></label>
    <label>Шрифт сайта<select value={preferences.font} onChange={e=>update({font:e.target.value as 'sans'|'serif'|'accessible'})}><option value="sans">Современный</option><option value="serif">С засечками</option><option value="accessible">Удобный для чтения</option></select></label>
   </div>
   <p className="settings-hint">Перевод отдельных разделов ещё будет расширяться. Системная тема учитывает настройки устройства.</p>
  </section>
  <section className="settings-shortcuts">
   <Link href="/settings/notifications"><span className="profile-shortcut-icon">♧</span><span><strong>Push-уведомления</strong><small>Подписчики, комментарии и отметки «Нравится»</small></span><b>›</b></Link>
   <Link href="/notifications"><span className="profile-shortcut-icon">♧</span><span><strong>Центр уведомлений</strong><small>Посмотреть новые события и сообщения</small></span><b>›</b></Link>
  </section>
 </main>;
}
