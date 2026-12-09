-- Sessions run for 2 hours. At the 2-hour mark the coach is asked whether to stop;
-- they can add up to 30 minutes once. No answer within 2 minutes ends the session.
alter table public.sessions
  add column if not exists extra_min smallint not null default 0 check (extra_min between 0 and 30);

-- Ends sessions past their limit: 2 hours plus any extra time, plus 2 minutes to answer the
-- question (or to let the open page save its last sets) and 1 minute of grace.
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
    select id, started_at, extra_min from public.sessions
    where completed_at is null and started_at is not null
      and started_at + make_interval(mins => 120 + extra_min + 3) < now()
    for update skip locked
  loop
    update public.set_logs set status = 'skipped' where session_id = r.id and status = 'planned';
    select count(*), count(*) filter (where status in ('completed', 'modified')), count(*) filter (where status = 'completed')
      into total, done, completed
      from public.set_logs where session_id = r.id;
    update public.sessions
      set status = (case when total = 0 then 'attempted' when done = 0 then 'skipped' when completed = total then 'completed' else 'modified' end)::public.session_status,
          completed_at = r.started_at + make_interval(mins => 120 + r.extra_min),
          duration_min = coalesce(duration_min, 120 + r.extra_min),
          ended_automatically = true
      where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.end_overdue_sessions() from public, anon;
grant execute on function public.end_overdue_sessions() to authenticated;

select cron.alter_job((select jobid from cron.job where jobname = 'end-overdue-sessions'), schedule => '* * * * *');
