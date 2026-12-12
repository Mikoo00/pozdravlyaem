-- Super-admin role, protected site controls and internal feed advertisements.
alter table private.site_admins add column if not exists role text not null default 'admin';
alter table private.site_admins drop constraint if exists site_admins_role_check;
alter table private.site_admins add constraint site_admins_role_check check(role in ('admin','super_admin'));

create or replace function private.is_site_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from private.site_admins a where a.user_id=(select auth.uid())); $$;
create or replace function private.is_site_super_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from private.site_admins a where a.user_id=(select auth.uid()) and a.role='super_admin'); $$;
create or replace function public.get_my_access_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('is_admin',private.is_site_admin(),'is_super_admin',private.is_site_super_admin(),'is_banned',private.is_user_banned((select auth.uid())),
 'ban_expires_at',(select b.expires_at from public.site_bans b where b.user_id=(select auth.uid()) and b.revoked_at is null and b.starts_at<=now() and (b.expires_at is null or b.expires_at>now()) order by b.created_at desc limit 1))
 where (select auth.uid()) is not null;
$$;

alter table public.moderation_audit_log drop constraint if exists moderation_audit_log_action_check;
alter table public.moderation_audit_log add constraint moderation_audit_log_action_check check(action=any(array['report_reviewed','user_banned','user_unbanned','publication_removed','report_context_viewed','closed_reports_archived','admin_role_granted','admin_role_revoked','site_setting_updated','ad_created','ad_updated','ad_archived']::text[]));

create table if not exists private.site_settings(setting_key text primary key,setting_value jsonb not null,updated_by uuid references auth.users(id) on delete set null,updated_at timestamptz not null default now());
alter table private.site_settings enable row level security; revoke all on private.site_settings from public,anon,authenticated;
insert into private.site_settings(setting_key,setting_value) values('maintenance_mode','false'::jsonb),('registration_enabled','true'::jsonb),('ads_enabled','true'::jsonb),('announcement','""'::jsonb) on conflict(setting_key) do nothing;

create table if not exists private.site_ads(id uuid primary key default gen_random_uuid(),title text not null,body text not null default '',image_url text,target_url text,status text not null default 'draft' check(status in ('draft','active','paused','archived')),placement text not null default 'feed' check(placement in ('feed')),starts_at timestamptz,ends_at timestamptz,created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),constraint site_ads_title_check check(char_length(trim(title)) between 2 and 120),constraint site_ads_body_check check(char_length(body)<=1000),constraint site_ads_url_check check(target_url is null or target_url ~* '^https?://'));
create index if not exists site_ads_active_idx on private.site_ads(status,starts_at,ends_at) where status='active';
alter table private.site_ads enable row level security; revoke all on private.site_ads from public,anon,authenticated;

create or replace function public.superadmin_list_staff() returns table(user_id uuid,email text,display_name text,role_name text,created_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if;
 return query select a.user_id,u.email::text,coalesce(p.display_name,split_part(coalesce(u.email,''),'@',1)),a.role,a.created_at from private.site_admins a left join auth.users u on u.id=a.user_id left join public.profiles p on p.user_id=a.user_id order by case a.role when 'super_admin' then 0 else 1 end,a.created_at;
end; $$;
create or replace function public.superadmin_search_users(p_query text) returns table(user_id uuid,email text,display_name text,role_name text) language plpgsql stable security definer set search_path='' as $$
declare q text:=left(trim(coalesce(p_query,'')),120);
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if; if char_length(q)<2 then return; end if;
 return query select u.id,u.email::text,coalesce(p.display_name,split_part(coalesce(u.email,''),'@',1)),case when a.role='super_admin' then 'super_admin' when a.role='admin' then 'admin' else 'member' end from auth.users u left join public.profiles p on p.user_id=u.id left join private.site_admins a on a.user_id=u.id where u.email ilike '%'||q||'%' or p.display_name ilike '%'||q||'%' order by case when lower(u.email)=lower(q) then 0 else 1 end,u.created_at desc limit 30;
end; $$;
create or replace function public.superadmin_set_admin_role(p_user_id uuid,p_role text) returns void language plpgsql security definer set search_path='' as $$
declare existing_role text;
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if;
 if p_user_id is null or p_user_id=(select auth.uid()) then raise exception 'cannot_change_own_role'; end if;
 if p_role is null or p_role not in ('admin','member') then raise exception 'invalid_role'; end if;
 select role into existing_role from private.site_admins where user_id=p_user_id;
 if existing_role='super_admin' then raise exception 'cannot_change_super_admin'; end if;
 if p_role='admin' then insert into private.site_admins(user_id,role) values(p_user_id,'admin') on conflict(user_id) do update set role='admin';
  insert into public.moderation_audit_log(admin_id,action,target_user_id,reason) values((select auth.uid()),'admin_role_granted',p_user_id,'Назначение администратором.');
 else delete from private.site_admins where user_id=p_user_id and role='admin'; if found then insert into public.moderation_audit_log(admin_id,action,target_user_id,reason) values((select auth.uid()),'admin_role_revoked',p_user_id,'Снятие роли администратора.'); end if; end if;
end; $$;

create or replace function public.superadmin_list_settings() returns table(setting_key text,setting_value jsonb,updated_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if; return query select s.setting_key,s.setting_value,s.updated_at from private.site_settings s order by s.setting_key; end; $$;
create or replace function public.superadmin_update_setting(p_key text,p_value jsonb) returns void language plpgsql security definer set search_path='' as $$
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if;
 if p_key not in ('maintenance_mode','registration_enabled','ads_enabled','announcement') then raise exception 'setting_not_allowed'; end if;
 if p_key in ('maintenance_mode','registration_enabled','ads_enabled') and jsonb_typeof(p_value)<>'boolean' then raise exception 'invalid_setting_value'; end if;
 if p_key='announcement' and (jsonb_typeof(p_value)<>'string' or char_length(p_value #>> '{}')>500) then raise exception 'invalid_setting_value'; end if;
 insert into private.site_settings(setting_key,setting_value,updated_by,updated_at) values(p_key,p_value,(select auth.uid()),now()) on conflict(setting_key) do update set setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=now();
 insert into public.moderation_audit_log(admin_id,action,reason) values((select auth.uid()),'site_setting_updated',p_key);
end; $$;

create or replace function public.superadmin_list_ads() returns table(id uuid,title text,body text,image_url text,target_url text,status text,starts_at timestamptz,ends_at timestamptz,created_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if; return query select a.id,a.title,a.body,a.image_url,a.target_url,a.status,a.starts_at,a.ends_at,a.created_at from private.site_ads a order by a.created_at desc limit 200; end; $$;
create or replace function public.superadmin_save_ad(p_id uuid,p_title text,p_body text,p_image_url text,p_target_url text,p_status text,p_starts_at timestamptz,p_ends_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if;
 if char_length(trim(coalesce(p_title,''))) not between 2 and 120 or char_length(coalesce(p_body,''))>1000 then raise exception 'invalid_ad_content'; end if;
 if p_status not in ('draft','active','paused','archived') then raise exception 'invalid_ad_status'; end if;
 if p_target_url is not null and p_target_url !~* '^https?://' then raise exception 'invalid_ad_url'; end if;
 if p_ends_at is not null and p_starts_at is not null and p_ends_at<=p_starts_at then raise exception 'invalid_ad_schedule'; end if;
 if p_id is null then insert into private.site_ads(title,body,image_url,target_url,status,starts_at,ends_at,created_by) values(trim(p_title),coalesce(p_body,''),nullif(trim(p_image_url),''),nullif(trim(p_target_url),''),p_status,p_starts_at,p_ends_at,(select auth.uid())) returning id into v_id;
  insert into public.moderation_audit_log(admin_id,action,reason) values((select auth.uid()),'ad_created',trim(p_title));
 else update private.site_ads set title=trim(p_title),body=coalesce(p_body,''),image_url=nullif(trim(p_image_url),''),target_url=nullif(trim(p_target_url),''),status=p_status,starts_at=p_starts_at,ends_at=p_ends_at,updated_at=now() where id=p_id returning id into v_id;
  if v_id is null then raise exception 'ad_not_found'; end if; insert into public.moderation_audit_log(admin_id,action,reason) values((select auth.uid()),'ad_updated',trim(p_title)); end if; return v_id;
end; $$;
create or replace function public.superadmin_archive_ad(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if; update private.site_ads set status='archived',updated_at=now() where id=p_id; if not found then raise exception 'ad_not_found'; end if; insert into public.moderation_audit_log(admin_id,action,reason) values((select auth.uid()),'ad_archived',p_id::text); end; $$;
create or replace function public.get_active_site_ads() returns table(id uuid,title text,body text,image_url text,target_url text) language sql stable security definer set search_path='' as $$
 select a.id,a.title,a.body,a.image_url,a.target_url from private.site_ads a where a.status='active' and (a.starts_at is null or a.starts_at<=now()) and (a.ends_at is null or a.ends_at>now()) and coalesce((select (s.setting_value #>> '{}')::boolean from private.site_settings s where s.setting_key='ads_enabled'),true) order by a.created_at desc limit 5;
$$;
create or replace function public.admin_ban_user(p_user_id uuid,p_reason text,p_duration_hours integer default null) returns uuid language plpgsql security definer set search_path='' as $$
declare v_ban_id uuid; v_target_role text;
begin if not private.is_site_admin() then raise exception 'admin_required' using errcode='42501'; end if; if p_user_id=(select auth.uid()) then raise exception 'cannot_ban_self'; end if;
 select role into v_target_role from private.site_admins where user_id=p_user_id;
 if v_target_role='super_admin' then raise exception 'cannot_ban_super_admin'; end if;
 if v_target_role='admin' and not private.is_site_super_admin() then raise exception 'super_admin_required_to_ban_admin' using errcode='42501'; end if;
 if char_length(trim(p_reason))<3 or char_length(p_reason)>1000 then raise exception 'invalid_reason'; end if;
 if p_duration_hours is not null and (p_duration_hours<1 or p_duration_hours>87600) then raise exception 'invalid_duration'; end if;
 insert into public.site_bans(user_id,reason,expires_at,created_by) values(p_user_id,trim(p_reason),case when p_duration_hours is null then null else now()+make_interval(hours=>p_duration_hours) end,(select auth.uid())) returning id into v_ban_id;
 insert into public.moderation_audit_log(admin_id,action,target_user_id,reason) values((select auth.uid()),'user_banned',p_user_id,trim(p_reason)); return v_ban_id;
end; $$;
create or replace function public.admin_unban_user(p_ban_id uuid,p_note text default null) returns void language plpgsql security definer set search_path='' as $$
declare v_user_id uuid; v_target_role text;
begin if not private.is_site_admin() then raise exception 'admin_required' using errcode='42501'; end if;
 update public.site_bans set revoked_at=now(),revoked_by=(select auth.uid()) where id=p_ban_id and revoked_at is null returning user_id into v_user_id;
 if v_user_id is null then raise exception 'active_ban_not_found'; end if;
 select role into v_target_role from private.site_admins where user_id=v_user_id;
 if v_target_role in ('admin','super_admin') and not private.is_site_super_admin() then raise exception 'super_admin_required_to_unban_admin' using errcode='42501'; end if;
 insert into public.moderation_audit_log(admin_id,action,target_user_id,reason) values((select auth.uid()),'user_unbanned',v_user_id,left(coalesce(p_note,''),1000));
end; $$;

insert into private.site_admins(user_id,role) select id,'super_admin' from auth.users where lower(email)=lower('nogovicynmihail016@gmail.com') on conflict(user_id) do update set role='super_admin';
revoke all on function public.superadmin_list_staff() from public,anon;
revoke all on function public.superadmin_search_users(text) from public,anon;
revoke all on function public.superadmin_set_admin_role(uuid,text) from public,anon;
revoke all on function public.superadmin_list_settings() from public,anon;
revoke all on function public.superadmin_update_setting(text,jsonb) from public,anon;
revoke all on function public.superadmin_list_ads() from public,anon;
revoke all on function public.superadmin_save_ad(uuid,text,text,text,text,text,timestamptz,timestamptz) from public,anon;
revoke all on function public.superadmin_archive_ad(uuid) from public,anon;
revoke all on function public.get_active_site_ads() from public;
grant execute on function public.superadmin_list_staff() to authenticated;
grant execute on function public.superadmin_search_users(text) to authenticated;
grant execute on function public.superadmin_set_admin_role(uuid,text) to authenticated;
grant execute on function public.superadmin_list_settings() to authenticated;
grant execute on function public.superadmin_update_setting(text,jsonb) to authenticated;
grant execute on function public.superadmin_list_ads() to authenticated;
grant execute on function public.superadmin_save_ad(uuid,text,text,text,text,text,timestamptz,timestamptz) to authenticated;
grant execute on function public.superadmin_archive_ad(uuid) to authenticated;
grant execute on function public.get_active_site_ads() to anon,authenticated;
