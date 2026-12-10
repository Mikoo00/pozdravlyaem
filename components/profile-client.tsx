'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useSitePreferences } from '@/components/site-preferences';
import PushSettings from '@/components/push-settings';

export default function ProfileClient({email,userId,initialName,initialBio,initialAvatar,initialAvatarPath}:{email:string;userId:string;initialName:string;initialBio:string;initialAvatar:string|null;initialAvatarPath:string|null}) {
  const [name,setName]=useState(initialName);
  const [bio,setBio]=useState(initialBio);
  const [avatar,setAvatar]=useState(initialAvatar);
  const [avatarPath,setAvatarPath]=useState(initialAvatarPath);
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const {preferences,update}=useSitePreferences();
  const en=preferences.language==='en';
  const supabase=createClient();
  const router=useRouter();

  function choose(next:File|null) {
    if(!next){setFile(null);setAvatar(initialAvatar);return;}
    if(!['image/jpeg','image/png','image/webp'].includes(next.type)||next.size>3*1024*1024){setNotice(en?'Choose JPG, PNG or WebP up to 3 MB.':'Выберите JPG, PNG или WebP размером до 3 МБ.');return;}
    setFile(next);setAvatar(URL.createObjectURL(next));setNotice('');
  }

  async function save() {
    if(name.trim().length<2){setNotice(en?'Name must contain at least two characters.':'Имя должно содержать не менее двух символов.');return;}
    setBusy(true);setNotice('');
    try {
      let nextPath=avatarPath;
      if(file) {
        const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
        const path=userId+'/'+crypto.randomUUID()+'.'+ext;
        const {data,error}=await supabase.storage.from('avatars').upload(path,file,{contentType:file.type,upsert:false});
        if(error)throw error;
        nextPath=data.path;
      }
      const {error}=await supabase.from('profiles').upsert({user_id:userId,display_name:name.trim(),bio:bio.trim(),avatar_path:nextPath,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error)throw error;
      const {error:authError}=await supabase.auth.updateUser({data:{display_name:name.trim()}});
      if(authError)throw authError;
      if(file&&avatarPath&&avatarPath!==nextPath)await supabase.storage.from('avatars').remove([avatarPath]);
      setAvatarPath(nextPath);setFile(null);setNotice(en?'Profile saved.':'Профиль сохранён.');router.refresh();
    } catch(e) {
      setNotice(e instanceof Error?e.message:(en?'Could not save profile.':'Не удалось сохранить профиль.'));
    } finally {setBusy(false);}
  }

  return <>
    <section className="profile-card">
      <div className="profile-avatar-area">
        <div className="profile-avatar">{avatar?<img src={avatar} alt={en?'Profile avatar':'Аватар профиля'}/>:<span>{name.trim().slice(0,1).toUpperCase()||'✳'}</span>}</div>
        <label className="button secondary compact avatar-upload">{en?'Change photo':'Изменить фото'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choose(e.target.files?.[0]??null)}/></label>
        <small>JPG, PNG или WebP · до 3 МБ</small>
      </div>
      <div className="profile-fields">
        <label>{en?'Display name':'Отображаемое имя'}<input maxLength={60} value={name} onChange={e=>setName(e.target.value)} placeholder={en?'How guests will see you':'Как вас будут видеть гости'}/></label>
        <label>{en?'About you':'О себе'}<textarea maxLength={240} rows={4} value={bio} onChange={e=>setBio(e.target.value)} placeholder={en?'A few words about you':'Пара слов о вас или ваших событиях'}/></label>
        <label>Email<input value={email} readOnly disabled/></label>
        <div className="profile-actions"><button className="button primary" onClick={save} disabled={busy}>{busy?(en?'Saving…':'Сохраняю…'):(en?'Save profile':'Сохранить профиль')}</button><span className="muted">{bio.length}/240</span></div>
        {notice&&<p className="notice" role="status">{notice}</p>}
      </div>
    </section>
    <PushSettings />
    <section className="settings-panel" aria-labelledby="settings-heading">
      <h2 id="settings-heading">{en?'Appearance and language':'Настройки сайта'}</h2>
      <p>{en?'These preferences are saved in this browser and applied across the site.':'Настройки сохраняются в этом браузере и применяются при следующих посещениях сайта.'}</p>
      <div className="settings-grid">
        <label>{en?'Interface language':'Язык интерфейса'}<select value={preferences.language} onChange={e=>update({language:e.target.value as 'ru'|'en'})}><option value="ru">Русский</option><option value="en">English</option></select></label>
        <label>{en?'Theme':'Тема сайта'}<select value={preferences.theme} onChange={e=>update({theme:e.target.value as 'light'|'dark'|'system'})}><option value="light">{en?'Light':'Светлая'}</option><option value="dark">{en?'Dark':'Тёмная'}</option><option value="system">{en?'System':'Как в системе'}</option></select></label>
        <label>{en?'Site font':'Шрифт сайта'}<select value={preferences.font} onChange={e=>update({font:e.target.value as 'sans'|'serif'|'accessible'})}><option value="sans">{en?'Modern sans-serif':'Современный'}</option><option value="serif">{en?'Serif':'С засечками'}</option><option value="accessible">{en?'Accessible (Arial)':'Удобный для чтения'}</option></select></label>
      </div>
      <p className="settings-hint">{en?'Language selection is saved globally; some screens are still being translated. System theme follows your browser preference when supported.':'Выбор языка сохраняется для всего сайта; перевод отдельных разделов ещё будет расширяться. Системная тема учитывает настройки устройства.'}</p>
    </section>
  </>;
}
