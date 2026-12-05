-- PAR-Q+ is completed on the official, unaltered form; the app records the answers
-- (yes/no only — no condition or medication names, Decision Q-04), the outcome,
-- a scan of the signed form, and when it must be repeated.
alter table public.screenings
  add column form_path text,
  add column valid_until date,
  add column follow_up_completed boolean not null default false,
  add column outcome_overridden boolean not null default false,
  add column override_reason text;

comment on column public.screenings.answers is
  'PAR-Q+ answers as yes/no only: {"general": {"q1": false, ...}, "follow_up": {"s1": false, ...}}. Never condition or medication names.';
comment on column public.screenings.form_path is 'Storage path of the signed form scan in client-files: {client_id}/screening/{file}';
