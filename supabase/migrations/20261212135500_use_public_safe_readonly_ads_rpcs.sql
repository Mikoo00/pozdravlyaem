drop view if exists public.active_site_ads;
drop view if exists public.site_public_announcement;
grant execute on function public.get_active_site_ads() to anon,authenticated;
grant execute on function public.get_site_announcement() to anon,authenticated;