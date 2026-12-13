import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
const schema=z.object({type:z.enum(['publication','message']),reportedUserId:z.string().uuid(),pageId:z.string().uuid().optional(),messageId:z.string().uuid().optional(),reason:z.enum(['harassment','hate','sexual_content','threats','spam','other']),details:z.string().max(1500).optional(),evidencePaths:z.array(z.string().min(3).max(500)).max(5).optional()});
export async function POST(request:Request){
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:'Проверьте данные жалобы.'},{status:400});
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:'Войдите, чтобы отправить жалобу.'},{status:401});
 const v=parsed.data;
 const {data,error}=await supabase.rpc('submit_content_report',{p_report_type:v.type,p_reported_user_id:v.reportedUserId,p_page_id:v.pageId??null,p_message_id:v.messageId??null,p_reason:v.reason,p_details:v.details??'',p_evidence_paths:v.evidencePaths??[]});
 if(error){const message=error.message||'';const duplicate=message.includes('duplicate_report');const unauth=message.includes('authentication_required');const forbidden=message.includes('account_suspended')||message.includes('conversation_access_denied');const invalid=message.includes('cannot_report_self')||message.includes('publication_not_reportable')||message.includes('message_not_reportable')||message.includes('invalid_report_target')||message.includes('invalid_report_evidence')||message.includes('too_many_evidence_files');return NextResponse.json({error:duplicate?'Вы уже отправили жалобу на этот материал.':unauth?'Войдите в аккаунт, чтобы отправить жалобу.':message.includes('account_suspended')?'Ваш аккаунт временно ограничен.':forbidden?'Недостаточно прав для отправки этой жалобы.':invalid?'Не удалось подтвердить материал для жалобы. Обновите страницу и попробуйте снова.':'Не удалось сохранить жалобу. Попробуйте позже.'},{status:duplicate?409:unauth||forbidden?403:invalid?400:500});}
 return NextResponse.json({ok:true,reportId:data});
}
