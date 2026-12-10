import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema=z.object({slug:z.string().min(8).max(64),action:z.enum(['view','like','state'])});
const batchSchema=z.object({action:z.literal('states'),slugs:z.array(z.string().min(8).max(64)).min(1).max(30)});
export async function POST(request:Request){
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:'Некорректный запрос.'},{status:400});}
  const batchParsed=batchSchema.safeParse(body);
  const parsed=schema.safeParse(body);
  if(!batchParsed.success&&!parsed.success)return NextResponse.json({error:'Некорректные данные.'},{status:400});
  const store=await cookies();let visitor=store.get('pozdravlyaem_visitor')?.value;
  if(!visitor||!/^[0-9a-f-]{36}$/i.test(visitor))visitor=crypto.randomUUID();
  const supabase=await createClient();

  if(batchParsed.success){
    const slugs=[...new Set(batchParsed.data.slugs)];
    const {data:pages,error}=await supabase.from('pages').select('id,slug,view_count,like_count').in('slug',slugs).eq('status','published');
    if(error)return NextResponse.json({error:'Не удалось получить состояние отметок.'},{status:500});
    const states=await Promise.all((pages??[]).map(async page=>{
      const {data, error:stateError}=await supabase.rpc('get_page_like_state',{p_page_id:page.id,p_visitor_id:visitor});
      return {slug:page.slug,liked:!stateError&&Boolean(data),likes:Number(page.like_count)||0,views:Number(page.view_count)||0};
    }));
    const response=NextResponse.json({states});
    response.cookies.set('pozdravlyaem_visitor',visitor,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*365});
    return response;
  }

  if(!parsed.success)return NextResponse.json({error:'Некорректные данные.'},{status:400});
  const {data:page,error}=await supabase.from('pages').select('id,view_count,like_count').eq('slug',parsed.data.slug).eq('status','published').maybeSingle();
  if(error||!page)return NextResponse.json({error:'Публикация не найдена.'},{status:404});
  let response:NextResponse;
  if(parsed.data.action==='view'){
    const {data,error:rpcError}=await supabase.rpc('record_page_view',{p_page_id:page.id,p_visitor_id:visitor});
    if(rpcError)return NextResponse.json({error:'Не удалось учесть просмотр.'},{status:400});
    response=NextResponse.json({views:Number(data)||Number(page.view_count)||0,likes:Number(page.like_count)||0});
  }else if(parsed.data.action==='state'){
    const {data,error:rpcError}=await supabase.rpc('get_page_like_state',{p_page_id:page.id,p_visitor_id:visitor});
    if(rpcError)return NextResponse.json({error:'Не удалось получить состояние лайка.'},{status:400});
    response=NextResponse.json({liked:Boolean(data),likes:Number(page.like_count)||0,views:Number(page.view_count)||0});
  }else{
    const {data,error:rpcError}=await supabase.rpc('toggle_page_like',{p_page_id:page.id,p_visitor_id:visitor});
    if(rpcError)return NextResponse.json({error:'Не удалось изменить лайк.'},{status:400});
    const result=Array.isArray(data)?data[0]:data;
    response=NextResponse.json({liked:Boolean(result?.liked),likes:Number(result?.like_count)||0,views:Number(page.view_count)||0});
  }
  response.cookies.set('pozdravlyaem_visitor',visitor,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*365});
  return response;
}
