'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
export default function AuthForm() {
  const [mode, setMode] = useState<'login'|'signup'>('login');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [notice, setNotice] = useState('');
  const router = useRouter(); const supabase = createClient();
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setNotice('');
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setBusy(false);
    if (result.error) {
      const code = 'code' in result.error ? result.error.code : '';
      const message = result.error.message.toLowerCase();
      if (code === 'over_email_send_rate_limit' || message.includes('email rate limit exceeded')) {
        setNotice('Сервис временно ограничил отправку писем. Подождите и попробуйте позже. Это ограничение почтового сервиса Supabase, а не ошибка введённого адреса.');
      } else if (code === 'email_address_not_authorized' || message.includes('email address not authorized')) {
        setNotice('Пока нельзя отправить письмо на этот адрес: используется тестовая почта Supabase. Для регистрации пользователей на любые адреса владельцу WWishes нужно подключить собственный SMTP-сервис.');
      } else if (message.includes('already registered') || message.includes('user already registered')) {
        setNotice('Аккаунт с таким адресом уже существует. Попробуйте войти.');
      } else {
        setNotice(result.error.message);
      }
      return;
    }
    if (mode === 'signup' && !result.data.session) { setNotice('Аккаунт создан. Проверьте почту и подтвердите адрес, затем войдите.'); return; }
    router.replace('/dashboard'); router.refresh();
  }
  return <section className="auth-card"><p className="eyebrow">ВАШИ СОБЫТИЯ И ТЁПЛЫЕ СЛОВА</p><h1>{mode==='login'?'С возвращением':'Создать аккаунт'}</h1><p className="muted">{mode==='login'?'Войдите, чтобы управлять страницами поздравлений.':'Зарегистрируйтесь как организатор праздников.'}</p>
    <form onSubmit={submit} className="stack"><label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" /></label><label>Пароль<input type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Не менее 8 символов" /></label><button className="button primary" disabled={busy}>{busy?'Подождите…':mode==='login'?'Войти':'Зарегистрироваться'}</button></form>
    {notice&&<p className="notice" role="status">{notice}</p>}<p className="switch-mode">{mode==='login'?'Впервые здесь?':'Уже есть аккаунт?'} <button onClick={()=>{setMode(mode==='login'?'signup':'login');setNotice('')}}>{mode==='login'?'Создать аккаунт':'Войти'}</button></p>
  </section>;
}
