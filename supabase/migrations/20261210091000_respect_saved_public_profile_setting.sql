drop policy if exists "Users can read own activity and public profile activity" on public.page_user_activity;
create policy "Users can read own activity and public profile activity"
on public.page_user_activity for select to authenticated
using (
 user_id=(select auth.uid())
 or (
  activity_type <> 'save'
  or exists(select 1 from public.profiles p where p.user_id=page_user_activity.user_id and p.saved_public=true)
 )
);