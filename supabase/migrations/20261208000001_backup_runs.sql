-- Nightly backup results (8 Dec 2026). The backup job (backup/ in the repo, run on
-- Railway) inserts one row per run after its restore check. The owner sees a warning
-- on the coach home page when the last good backup is missing or older than 36 hours.
create table public.backup_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null,
  finished_at timestamptz not null default now(),
  ok boolean not null,
  message text not null,
  object_key text,
  dump_bytes bigint not null default 0,
  files_count integer not null default 0,
  files_bytes bigint not null default 0,
  tables_checked integer not null default 0,
  rows_checked bigint not null default 0
);
comment on table public.backup_runs is 'One row per nightly backup run. Written by the backup job; the owner reads it.';
create index backup_runs_finished_at_idx on public.backup_runs (finished_at desc);

alter table public.backup_runs enable row level security;
create policy "owner reads backup runs" on public.backup_runs for select to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner');
revoke all on public.backup_runs from anon;
revoke insert, update, delete, truncate on public.backup_runs from authenticated;
