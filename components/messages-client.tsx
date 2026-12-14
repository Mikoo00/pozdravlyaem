'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ReportDialog from '@/components/report-dialog';
import { createClient } from '@/lib/supabase/client';

type Person = { id: string; name: string; avatarUrl: string | null };
type Thread = { id: string; userId: string; name: string; avatarUrl: string | null; lastMessage: string; lastMessageAt: string };
type SharedPage = { id: string; slug: string | null; title: string; occasion: string; recipient_name: string; cover_path: string | null };
type Message = { id: string; sender_id: string; content: string; shared_page_id: string | null; created_at: string; mine: boolean; sharedPage?: SharedPage | null };

export default function MessagesClient() {
  const [threads,setThreads]=useState<Thread[]>([]);
  const [active,setActive]=useState<Thread|null>(null);
  const [messages,setMessages]=useState<Message[]>([]);
  const [query,setQuery]=useState('');
  const [people,setPeople]=useState<Person[]>([]);
  const [textValue,setTextValue]=useState('');
  const [pages,setPages]=useState<SharedPage[]>([]);
  const [shareOpen,setShareOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [reportNotice,setReportNotice]=useState('');
  const [reportTarget,setReportTarget]=useState<Message|null>(null);
  const [reportSending,setReportSending]=useState(false);
  const threadsRequest=useRef(false);
  const messageRequests=useRef(new Set<string>());
  const messageCursors=useRef(new Map<string,string>());
  const activeConversationId=useRef<string|null>(null);
  const loadThreads=useCallback(async()=>{
    if(threadsRequest.current)return;
    threadsRequest.current=true;
    try{
      const response=await fetch('/api/messages/conversations',{cache:'no-store'});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      const next=(data.conversations||[]) as Thread[];
      setThreads(current=>current.length===next.length&&current.every((thread,index)=>{
        const candidate=next[index];
        return thread.id===candidate.id&&thread.lastMessage===candidate.lastMessage&&thread.lastMessageAt===candidate.lastMessageAt&&thread.name===candidate.name;
      })?current:next);
    }catch(e){setError(e instanceof Error?e.message:'Не удалось загрузить переписки.');}
    finally{threadsRequest.current=false;}
  },[]);
  const loadMessages=useCallback(async(id:string)=>{
    if(messageRequests.current.has(id))return;
    messageRequests.current.add(id);
    try{
      const cursor=messageCursors.current.get(id);
      const url='/api/messages/'+id+(cursor?'?after='+encodeURIComponent(cursor):'');
      const response=await fetch(url,{cache:'no-store'});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      const incoming=(data.messages||[]) as Message[];
      if(activeConversationId.current!==id)return;
      if(incoming.length){
        messageCursors.current.set(id,incoming[incoming.length-1].created_at);
        setMessages(current=>{
          const knownIds=new Set(current.map(message=>message.id));
          const additions=incoming.filter(message=>!knownIds.has(message.id));
          if(!additions.length)return current;
          return [...current,...additions].sort((a,b)=>a.created_at.localeCompare(b.created_at)).slice(-300);
        });
      }
    }catch(e){setError(e instanceof Error?e.message:'Не удалось загрузить сообщения.');}
    finally{messageRequests.current.delete(id);}
  },[]);
  useEffect(()=>{
    const refresh=()=>{if(document.visibilityState==='visible')void loadThreads();};
    refresh();
    const timer=window.setInterval(refresh,15000);
    document.addEventListener('visibilitychange',refresh);
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[loadThreads]);
  useEffect(()=>{
    activeConversationId.current=active?.id??null;
    if(!active)return;
    const conversationId=active.id;
    const refresh=()=>{if(document.visibilityState==='visible')void loadMessages(conversationId);};
    refresh();
    const timer=window.setInterval(refresh,5000);
    document.addEventListener('visibilitychange',refresh);
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[active?.id,loadMessages]);
  useEffect(()=>{let alive=true;if(query.trim().length<2){setPeople([]);return;}const timer=window.setTimeout(async()=>{try{const r=await fetch('/api/users/search?q='+encodeURIComponent(query));const d=await r.json();if(alive&&r.ok)setPeople(d.users||[]);}catch{if(alive)setPeople([]);}},250);return()=>{alive=false;window.clearTimeout(timer);};},[query]);
  async function startChat(person:Person){setBusy(true);setError('');try{const r=await fetch('/api/messages/conversations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recipientId:person.id})});const d=await r.json();if(!r.ok)throw new Error(d.error);await loadThreads();const thread:Thread={id:d.conversationId,userId:person.id,name:person.name,avatarUrl:person.avatarUrl,lastMessage:'Начните общение',lastMessageAt:new Date().toISOString()};activeConversationId.current=thread.id;setActive(thread);setMessages([]);setQuery('');setPeople([]);}catch(e){setError(e instanceof Error?e.message:'Не удалось открыть чат.');}finally{setBusy(false);}}
  function reportMessage(message:Message){
    if(message.mine)return;
    setReportNotice('');
    setReportTarget(message);
  }
  async function uploadReportEvidence(files:File[]):Promise<string[]> {
    if(!files.length)return [];
    const supabase=createClient();
    const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError||!user)throw new Error('Войдите в аккаунт, чтобы приложить доказательства.');
    const paths:string[]=[];
    try{
      for(const file of files){
        const safeName=file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g,'_').slice(-80)||'evidence';
        const token=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const path=`${user.id}/${token}-${safeName}`;
        const {error}=await supabase.storage.from('report-evidence').upload(path,file,{contentType:file.type,upsert:false,cacheControl:'3600'});
        if(error)throw new Error('Не удалось загрузить доказательство: '+error.message);
        paths.push(path);
      }
      return paths;
    }catch(error){
      if(paths.length)await supabase.storage.from('report-evidence').remove(paths);
      throw error;
    }
  }
  
  async function submitReport(reason:string,details:string,files:File[]){
    if(!reportTarget||reportSending)return;
    setReportSending(true);setReportNotice('');
    let evidencePaths:string[]=[];
    try{
      evidencePaths=await uploadReportEvidence(files);
      const response=await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'message',reportedUserId:reportTarget.sender_id,messageId:reportTarget.id,reason,details,evidencePaths})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Не удалось отправить жалобу. Попробуйте ещё раз.');
      evidencePaths=[];
      setReportTarget(null);setReportNotice('Жалоба отправлена модератору. Спасибо за сигнал.');
      window.setTimeout(()=>setReportNotice(''),5000);
    }catch(e){if(evidencePaths.length){const supabase=createClient();await supabase.storage.from('report-evidence').remove(evidencePaths);}setReportNotice(e instanceof Error?e.message:'Не удалось отправить жалобу.');}
    finally{setReportSending(false);}
  }

  async function send(content:string,sharedPageId?:string){if(!active||busy)return;setBusy(true);setError('');try{const r=await fetch('/api/messages/'+active.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content,sharedPageId})});const d=await r.json();if(!r.ok)throw new Error(d.error);setTextValue('');setShareOpen(false);await loadMessages(active.id);await loadThreads();}catch(e){setError(e instanceof Error?e.message:'Не удалось отправить сообщение.');}finally{setBusy(false);}}
  async function openShare(){setShareOpen(v=>!v);if(pages.length)return;try{const r=await fetch('/api/messages/my-pages');const d=await r.json();if(!r.ok)throw new Error(d.error);setPages(d.pages||[]);}catch(e){setError(e instanceof Error?e.message:'Не удалось загрузить ваши поздравления.');}}
  return <main className="messages-shell">
    <ReportDialog open={Boolean(reportTarget)} busy={reportSending} error={reportNotice} onClose={()=>setReportTarget(null)} onSubmit={(reason,details,files)=>void submitReport(reason,details,files)}/>
    <header className="messages-header"><div className="messages-brand-group"><button type="button" className="messages-page-back" onClick={()=>{if(window.history.length>1)window.history.back();else window.location.assign("/explore");}} aria-label="Назад"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button><Link href="/explore" className="brand">WWishes<i>✳</i></Link></div><nav><Link href="/explore">Лента</Link><Link href="/profile">Профиль</Link></nav></header>
    <section className="messages-layout">
      <aside className="messages-threads"><div className="messages-title"><div><p className="eyebrow">WWISHES DIRECT</p><h1>Сообщения</h1></div></div>
        <input className="messages-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти участника…" aria-label="Найти участника" />
        {people.length>0&&<div className="messages-people">{people.map(p=><button key={p.id} onClick={()=>void startChat(p)} disabled={busy}><Avatar person={p}/><span>{p.name}</span><small>Написать</small></button>)}</div>}
        <div className="messages-thread-list">{threads.map(t=><button key={t.id} className={'messages-thread '+(active?.id===t.id?'active':'')} onClick={()=>{activeConversationId.current=t.id;setActive(t);setMessages([]);setError('');}}><Avatar person={{id:t.userId,name:t.name,avatarUrl:t.avatarUrl}}/><span><strong>{t.name}</strong><small>{t.lastMessage}</small></span><time>{new Date(t.lastMessageAt).toLocaleDateString('ru-RU')}</time></button>)}{!threads.length&&<p className="muted messages-empty">Пока нет переписок. Найдите участника выше, чтобы начать общение.</p>}</div>
      </aside>
      <section className="messages-chat">
        {active?<><header className="messages-chat-head"><button className="messages-back" onClick={()=>{activeConversationId.current=null;setActive(null);setMessages([]);}}>←</button><Avatar person={{id:active.userId,name:active.name,avatarUrl:active.avatarUrl}}/><strong>{active.name}</strong><Link href={'/u/'+active.userId}>Профиль</Link></header>
          <div className="messages-history">{messages.map(m=><article key={m.id} className={'message-bubble '+(m.mine?'mine':'')}><div>{m.content}</div>{m.sharedPage&&<Link className="message-shared-page" href={m.sharedPage.slug?'/'+m.sharedPage.slug:'/explore'}><strong>{m.sharedPage.title}</strong><small>{m.sharedPage.occasion} · Для {m.sharedPage.recipient_name}</small></Link>}<time>{new Date(m.created_at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}</time>{!m.mine&&<button type="button" className="text-button" onClick={()=>void reportMessage(m)}>Пожаловаться</button>}</article>)}{!messages.length&&<p className="muted messages-empty">Напишите первое сообщение или поделитесь поздравлением.</p>}</div>
          {shareOpen&&<div className="messages-share-picker"><strong>Ваши опубликованные поздравления</strong>{pages.map(p=><button key={p.id} onClick={()=>void send('',p.id)} disabled={busy}><span>✳</span><span>{p.title}<small>{p.occasion} · Для {p.recipient_name}</small></span><b>Отправить</b></button>)}{!pages.length&&<p className="muted">Нет опубликованных поздравлений.</p>}</div>}
          <form className="messages-compose" onSubmit={e=>{e.preventDefault();void send(textValue);}}><button type="button" className="messages-attach" onClick={()=>void openShare()} aria-label="Поделиться поздравлением">＋</button><input value={textValue} onChange={e=>setTextValue(e.target.value)} maxLength={4000} placeholder="Напишите сообщение…" /><button type="submit" disabled={busy||!textValue.trim()}>Отправить</button></form>
        </>:<div className="messages-placeholder"><span>✉</span><h2>Ваши личные сообщения</h2><p>Выберите переписку или найдите участника, чтобы отправить поздравление.</p></div>}
      </section>
    </section>
    {error&&<p className="messages-error" role="alert">{error}</p>}{reportNotice&&<p className="messages-error" role="status">{reportNotice}</p>}
  </main>;
}
function Avatar({person}:{person:Person}){return <span className="messages-avatar">{person.avatarUrl?<img src={person.avatarUrl} alt=""/>:person.name.slice(0,1).toUpperCase()}</span>}
