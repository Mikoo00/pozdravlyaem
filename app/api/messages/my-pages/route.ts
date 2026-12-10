import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
export async function GET() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:'Требуется вход.'},{status:401});
 const {data,error}=await supabase.from('pages').select('id,slug,title,occasion,recipient_name,cover_path').eq('owner_id',user.id).eq('status','published').order('created_at',{ascending:false}).limit(50);
 if(error)return NextResponse.json({error:'Не удалось загрузить публикации.'},{status:500});
 return NextResponse.json({pages:data??[]});
}
