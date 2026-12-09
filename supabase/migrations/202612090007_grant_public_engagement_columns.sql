-- Keep the least-privilege column grants introduced by the previous migration,
-- while exposing only the new public engagement/media fields to visitors.
grant select (view_count, like_count, media_path, media_type)
on public.pages to anon;
notify pgrst, 'reload schema';