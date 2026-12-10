'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function ProfileClient({email,userId,initialName,initialBio,initialAvatar,initialAvatarPath}:{email:string;userId:string;initialName:string;initialBio:string;initialAvatar:string|null;initialAvatarPath:string|null}) {
  const [name,setName]=useState(initialName);
  const [bio,setBio]=useState(initialBio);
  const [avatar,setAvatar]=useState(initialAvatar);
  const [avatarPath,setAvatarPath]=useState(initialAvatarPath);
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const supabase=createClient();
  const router=useRouter();

  function choose(next:File|null) {
    if(!next){setFile(null);setAvatar(initialAvatar);return;}
    if(!['image/jpeg','image/png','image/webp'].includes(next.type)||next.size>3*1024*1024){setNotice('Выберите JPG, PNG или WebP размером до 3 МБ.');return;}
    setFile(next);setAvatar(URL.createObjectURL(next));setNotice('');
  }

  async function save() {
    if(name.trim().length<2){setNotice('Имя должно содержать не менее двух символов.');return;}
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
      setAvatarPath(nextPath);setFile(null);setNotice('Профиль сохранён.');router.refresh();
    } catch(e) {
      setNotice(e instanceof Error?e.message:'Не удалось сохранить профиль.');
    } finally {setBusy(false);}
  }

  return <main className="app-shell profile-edit-shell">
    <header className="settings-page-header"><Link href="/profile" className="settings-back">‹</Link><div><p className="eyebrow">ВАША СТРАНИЦА</p><h1>Редактировать профиль</h1></div></header>
    <section className="profile-card profile-edit-card">
      <div className="profile-avatar-area">
        <div className="profile-avatar">{avatar?<img src={avatar} alt="Аватар профиля"/>:<span>{name.trim().slice(0,1).toUpperCase()||'✳'}</span>}</div>
        <label className="button secondary compact avatar-upload">Изменить фото<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choose(e.target.files?.[0]??null)}/></label>
        <small>JPG, PNG или WebP · до 3 МБ</small>
      </div>
      <div className="profile-fields">
        <label>Отображаемое имя<input maxLength={60} value={name} onChange={e=>setName(e.target.value)} placeholder="Как вас будут видеть гости"/></label>
        <label>О себе<textarea maxLength={240} rows={4} value={bio} onChange={e=>setBio(e.target.value)} placeholder="Пара слов о вас или ваших событиях"/></label>
        <label>Email<input value={email} readOnly disabled/></label>
        <div className="profile-actions"><button className="button primary" onClick={save} disabled={busy}>{busy?'Сохраняю…':'Сохранить профиль'}</button><span className="muted">{bio.length}/240</span></div>
        {notice&&<p className="notice" role="status">{notice}</p>}
      </div>
    </section>
  </main>;
}
