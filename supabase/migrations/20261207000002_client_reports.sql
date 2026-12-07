-- Coach-reviewed monthly client reports (Blueprint §6-K). The report page renders the
-- client's records live; this table keeps the coach's own words and choices.
create table public.client_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  period_start date not null,
  period_end date not null,
  language text not null default 'en' check (language in ('en', 'sw')),
  highlights text,
  next_focus text,
  include_projections boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'final')),
  finalised_at timestamptz,
  entered_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end > period_start)
);
create index on public.client_reports (client_id, period_start);

alter table public.client_reports enable row level security;
create policy "assigned coach full access" on public.client_reports
  for all to authenticated
  using (private.can_coach_client(client_id)) with check (private.can_coach_client(client_id));
create policy "client reads own final reports" on public.client_reports
  for select to authenticated
  using (status = 'final' and private.is_own_client_record(client_id));
create trigger audit_client_reports after insert or update or delete on public.client_reports
  for each row execute function private.write_audit_event();
