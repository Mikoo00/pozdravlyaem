import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
const MAX_SIZE = 5 * 1024 * 1024;
function detectImage(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length >= 8 && bytes[0]===0x89 && bytes[1]===0x50 && bytes[2]===0x4e && bytes[3]===0x47 && bytes[4]===0x0d && bytes[5]===0x0a && bytes[6]===0x1a && bytes[7]===0x0a) return { mime:'image/png', ext:'png' };
  if (bytes.length >= 3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return { mime:'image/jpeg', ext:'jpg' };
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP') return { mime:'image/webp', ext:'webp' };
  return null;
}
export async function POST(request:Request){
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({error:'Для загрузки обложки войдите в аккаунт.'},{status:401});
  let form:FormData;try{form=await request.formData();}catch{return NextResponse.json({error:'Не удалось прочитать файл.'},{status:400});}
  const file=form.get('file');const pageId=form.get('pageId');
  if(!(file instanceof File)||typeof pageId!=='string'||! /^[0-9a-f-]{36}$/i.test(pageId))return NextResponse.json({error:'Выберите корректный файл обложки.'},{status:400});
  if(file.size===0||file.size>MAX_SIZE)return NextResponse.json({error:'Размер файла должен быть от 1 байта до 5 МБ.'},{status:400});
  const bytes=new Uint8Array(await file.arrayBuffer());const detected=detectImage(bytes);
  if(!detected)return NextResponse.json({error:'Файл не является корректным изображением JPG, PNG или WebP.'},{status:415});
  const {data:page}=await supabase.from('pages').select('id').eq('id',pageId).eq('owner_id',user.id).maybeSingle();
  if(!page)return NextResponse.json({error:'Страница не найдена или у вас нет прав на её изменение.'},{status:404});
  const path=`${user.id}/${pageId}/${crypto.randomUUID()}.${detected.ext}`;
  const {error}=await supabase.storage.from('covers').upload(path,bytes,{contentType:detected.mime,upsert:false});
  if(error)return NextResponse.json({error:'Не удалось сохранить обложку. Проверьте настройки хранилища.'},{status:400});
  return NextResponse.json({path,mime:detected.mime},{status:201});
}
