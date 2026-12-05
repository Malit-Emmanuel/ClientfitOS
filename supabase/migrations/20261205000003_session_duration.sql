-- Session length as reported by the coach (sessions are often logged afterwards).
alter table public.sessions add column duration_min smallint check (duration_min between 1 and 600);
