create or replace function public.submit_public_comment(
  p_slug text,
  p_author_name text,
  p_content text
)
returns table(id uuid, author_name text, content text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_page_id uuid;
begin
  if p_slug is null or char_length(p_slug) < 8 or char_length(p_slug) > 64
     or p_author_name is null or char_length(btrim(p_author_name)) < 2 or char_length(btrim(p_author_name)) > 60
     or p_content is null or char_length(btrim(p_content)) < 2 or char_length(btrim(p_content)) > 1000 then
    raise exception 'invalid_comment';
  end if;
  select p.id into v_page_id from public.pages p
  where p.slug = p_slug and p.status = 'published';
  if v_page_id is null then raise exception 'page_not_found'; end if;
  return query
    insert into public.wishes(page_id, author_name, content, status)
    values (v_page_id, btrim(p_author_name), btrim(p_content), 'approved')
    returning wishes.id, wishes.author_name, wishes.content, wishes.created_at;
end;
$$;
revoke all on function public.submit_public_comment(text,text,text) from public;
grant execute on function public.submit_public_comment(text,text,text) to anon, authenticated;