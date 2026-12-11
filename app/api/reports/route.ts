import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema=z.object({type:z.enum(['publication','message']),reportedUserId:z.string().uuid(),pageId:z.string().uuid().optional(),messageId:z.string().uuid().optional(),reason:z.enum(['harassment','hate','sexual_content','threats','spam','other']),details:z.string().max(1500).optional()});
export async function POST(request:Request){
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:'Проверьте данные жалобы.'},{status:400});
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:'Войдите, чтобы отправить жалобу.'},{status:401});
 const v=parsed.data;
 const {data,error}=await supabase.rpc('submit_content_report',{p_report_type:v.type,p_reported_user_id:v.reportedUserId,p_page_id:v.pageId??null,p_message_id:v.messageId??null,p_reason:v.reason,p_details:v.details??''});
 if(error){const duplicate=error.message.includes('duplicate_report');return NextResponse.json({error:duplicate?'Вы уже отправили жалобу на этот материал.':'Не удалось отправить жалобу.'},{status:duplicate?409:400});}
 return NextResponse.json({ok:true,reportId:data});
}
