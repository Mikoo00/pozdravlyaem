-- Evidence attachments and a clean, auditable moderation queue.
alter table public.content_reports
  add column if not exists evidence_paths text[] not null default '{}',
  add column if not exists archived_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-evidence','report-evidence',false,20971520,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Report evidence upload by owner" on storage.objects;
create policy "Report evidence upload by owner" on storage.objects for insert to authenticated
with check (bucket_id='report-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "Report evidence readable by owner and moderators" on storage.objects;
create policy "Report evidence readable by owner and moderators" on storage.objects for select to authenticated
using (bucket_id='report-evidence' and ((storage.foldername(name))[1]=(select auth.uid())::text or private.is_site_admin()));

drop policy if exists "Report evidence delete by owner" on storage.objects;
create policy "Report evidence delete by owner" on storage.objects for delete to authenticated
using (bucket_id='report-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop function if exists public.admin_list_reports();
create function public.admin_list_reports()
returns table(id uuid,report_type text,reason text,details text,status text,created_at timestamptz,reporter_id uuid,reporter_name text,reporter_email text,reported_user_id uuid,reported_name text,reported_email text,page_id uuid,message_id uuid,page_title text,evidence_paths text[])
language plpgsql stable security definer set search_path=''
as $function$
begin
 if not private.is_site_admin() then raise exception 'admin_required' using errcode='42501'; end if;
 return query
 select r.id,r.report_type,r.reason,r.details,r.status,r.created_at,r.reporter_id,
 coalesce(nullif(pr.display_name,''),nullif(split_part(coalesce(ur.email,''),'@',1),''),'Участник'),ur.email::text,
 r.reported_user_id,coalesce(nullif(pt.display_name,''),nullif(split_part(coalesce(ut.email,''),'@',1),''),'Участник'),ut.email::text,
 r.page_id,r.message_id,p.title,r.evidence_paths
 from public.content_reports r
 left join auth.users ur on ur.id=r.reporter_id left join public.profiles pr on pr.user_id=r.reporter_id
 left join auth.users ut on ut.id=r.reported_user_id left join public.profiles pt on pt.user_id=r.reported_user_id
 left join public.pages p on p.id=r.page_id
 where r.archived_at is null
 order by case r.status when 'pending' then 0 when 'reviewing' then 1 else 2 end,r.created_at desc limit 300;
end;
$function$;
revoke all on function public.admin_list_reports() from public, anon;
grant execute on function public.admin_list_reports() to authenticated;

create or replace function public.admin_archive_closed_reports()
returns integer language plpgsql security definer set search_path=''
as $function$
declare affected integer;
begin
 if not private.is_site_admin() then raise exception 'admin_required' using errcode='42501'; end if;
 update public.content_reports set archived_at=now() where archived_at is null and status in ('resolved','dismissed');
 get diagnostics affected=row_count;
 insert into public.moderation_audit_log(admin_id,action,reason)
 values((select auth.uid()),'closed_reports_archived','Архивировано завершённых жалоб: '||affected::text);
 return affected;
end;
$function$;
revoke all on function public.admin_archive_closed_reports() from public, anon;
grant execute on function public.admin_archive_closed_reports() to authenticated;

create or replace function public.submit_content_report(
 p_report_type text,p_reported_user_id uuid,p_page_id uuid default null,p_message_id uuid default null,
 p_reason text default 'other',p_details text default '',p_evidence_paths text[] default '{}')
returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_reporter uuid:=(select auth.uid());v_owner uuid;v_sender uuid;v_conversation uuid;v_id uuid;v_path text;
begin
 if v_reporter is null then raise exception 'authentication_required' using errcode='42501'; end if;
 if private.is_user_banned(v_reporter) then raise exception 'account_suspended' using errcode='42501'; end if;
 if p_reason not in ('harassment','hate','sexual_content','threats','spam','other') then raise exception 'invalid_reason'; end if;
 if char_length(coalesce(p_details,''))>1500 then raise exception 'details_too_long'; end if;
 if p_reported_user_id=v_reporter then raise exception 'cannot_report_self'; end if;
 if coalesce(array_length(p_evidence_paths,1),0)>5 then raise exception 'too_many_evidence_files'; end if;
 foreach v_path in array coalesce(p_evidence_paths,'{}') loop
  if split_part(v_path,'/',1)<>v_reporter::text or not exists(select 1 from storage.objects o where o.bucket_id='report-evidence' and o.name=v_path) then
   raise exception 'invalid_report_evidence';
  end if;
 end loop;
 if p_report_type='publication' and p_page_id is not null and p_message_id is null then
  select owner_id into v_owner from public.pages where id=p_page_id and status='published';
  if v_owner is null or v_owner<>p_reported_user_id then raise exception 'publication_not_reportable'; end if;
 elsif p_report_type='message' and p_message_id is not null and p_page_id is null then
  select sender_id,conversation_id into v_sender,v_conversation from public.messages where id=p_message_id;
  if v_sender is null or v_sender<>p_reported_user_id then raise exception 'message_not_reportable'; end if;
  if not exists(select 1 from public.conversation_members cm where cm.conversation_id=v_conversation and cm.user_id=v_reporter)
   or not exists(select 1 from public.conversation_members cm where cm.conversation_id=v_conversation and cm.user_id=v_sender) then
   raise exception 'conversation_access_denied' using errcode='42501';
  end if;
 else raise exception 'invalid_report_target'; end if;
 if exists(select 1 from public.content_reports r where r.reporter_id=v_reporter and r.report_type=p_report_type
  and coalesce(r.page_id,'00000000-0000-0000-0000-000000000000'::uuid)=coalesce(p_page_id,'00000000-0000-0000-0000-000000000000'::uuid)
  and coalesce(r.message_id,'00000000-0000-0000-0000-000000000000'::uuid)=coalesce(p_message_id,'00000000-0000-0000-0000-000000000000'::uuid)
  and r.status in ('pending','reviewing')) then raise exception 'duplicate_report'; end if;
 insert into public.content_reports(reporter_id,reported_user_id,report_type,page_id,message_id,reason,details,evidence_paths)
 values(v_reporter,p_reported_user_id,p_report_type,p_page_id,p_message_id,p_reason,left(coalesce(p_details,''),1500),coalesce(p_evidence_paths,'{}')) returning id into v_id;
 return v_id;
end;
$function$;
drop function if exists public.submit_content_report(text,uuid,uuid,uuid,text,text);
revoke all on function public.submit_content_report(text,uuid,uuid,uuid,text,text,text[]) from public, anon;
grant execute on function public.submit_content_report(text,uuid,uuid,uuid,text,text,text[]) to authenticated;
notify pgrst,'reload schema';