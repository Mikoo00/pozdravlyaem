import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema = z.object({ slug:z.string().min(8).max(64), authorName:z.string().trim().min(2).max(60), content:z.string().trim().min(2).max(1000), parentWishId:z.string().uuid().optional() });
const likeSchema=z.object({action:z.literal('like'),wishId:z.string().uuid()});
const attempts = new Map<string, number[]>();
async function getVisitor(){const store=await cookies();let visitor=store.get('pozdravlyaem_visitor')?.value;if(!visitor||!/^[0-9a-f-]{36}$/i.test(visitor))visitor=crypto.randomUUID();return {visitor,store};}

export async function GET(request:Request){
  const slug=new URL(request.url).searchParams.get('slug')||'';
  if(slug.length<8||slug.length>64)return NextResponse.json({error:'Некорректная публикация.'},{status:400});
  const supabase=await createClient();
  const {data:page,error:pageError}=await supabase.from('pages').select('id').eq('slug',slug).eq('status','published').maybeSingle();
  if(pageError||!page)return NextResponse.json({error:'Публикация не найдена.'},{status:404});
  const {data:comments,error}=await supabase.from('wishes').select('id,author_name,content,created_at,parent_wish_id').eq('page_id',page.id).eq('status','approved').order('created_at',{ascending:true}).limit(150);
  if(error)return NextResponse.json({error:'Не удалось загрузить комментарии.'},{status:500});
  const {visitor,store}=await getVisitor();
  const ids=(comments??[]).map(c=>c.id);
  let states:Record<string,{likes:number;liked:boolean}>={};
  if(ids.length){const {data}=await supabase.rpc('get_wish_like_states',{p_wish_ids:ids,p_visitor_id:visitor});for(const row of data??[])states[row.wish_id]={likes:Number(row.like_count)||0,liked:Boolean(row.liked)};}
  const response=NextResponse.json({comments:(comments??[]).map(c=>({...c,likes:states[c.id]?.likes??0,liked:states[c.id]?.liked??false}))});
  response.cookies.set('pozdravlyaem_visitor',visitor,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*365});
  return response;
}
export async function POST(request:Request){
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:'Некорректный формат запроса.'},{status:400});}
  const likeParsed=likeSchema.safeParse(body);
  const supabase=await createClient();
  const {visitor,store}=await getVisitor();
  if(likeParsed.success){
    const {data,error}=await supabase.rpc('toggle_wish_like',{p_wish_id:likeParsed.data.wishId,p_visitor_id:visitor});
    if(error)return NextResponse.json({error:'Не удалось поставить отметку «Нравится».'},{status:400});
    const result=Array.isArray(data)?data[0]:data;
    const response=NextResponse.json({liked:Boolean(result?.liked),likes:Number(result?.like_count)||0});
    response.cookies.set('pozdravlyaem_visitor',visitor,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*365});
    return response;
  }
  const parsed=schema.safeParse(body);if(!parsed.success)return NextResponse.json({error:'Проверьте имя и текст комментария.'},{status:400});
  const forwarded=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()??'unknown';
  const key=`${parsed.data.slug}:${forwarded}`;const now=Date.now();const recent=(attempts.get(key)??[]).filter(t=>now-t<60_000);
  if(attempts.size>2000){for(const [stored,times] of attempts){if(!times.some(t=>now-t<60_000))attempts.delete(stored);}}
  if(recent.length>=5)return NextResponse.json({error:'Слишком много комментариев. Попробуйте через минуту.'},{status:429});
  recent.push(now);attempts.set(key,recent);
  const args=parsed.data.parentWishId
    ? {p_slug:parsed.data.slug,p_parent_wish_id:parsed.data.parentWishId,p_author_name:parsed.data.authorName,p_content:parsed.data.content}
    : null;
  const {data,error}=args
    ? await supabase.rpc('submit_public_reply',args)
    : await supabase.rpc('submit_public_comment',{p_slug:parsed.data.slug,p_author_name:parsed.data.authorName,p_content:parsed.data.content});
  if(error)return NextResponse.json({error:error.message.includes('page_not_found')?'Эта страница сейчас недоступна.':error.message.includes('parent_comment_not_found')?'Комментарий, на который вы отвечаете, больше недоступен.':'Не удалось сохранить комментарий. Попробуйте позже.'},{status:error.message.includes('page_not_found')?404:400});
  const response=NextResponse.json({ok:true,comment:Array.isArray(data)?data[0]:data},{status:201});
  response.cookies.set('pozdravlyaem_visitor',visitor,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*365});
  return response;
}
