alter table public.moderation_audit_log
  drop constraint if exists moderation_audit_log_action_check;

alter table public.moderation_audit_log
  add constraint moderation_audit_log_action_check
  check (action = any (array[
    'report_reviewed'::text,
    'user_banned'::text,
    'user_unbanned'::text,
    'publication_removed'::text,
    'report_context_viewed'::text,
    'closed_reports_archived'::text
  ]));

notify pgrst, 'reload schema';
