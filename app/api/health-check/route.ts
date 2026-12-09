import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
export async function GET(request:Request){
  const url=new URL(request.url);const slug=url.searchParams.get('slug')??'';
  const supabase=await createClient();
  const {data,error}=await supabase.from('pages').select('id,slug,status,view_count,like_count,media_path,media_type').eq('slug',slug).eq('status','published').maybeSingle();
  return NextResponse.json({found:Boolean(data),error:error?{code:error.code,message:error.message}:null,configured:Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)});
}
