-- Self-improvement loop, step 1 (16 Dec 2026): the app keeps a record of what goes wrong.
-- Server errors (web and API), slow API requests and feedback from signed-in users land here.
-- A scheduled agent reads this table and proposes fixes as pull requests; nothing changes
-- the live app without the owner merging.
--
-- Privacy: rows never hold client records. Callers send a route pattern (e.g.
-- /coach/clients/[id]), not the real URL, and messages are scrubbed of emails and phone
-- numbers before they are sent. This function also caps lengths and the write rate.

create table public.app_events (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  source text not null check (source in ('web', 'api')),
  kind text not null check (kind in ('error', 'slow', 'feedback')),
  route text,
  message text not null,
  fingerprint text,
  status_code integer,
  duration_ms integer,
  release text,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'new' check (status in ('new', 'triaged', 'fixed', 'ignored'))
);
comment on table public.app_events is
  'Errors, slow requests and user feedback for the self-improvement loop. Never holds client records.';
create index app_events_occurred_at_idx on public.app_events (occurred_at desc);
create index app_events_open_idx on public.app_events (fingerprint) where status in ('new', 'triaged');

alter table public.app_events enable row level security;
create policy "owner reads app events" on public.app_events for select to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner');
create policy "owner updates app event status" on public.app_events for update to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner')
  with check ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner');
revoke all on public.app_events from anon;
revoke insert, delete, truncate on public.app_events from authenticated;
-- The owner may only change the status column.
revoke update on public.app_events from authenticated;
grant update (status) on public.app_events to authenticated;

-- The only way in. Callable with the public key so the web server and the API can report
-- errors without a secret key; feedback needs a signed-in user.
create or replace function public.log_app_event(
  p_source text,
  p_kind text,
  p_message text,
  p_route text default null,
  p_fingerprint text default null,
  p_status_code integer default null,
  p_duration_ms integer default null,
  p_release text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if p_source not in ('web', 'api') or p_kind not in ('error', 'slow', 'feedback') then
    raise exception 'invalid event';
  end if;
  if p_kind = 'feedback' and v_user is null then
    raise exception 'sign in to send feedback';
  end if;
  if coalesce(length(trim(p_message)), 0) = 0 then
    return;
  end if;
  -- Flood guard: drop events beyond 120 a minute (a crash loop must not fill the database).
  if (select count(*) from public.app_events where occurred_at > now() - interval '1 minute') >= 120 then
    return;
  end if;
  insert into public.app_events (source, kind, route, message, fingerprint, status_code, duration_ms, release, user_id)
  values (
    p_source,
    p_kind,
    left(p_route, 200),
    left(p_message, 1000),
    left(p_fingerprint, 64),
    p_status_code,
    greatest(0, least(p_duration_ms, 600000)),
    left(p_release, 40),
    case when p_kind = 'feedback' then v_user else null end
  );
end;
$$;
revoke all on function public.log_app_event(text, text, text, text, text, integer, integer, text) from public;
grant execute on function public.log_app_event(text, text, text, text, text, integer, integer, text) to anon, authenticated;
