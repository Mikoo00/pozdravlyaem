import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ slug:z.string().min(8).max(64), authorName:z.string().trim().min(2).max(60), content:z.string().trim().min(2).max(1000) });
const attempts = new Map<string, number[]>();

export async function GET(request:Request){
  const slug=new URL(request.url).searchParams.get('slug')||'';
  if(slug.length<8||slug.length>64)return NextResponse.json({error:'Некорректная публикация.'},{status:400});
  const supabase=await createClient();
  const {data:page,error:pageError}=await supabase.from('pages').select('id').eq('slug',slug).eq('status','published').maybeSingle();
  if(pageError||!page)return NextResponse.json({error:'Публикация не найдена.'},{status:404});
  const {data:comments,error}=await supabase.from('wishes').select('id,author_name,content,created_at').eq('page_id',page.id).eq('status','approved').order('created_at',{ascending:true}).limit(100);
  if(error)return NextResponse.json({error:'Не удалось загрузить комментарии.'},{status:500});
  return NextResponse.json({comments:comments??[]});
}
export async function POST(request:Request){
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:'Некорректный формат запроса.'},{status:400});}
  const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:'Проверьте имя и текст комментария.'},{status:400});
  const forwarded=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??'unknown';
  const key=`${parsed.data.slug}:${forwarded}`;const now=Date.now();const recent=(attempts.get(key)??[]).filter(t=>now-t<60_000);
  if(attempts.size>2000){for(const [stored,times] of attempts){if(!times.some(t=>now-t<60_000))attempts.delete(stored);}}
  if(recent.length>=5)return NextResponse.json({error:'Слишком много комментариев. Попробуйте через минуту.'},{status:429});
  recent.push(now);attempts.set(key,recent);
  const supabase=await createClient();
  const {data,error}=await supabase.rpc('submit_public_comment',{p_slug:parsed.data.slug,p_author_name:parsed.data.authorName,p_content:parsed.data.content});
  if(error)return NextResponse.json({error:error.message.includes('page_not_found')?'Эта страница сейчас недоступна.':'Не удалось сохранить комментарий. Попробуйте позже.'},{status:error.message.includes('page_not_found')?404:400});
  return NextResponse.json({ok:true,comment:Array.isArray(data)?data[0]:data},{status:201});
}
