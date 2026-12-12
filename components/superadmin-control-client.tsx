'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Staff = { user_id:string; email:string|null; display_name:string; role_name:'admin'|'super_admin' };
type Member = { user_id:string; email:string|null; display_name:string; role_name:'member'|'admin'|'super_admin' };
type Setting = { setting_key:string; setting_value:unknown };
type Ad = { id:string; title:string; body:string; image_url:string|null; target_url:string|null; status:string; starts_at:string|null; ends_at:string|null; created_at:string };

const settingLabels:Record<string,string> = {
  maintenance_mode:'Режим технических работ',
  registration_enabled:'Разрешить регистрацию',
  ads_enabled:'Показывать рекламу'
};

export default function SuperAdminControlClient(){
  const supabase=createClient();
  const [tab,setTab]=useState<'team'|'settings'|'ads'>('team');
  const [staff,setStaff]=useState<Staff[]>([]);
  const [results,setResults]=useState<Member[]>([]);
  const [query,setQuery]=useState('');
  const [settings,setSettings]=useState<Record<string,boolean|string>>({});
  const [ads,setAds]=useState<Ad[]>([]);
  const [title,setTitle]=useState('');
  const [body,setBody]=useState('');
  const [imageUrl,setImageUrl]=useState('');
  const [targetUrl,setTargetUrl]=useState('');
  const [startsAt,setStartsAt]=useState('');
  const [endsAt,setEndsAt]=useState('');
  const [adStatus,setAdStatus]=useState('draft');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    const [s,c,a]=await Promise.all([
      supabase.rpc('superadmin_list_staff'),
      supabase.rpc('superadmin_list_settings'),
      supabase.rpc('superadmin_list_ads')
    ]);
    const failure=s.error||c.error||a.error;
    if(failure)setError(failure.message);
    else{
      setStaff((s.data||[]) as Staff[]);
      const next:Record<string,boolean|string>={};
      for(const row of (c.data||[]) as Setting[]) next[row.setting_key]=row.setting_value as boolean|string;
      setSettings(next);
      setAds((a.data||[]) as Ad[]);
    }
    setLoading(false);
  },[supabase]);
  useEffect(()=>{void load();},[load]);

  async function searchUsers(value:string){
    setQuery(value);setError('');setResults([]);
    if(value.trim().length<2)return;
    const {data,error}=await supabase.rpc('superadmin_search_users',{p_query:value.trim()});
    if(error)setError(error.message);else setResults((data||[]) as Member[]);
  }
  async function setRole(user:Member,role:'admin'|'member'){
    const action=role==='admin'?'назначить администратором':'снять роль администратора';
    if(!window.confirm(`Вы уверены, что хотите ${action}: ${user.display_name}?`))return;
    setBusy(true);setError('');setNotice('');
    const {error}=await supabase.rpc('superadmin_set_admin_role',{p_user_id:user.user_id,p_role:role});
    if(error)setError(error.message);
    else{setNotice(role==='admin'?'Пользователь назначен администратором.':'Роль администратора снята.');await searchUsers(query);await load();}
    setBusy(false);
  }
  async function saveSetting(key:string){
    setBusy(true);setError('');setNotice('');
    const value=settings[key];
    const {error}=await supabase.rpc('superadmin_update_setting',{p_key:key,p_value:JSON.stringify(value)});
    if(error)setError(error.message);else setNotice('Настройка сохранена.');
    setBusy(false);
  }
  async function saveAd(){
    if(title.trim().length<2){setError('Укажите название рекламы (минимум 2 символа).');return;}
    if(targetUrl.trim()&&!/^https?:\/\//i.test(targetUrl.trim())){setError('Ссылка должна начинаться с https:// или http://.');return;}
    setBusy(true);setError('');setNotice('');
    const {error}=await supabase.rpc('superadmin_save_ad',{
      p_id:null,p_title:title.trim(),p_body:body,p_image_url:imageUrl.trim()||null,p_target_url:targetUrl.trim()||null,
      p_status:adStatus,p_starts_at:startsAt?new Date(startsAt).toISOString():null,p_ends_at:endsAt?new Date(endsAt).toISOString():null
    });
    if(error)setError(error.message);
    else{setTitle('');setBody('');setImageUrl('');setTargetUrl('');setStartsAt('');setEndsAt('');setAdStatus('draft');setNotice('Рекламное объявление создано.');await load();}
    setBusy(false);
  }
  async function archiveAd(id:string){
    if(!window.confirm('Переместить рекламное объявление в архив?'))return;
    setBusy(true);setError('');
    const {error}=await supabase.rpc('superadmin_archive_ad',{p_id:id});
    if(error)setError(error.message);else{setNotice('Объявление архивировано.');await load();}
    setBusy(false);
  }

  return <section className="superadmin-content">
    <nav className="superadmin-tabs" aria-label="Управление сайтом">
      <button className={tab==='team'?'active':''} onClick={()=>setTab('team')}>Команда</button>
      <button className={tab==='settings'?'active':''} onClick={()=>setTab('settings')}>Настройки сайта</button>
      <button className={tab==='ads'?'active':''} onClick={()=>setTab('ads')}>Реклама</button>
    </nav>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    {notice&&<p className="superadmin-notice" role="status">{notice}</p>}
    {loading?<div className="admin-panel"><p className="admin-empty">Загружаю данные управления…</p></div>:null}

    {tab==='team'&&<div className="superadmin-grid">
      <section className="admin-panel">
        <h2>Администраторы</h2>
        <p className="admin-muted">Только главный администратор может назначать и снимать администраторов. Главные администраторы защищены от изменения роли.</p>
        <div className="superadmin-staff-list">{staff.map(person=><article className="superadmin-staff-row" key={person.user_id}>
          <div><strong>{person.display_name}</strong><small>{person.email||person.user_id}</small><span className={'superadmin-role '+(person.role_name==='super_admin'?'chief':'')}>{person.role_name==='super_admin'?'Главный администратор':'Администратор'}</span></div>
        </article>)}</div>
      </section>
      <section className="admin-panel">
        <h2>Назначение администратора</h2>
        <p className="admin-muted">Найди пользователя по никнейму или адресу электронной почты.</p>
        <input className="superadmin-search" value={query} onChange={e=>void searchUsers(e.target.value)} placeholder="Никнейм или email" autoComplete="off"/>
        <div className="superadmin-search-results">{results.map(user=><article className="superadmin-user-result" key={user.user_id}>
          <div><strong>{user.display_name}</strong><small>{user.email||user.user_id}</small><span className="admin-muted">{user.role_name==='super_admin'?'Главный администратор':user.role_name==='admin'?'Администратор':'Пользователь'}</span></div>
          {user.role_name!=='super_admin'&&<button className={'button compact '+(user.role_name==='admin'?'ghost':'secondary')} disabled={busy} onClick={()=>void setRole(user,user.role_name==='admin'?'member':'admin')}>{user.role_name==='admin'?'Снять роль':'Назначить'}</button>}
        </article>)}</div>
      </section>
    </div>}

    {tab==='settings'&&<section className="admin-panel superadmin-settings">
      <h2>Расширенные настройки сайта</h2>
      <p className="admin-muted">Изменения применяются к параметрам WWishes. Настройки инфраструктуры, секретные ключи и доступ к серверам хостинга здесь не раскрываются.</p>
      {Object.entries(settingLabels).map(([key,label])=><div className="superadmin-setting-row" key={key}>
        <div><strong>{label}</strong><small>{key==='maintenance_mode'?'Временно ограничивает доступ посетителей (режим требует отдельной страницы обслуживания).':key==='registration_enabled'?'Флаг для управления доступностью регистрации.':'Включает или отключает рекламные блоки в ленте.'}</small></div>
        <div className="superadmin-setting-actions"><button className={'superadmin-switch '+(settings[key]===true?'on':'')} aria-pressed={settings[key]===true} onClick={()=>setSettings(v=>({...v,[key]:v[key]!==true}))}>{settings[key]===true?'Включено':'Выключено'}</button><button className="button secondary compact" disabled={busy} onClick={()=>void saveSetting(key)}>Сохранить</button></div>
      </div>)}
      <label className="superadmin-announcement"><strong>Объявление на сайте</strong><textarea rows={3} maxLength={500} value={String(settings.announcement||'')} onChange={e=>setSettings(v=>({...v,announcement:e.target.value}))} placeholder="Сообщение для пользователей…"/></label>
      <button className="button primary" disabled={busy} onClick={()=>void saveSetting('announcement')}>Сохранить объявление</button>
    </section>}

    {tab==='ads'&&<div className="superadmin-grid">
      <section className="admin-panel">
        <h2>Новое рекламное объявление</h2>
        <div className="superadmin-ad-form">
          <label>Заголовок<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} placeholder="Например, партнёр WWishes"/></label>
          <label>Описание<textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={1000} rows={4} placeholder="Короткий рекламный текст"/></label>
          <label>Ссылка на изображение<input value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://…"/></label>
          <label>Ссылка при нажатии<input value={targetUrl} onChange={e=>setTargetUrl(e.target.value)} placeholder="https://…"/></label>
          <div className="superadmin-date-grid"><label>Начало показа<input type="datetime-local" value={startsAt} onChange={e=>setStartsAt(e.target.value)}/></label><label>Окончание<input type="datetime-local" value={endsAt} onChange={e=>setEndsAt(e.target.value)}/></label></div>
          <label>Статус<select value={adStatus} onChange={e=>setAdStatus(e.target.value)}><option value="draft">Черновик</option><option value="active">Активна</option><option value="paused">Приостановлена</option></select></label>
          <button className="button primary" disabled={busy} onClick={()=>void saveAd()}>Создать объявление</button>
        </div>
      </section>
      <section className="admin-panel">
        <h2>Рекламные объявления</h2>
        <p className="admin-muted">Активные объявления показываются в публичной ленте WWishes, если реклама включена.</p>
        <div className="superadmin-ad-list">{ads.length?ads.map(ad=><article className="superadmin-ad-row" key={ad.id}>
          <div>{ad.image_url&&<img src={ad.image_url} alt="" loading="lazy"/>}<strong>{ad.title}</strong><p>{ad.body}</p><small>{ad.status==='active'?'Активна':ad.status==='paused'?'Приостановлена':ad.status==='archived'?'В архиве':'Черновик'}</small>{ad.target_url&&<a href={ad.target_url} target="_blank" rel="noreferrer">Ссылка объявления ↗</a>}</div>
          {ad.status!=='archived'&&<button className="button ghost compact" disabled={busy} onClick={()=>void archiveAd(ad.id)}>В архив</button>}
        </article>):<p className="admin-empty">Пока нет рекламных объявлений.</p>}</div>
      </section>
    </div>}
  </section>;
}
