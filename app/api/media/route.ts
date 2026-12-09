import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
const MAX_SIZE=50*1024*1024;
function detect(bytes:Uint8Array):{mime:string;ext:string}|null{
  if(bytes.length>=6){const sig=String.fromCharCode(...bytes.slice(0,6));if(sig==='GIF87a'||sig==='GIF89a')return{mime:'image/gif',ext:'gif'};}
  if(bytes.length>=12&&String.fromCharCode(...bytes.slice(4,8))==='ftyp')return{mime:'video/mp4',ext:'mp4'};
  if(bytes.length>=4&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3)return{mime:'video/webm',ext:'webm'};
  return null;
}
export async function POST(request:Request){
  const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({error:'Войдите в аккаунт для загрузки медиа.'},{status:401});
  let form:FormData;try{form=await request.formData();}catch{return NextResponse.json({error:'Не удалось прочитать файл.'},{status:400});}
  const file=form.get('file'),pageId=form.get('pageId');
  if(!(file instanceof File)||typeof pageId!=='string'||!/^[0-9a-f-]{36}$/i.test(pageId))return NextResponse.json({error:'Выберите корректный GIF или видеофайл.'},{status:400});
  if(file.size===0||file.size>MAX_SIZE)return NextResponse.json({error:'Размер файла должен быть до 50 МБ.'},{status:413});
  const bytes=new Uint8Array(await file.arrayBuffer());const detected=detect(bytes);
  if(!detected)return NextResponse.json({error:'Поддерживаются только GIF, MP4 и WebM.'},{status:415});
  const {data:page}=await supabase.from('pages').select('id').eq('id',pageId).eq('owner_id',user.id).maybeSingle();
  if(!page)return NextResponse.json({error:'Страница не найдена или нет доступа.'},{status:404});
  const path=user.id+'/'+pageId+'/'+crypto.randomUUID()+'.'+detected.ext;
  const {error}=await supabase.storage.from('media').upload(path,bytes,{contentType:detected.mime,upsert:false});
  if(error)return NextResponse.json({error:'Не удалось загрузить файл в хранилище.'},{status:400});
  return NextResponse.json({path,mime:detected.mime},{status:201});
}
