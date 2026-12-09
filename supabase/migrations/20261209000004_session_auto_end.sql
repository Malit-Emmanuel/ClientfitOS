-- A session ends when the coach presses End session, or by itself 2 hours after it started.
alter table public.sessions
  add column if not exists ended_automatically boolean not null default false;

create index if not exists sessions_open_idx on public.sessions (started_at) where completed_at is null;

-- Ends every session that started more than 2 hours ago and is still open:
-- sets not yet marked become skipped, and the outcome follows the same rule as the app
-- (all done = completed, some done = modified, none done = skipped, no sets = attempted).
create or replace function public.end_overdue_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
  total integer;
  done integer;
  completed integer;
begin
  for r in
    select id, started_at from public.sessions
    where completed_at is null and started_at is not null and started_at < now() - interval '2 hours'
    for update skip locked
  loop
    update public.set_logs set status = 'skipped' where session_id = r.id and status = 'planned';
    select count(*), count(*) filter (where status in ('completed', 'modified')), count(*) filter (where status = 'completed')
      into total, done, completed
      from public.set_logs where session_id = r.id;
    update public.sessions
      set status = (case when total = 0 then 'attempted' when done = 0 then 'skipped' when completed = total then 'completed' else 'modified' end)::public.session_status,
          completed_at = r.started_at + interval '2 hours',
          duration_min = coalesce(duration_min, 120),
          ended_automatically = true
      where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.end_overdue_sessions() from public, anon;
grant execute on function public.end_overdue_sessions() to authenticated;

-- Check every 5 minutes; the app also calls it when a session page opens.
create extension if not exists pg_cron;
select cron.schedule('end-overdue-sessions', '*/5 * * * *', 'select public.end_overdue_sessions()');
