import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ slug:z.string().min(8).max(64), authorName:z.string().trim().min(2).max(60), content:z.string().trim().min(2).max(1000) });
const attempts = new Map<string, number[]>();
export async function POST(request:Request){
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:'Некорректный формат запроса.'},{status:400});}
  const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:'Проверьте имя и текст комментария.'},{status:400});
  const forwarded=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??'unknown';
  const key=`${parsed.data.slug}:${forwarded}`;const now=Date.now();const recent=(attempts.get(key)??[]).filter(t=>now-t<60_000);
  if(attempts.size>2000){for(const [stored,times] of attempts){if(!times.some(t=>now-t<60_000))attempts.delete(stored);}}
  if(recent.length>=5)return NextResponse.json({error:'Слишком много комментариев. Попробуйте через минуту.'},{status:429});
  recent.push(now);attempts.set(key,recent);
  const supabase=await createClient();
  const {data:page,error:pageError}=await supabase.from('pages').select('id').eq('slug',parsed.data.slug).eq('status','published').maybeSingle();
  if(pageError||!page)return NextResponse.json({error:'Эта страница сейчас недоступна.'},{status:404});
  const {data,error}=await supabase.from('wishes').insert({page_id:page.id,author_name:parsed.data.authorName,content:parsed.data.content,status:'approved'}).select('id,author_name,content,created_at').single();
  if(error)return NextResponse.json({error:'Не удалось сохранить комментарий. Попробуйте позже.'},{status:400});
  return NextResponse.json({ok:true,comment:data},{status:201});
}
