-- Move access-helper functions out of the API-exposed public schema so they
-- cannot be called directly through /rest/v1/rpc. RLS policies keep working
-- because they reference the functions by identity, not by name.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.can_coach_client(uuid) set schema private;
alter function public.is_own_client_record(uuid) set schema private;
alter function public.my_org_role() set schema private;
alter function public.my_org_id() set schema private;
alter function public.has_consent(uuid, public.consent_purpose) set schema private;
alter function public.handle_new_user() set schema private;
alter function public.write_audit_event() set schema private;
alter function public.assign_creator_as_coach() set schema private;
alter function public.enforce_adult_client() set schema private;
