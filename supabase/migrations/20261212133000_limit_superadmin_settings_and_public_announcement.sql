create or replace function public.superadmin_update_setting(p_key text,p_value jsonb)
returns void language plpgsql security definer set search_path=''
as $$
begin
 if not private.is_site_super_admin() then raise exception 'super_admin_required' using errcode='42501'; end if;
 if p_key not in ('ads_enabled','announcement') then raise exception 'setting_not_allowed'; end if;
 if p_key='ads_enabled' and jsonb_typeof(p_value)<>'boolean' then raise exception 'invalid_setting_value'; end if;
 if p_key='announcement' and (jsonb_typeof(p_value)<>'string' or char_length(p_value #>> '{}')>500) then raise exception 'invalid_setting_value'; end if;
 insert into private.site_settings(setting_key,setting_value,updated_by,updated_at)
 values(p_key,p_value,(select auth.uid()),now())
 on conflict(setting_key) do update set setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=now();
 insert into public.moderation_audit_log(admin_id,action,reason) values((select auth.uid()),'site_setting_updated',p_key);
end; $$;
create or replace function public.get_site_announcement()
returns text language sql stable security definer set search_path=''
as $$ select coalesce((select s.setting_value #>> '{}' from private.site_settings s where s.setting_key='announcement'),'') $$;
revoke all on function public.get_site_announcement() from public;
grant execute on function public.get_site_announcement() to anon,authenticated;