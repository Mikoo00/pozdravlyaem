-- Supabase upsert includes the conflict key in its update set by default.
-- RLS still ensures the user can only keep their own user_id.
grant update (user_id, display_name, bio, avatar_path, updated_at)
on public.profiles to authenticated;
notify pgrst, 'reload schema';