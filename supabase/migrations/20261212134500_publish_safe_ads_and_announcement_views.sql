create or replace view public.active_site_ads as
select a.id,a.title,a.body,a.image_url,a.target_url
from private.site_ads a
where a.status='active'
 and (a.starts_at is null or a.starts_at<=now())
 and (a.ends_at is null or a.ends_at>now())
 and coalesce((select (s.setting_value #>> '{}')::boolean from private.site_settings s where s.setting_key='ads_enabled'),true);
create or replace view public.site_public_announcement as
select coalesce(s.setting_value #>> '{}','') as announcement
from private.site_settings s where s.setting_key='announcement';
grant select on public.active_site_ads to anon,authenticated;
grant select on public.site_public_announcement to anon,authenticated;
revoke all on function public.get_active_site_ads() from public,anon,authenticated;
revoke all on function public.get_site_announcement() from public,anon,authenticated;