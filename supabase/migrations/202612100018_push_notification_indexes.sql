create index if not exists notifications_actor_id_idx on public.notifications(actor_id);
drop policy if exists "Service role can read push config" on public.push_private_config;
create policy "Service role can read push config" on public.push_private_config for select to service_role using (true);
