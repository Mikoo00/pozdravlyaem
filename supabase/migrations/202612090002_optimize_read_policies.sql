drop policy if exists "Owners read their pages" on public.pages;
drop policy if exists "Public can read published pages" on public.pages;
create policy "Read own or published pages" on public.pages for select to authenticated
using ((select auth.uid()) = owner_id or status = 'published');
create policy "Public can read published pages" on public.pages for select to anon
using (status = 'published');

drop policy if exists "Owners read wishes for their pages" on public.wishes;
drop policy if exists "Public can read approved wishes" on public.wishes;
create policy "Read owned or approved wishes" on public.wishes for select to authenticated
using (
  exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid()))
  or
  (status = 'approved' and exists (select 1 from public.pages p where p.id = page_id and p.status = 'published'))
);
create policy "Public can read approved wishes" on public.wishes for select to anon
using (status = 'approved' and exists (select 1 from public.pages p where p.id = page_id and p.status = 'published'));
