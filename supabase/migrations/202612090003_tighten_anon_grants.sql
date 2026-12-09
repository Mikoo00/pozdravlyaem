revoke all on public.pages from anon;
revoke all on public.pages from public;
grant select (id, slug, occasion, recipient_name, title, message, cover_path, status) on public.pages to anon;

revoke all on public.wishes from anon;
revoke all on public.wishes from public;
grant select on public.wishes to anon;
grant insert (page_id, author_name, content) on public.wishes to anon;
