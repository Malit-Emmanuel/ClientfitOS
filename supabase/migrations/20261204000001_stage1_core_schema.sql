-- ClientFit OS — Stage 1 core schema (coach-entered data)
-- Decision Register v2: one organisation, one coach; clients are profile-only until invited (Stage 2).
-- Every client record stores entered_by and source so client-entered data can join later.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('owner', 'coach', 'client');
create type public.data_source as enum ('coach', 'client', 'device', 'import');
create type public.client_status as enum ('active', 'paused', 'left');
create type public.consent_purpose as enum (
  'service_delivery', 'readiness_screening', 'nutrition', 'progress_photos',
  'ai_assistance', 'storage_outside_kenya', 'client_portal'
);
create type public.consent_method as enum ('in_person_paper', 'in_person_digital', 'in_app');
create type public.screening_outcome as enum ('cleared', 'refer', 'restricted', 'pending');
create type public.goal_type as enum (
  'fat_loss', 'body_composition', 'muscle_gain', 'strength',
  'wellness_mobility', 'endurance', 'sport_performance'
);
create type public.goal_status as enum ('active', 'achieved', 'paused', 'stopped');
create type public.training_environment as enum ('gym', 'home', 'outdoor');
create type public.programme_status as enum ('draft', 'active', 'archived');
create type public.session_status as enum ('planned', 'attempted', 'completed', 'modified', 'skipped');
create type public.coach_presence as enum ('in_person', 'remote', 'client_led');
create type public.review_status as enum ('pending', 'approved', 'edited', 'rejected');
create type public.request_kind as enum ('access', 'correction', 'export', 'deletion', 'objection');

-- ---------------------------------------------------------------------------
-- Organisation and users
-- ---------------------------------------------------------------------------
create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organisation_id uuid references public.organisations (id),
  role public.user_role,
  display_name text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'sw')),
  created_at timestamptz not null default now()
);
comment on table public.profiles is 'New sign-ups get no organisation and no role, so they can see nothing until the owner assigns them.';

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id),
  user_id uuid unique references auth.users (id) on delete set null, -- null until invited (Stage 2)
  preferred_name text not null,
  full_name text,
  date_of_birth date not null,
  sex text check (sex in ('female', 'male', 'prefer_not_to_say')),
  phone text,
  email text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'sw')),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  timezone text not null default 'Africa/Nairobi',
  emergency_contact_name text,
  emergency_contact_phone text,
  status public.client_status not null default 'active',
  left_at timestamptz,
  training_history text,
  schedule_notes text,
  coaching_style_notes text,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coach_assignments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  coach_id uuid not null references auth.users (id),
  starts_on date not null default current_date,
  ends_on date,
  created_at timestamptz not null default now()
);
create index on public.coach_assignments (coach_id, client_id);

-- ---------------------------------------------------------------------------
-- Access helpers (security definer, fixed search_path)
-- ---------------------------------------------------------------------------
create or replace function public.can_coach_client(p_client_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.coach_assignments a
    join public.profiles p on p.id = a.coach_id
    join public.clients c on c.id = a.client_id and c.organisation_id = p.organisation_id
    where a.client_id = p_client_id
      and a.coach_id = (select auth.uid())
      and p.role in ('owner', 'coach')
      and a.starts_on <= current_date
      and (a.ends_on is null or a.ends_on >= current_date)
  );
$$;

create or replace function public.is_own_client_record(p_client_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client_id and c.user_id = (select auth.uid())
  );
$$;

create or replace function public.my_org_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create or replace function public.my_org_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select organisation_id from public.profiles where id = (select auth.uid());
$$;

-- New auth user -> empty profile (no org, no role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Adults only (Decision Q-05)
create or replace function public.enforce_adult_client()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.date_of_birth > (current_date - interval '18 years') then
    raise exception 'ClientFit OS currently supports adults (18+) only';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger clients_adult_check
  before insert or update on public.clients
  for each row execute function public.enforce_adult_client();

-- New client -> assigned to the coach who created it
create or replace function public.assign_creator_as_coach()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null then
    insert into public.coach_assignments (client_id, coach_id) values (new.id, auth.uid());
  end if;
  return new;
end;
$$;
create trigger clients_assign_creator
  after insert on public.clients
  for each row execute function public.assign_creator_as_coach();

-- ---------------------------------------------------------------------------
-- Consent ledger
-- ---------------------------------------------------------------------------
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  purpose public.consent_purpose not null,
  notice_version text not null,
  language text not null default 'en' check (language in ('en', 'sw')),
  method public.consent_method not null default 'in_person_paper',
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  evidence_path text, -- storage path of signed form scan
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);

create or replace function public.has_consent(p_client_id uuid, p_purpose public.consent_purpose)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.consent_records
    where client_id = p_client_id and purpose = p_purpose and withdrawn_at is null
  );
$$;

-- ---------------------------------------------------------------------------
-- Readiness screening, goals, equipment
-- ---------------------------------------------------------------------------
create table public.screenings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  instrument text not null default 'PAR-Q+',
  instrument_version text not null,
  answers jsonb not null default '{}'::jsonb,
  outcome public.screening_outcome not null default 'pending',
  referral_status text,
  restrictions text, -- coach-relevant, plain words; no diagnoses (Q-04)
  review_date date,
  screened_at timestamptz not null default now(),
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  goal_type public.goal_type not null,
  description text,
  baseline_value numeric,
  target_value numeric,
  unit text,
  target_date date,
  status public.goal_status not null default 'active',
  is_primary boolean not null default false,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_equipment (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  environment public.training_environment not null,
  equipment text[] not null default '{}',
  space_notes text,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now(),
  unique (client_id, environment)
);

-- ---------------------------------------------------------------------------
-- Measurements (canonical + original units, corrections never overwrite)
-- ---------------------------------------------------------------------------
create table public.measurement_types (
  code text primary key,
  name_en text not null,
  name_sw text,
  category text not null check (category in ('anthropometry', 'strength', 'aerobic', 'mobility', 'balance', 'vitals', 'other')),
  canonical_unit text not null
);

insert into public.measurement_types (code, name_en, name_sw, category, canonical_unit) values
  ('body_mass', 'Body mass', 'Uzito wa mwili', 'anthropometry', 'kg'),
  ('height', 'Height', 'Urefu', 'anthropometry', 'cm'),
  ('waist', 'Waist circumference', 'Mzunguko wa kiuno', 'anthropometry', 'cm'),
  ('hip', 'Hip circumference', 'Mzunguko wa nyonga', 'anthropometry', 'cm'),
  ('chest', 'Chest circumference', 'Mzunguko wa kifua', 'anthropometry', 'cm'),
  ('arm', 'Arm circumference', 'Mzunguko wa mkono', 'anthropometry', 'cm'),
  ('thigh', 'Thigh circumference', 'Mzunguko wa paja', 'anthropometry', 'cm'),
  ('body_fat_pct', 'Body fat (estimate)', 'Mafuta mwilini (makadirio)', 'anthropometry', '%'),
  ('resting_hr', 'Resting heart rate', 'Mapigo ya moyo wakati wa kupumzika', 'vitals', 'bpm'),
  ('pushups_max', 'Push-ups (max reps)', 'Push-ups (idadi ya juu)', 'strength', 'reps'),
  ('e1rm_squat', 'Estimated 1RM squat', 'Makadirio 1RM squat', 'strength', 'kg'),
  ('e1rm_bench', 'Estimated 1RM bench press', 'Makadirio 1RM bench press', 'strength', 'kg'),
  ('e1rm_deadlift', 'Estimated 1RM deadlift', 'Makadirio 1RM deadlift', 'strength', 'kg'),
  ('plank_hold', 'Plank hold', 'Kushikilia plank', 'strength', 's'),
  ('sit_to_stand_30s', '30-second sit-to-stand', 'Kukaa-kusimama sekunde 30', 'strength', 'reps'),
  ('run_5k', '5 km run time', 'Muda wa kukimbia km 5', 'aerobic', 's'),
  ('step_test_recovery_hr', 'Step test recovery heart rate', 'Mapigo ya moyo baada ya step test', 'aerobic', 'bpm'),
  ('sit_and_reach', 'Sit and reach', 'Kukaa na kufikia', 'mobility', 'cm'),
  ('single_leg_balance', 'Single-leg balance', 'Usawa kwa mguu mmoja', 'balance', 's');

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  type_code text not null references public.measurement_types (code),
  value numeric not null,            -- in canonical unit
  unit text not null,                -- canonical unit
  original_value numeric,
  original_unit text,
  method text,
  device text,
  protocol text,
  conditions text,
  measured_at timestamptz not null default now(),
  quality_flag text check (quality_flag in ('ok', 'unusual', 'needs_verification')),
  supersedes_id uuid references public.measurements (id), -- correction chain
  is_current boolean not null default true,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);
create index on public.measurements (client_id, type_code, measured_at);

-- ---------------------------------------------------------------------------
-- Exercise library, programmes, sessions
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid references public.organisations (id), -- null = shared library
  name_en text not null,
  name_sw text,
  category text not null check (category in ('strength', 'cardio', 'mobility', 'balance', 'functional', 'recovery', 'group')),
  movement_pattern text,
  muscles text[] not null default '{}',
  equipment text[] not null default '{}',
  environments public.training_environment[] not null default '{gym}',
  difficulty smallint check (difficulty between 1 and 5),
  cues_en text,
  cues_sw text,
  safety_notes text,
  video_path text,
  regression_id uuid references public.exercises (id),
  progression_id uuid references public.exercises (id),
  is_published boolean not null default false,
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null,
  version integer not null default 1,
  previous_version_id uuid references public.programmes (id),
  status public.programme_status not null default 'draft',
  goal_id uuid references public.goals (id),
  starts_on date,
  ends_on date,
  rationale text,
  ai_drafted boolean not null default false,
  approved_by uuid references auth.users (id),
  approved_at timestamptz,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);

create table public.programme_items (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  day_label text not null,
  position smallint not null,
  exercise_id uuid not null references public.exercises (id),
  sets smallint,
  reps text,           -- e.g. '8-10'
  duration_s integer,
  distance_m integer,
  load_kg numeric,
  tempo text,
  rest_s integer,
  rpe_target numeric check (rpe_target between 1 and 10),
  rir_target smallint check (rir_target between 0 and 10),
  notes text
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  programme_id uuid references public.programmes (id),
  day_label text,
  scheduled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  environment public.training_environment,
  status public.session_status not null default 'planned',
  coach_presence public.coach_presence not null default 'in_person',
  readiness smallint check (readiness between 1 and 5),
  session_rpe numeric check (session_rpe between 1 and 10),
  pain_reported boolean not null default false,
  skip_reason text, -- only if the client chooses to share
  coach_notes text,
  client_feedback text,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);
create index on public.sessions (client_id, scheduled_at);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  set_number smallint not null,
  planned_reps text,
  planned_load_kg numeric,
  reps smallint,
  load_kg numeric,
  duration_s integer,
  distance_m integer,
  rpe numeric check (rpe between 1 and 10),
  rir smallint check (rir between 0 and 10),
  status public.session_status not null default 'completed',
  substituted_from uuid references public.exercises (id),
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Wellbeing, nutrition (Levels 0–2), appointments, safety
-- ---------------------------------------------------------------------------
create table public.wellbeing_checkins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  checked_at timestamptz not null default now(),
  sleep_hours numeric check (sleep_hours between 0 and 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy smallint check (energy between 1 and 5),
  stress smallint check (stress between 1 and 5),
  soreness smallint check (soreness between 1 and 5),
  mood smallint check (mood between 1 and 5),
  recovery smallint check (recovery between 1 and 5),
  notes text,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);

create table public.nutrition_profiles (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique references public.clients (id) on delete cascade,
  disclosure_level smallint not null default 0 check (disclosure_level between 0 and 2), -- Q-09
  likes text,
  dislikes text,
  cultural_religious_notes text,
  budget_notes text,
  cooking_access text,
  meal_timing text,
  habits jsonb not null default '{}'::jsonb,
  allergies_intolerances text, -- sensitive: only if volunteered
  is_paused boolean not null default false,
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  updated_at timestamptz not null default now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  coach_id uuid not null references auth.users (id) default auth.uid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  environment public.training_environment,
  location_note text,
  status text not null default 'confirmed' check (status in ('requested', 'confirmed', 'completed', 'cancelled', 'no_show')),
  notes text,
  session_id uuid references public.sessions (id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.safety_incidents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  session_id uuid references public.sessions (id),
  occurred_at timestamptz not null default now(),
  kind text not null check (kind in ('red_flag_symptom', 'injury', 'pain', 'near_miss', 'equipment', 'other')),
  description text not null,
  action_taken text,
  referral_made boolean not null default false,
  referral_to text,
  follow_up text,
  status text not null default 'open' check (status in ('open', 'monitoring', 'closed')),
  entered_by uuid references auth.users (id) default auth.uid(),
  source public.data_source not null default 'coach',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- AI: evidence library and recommendations (Addendum B)
-- ---------------------------------------------------------------------------
create table public.evidence_sources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  publisher text not null,
  version text not null,
  url text,
  licence_notes text,
  ai_use_allowed boolean not null default false,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'retired')),
  reviewed_by uuid references auth.users (id),
  review_date date,
  created_at timestamptz not null default now()
);

create table public.evidence_chunks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.evidence_sources (id) on delete cascade,
  section_ref text,
  content text not null,
  language text not null default 'en',
  embedding extensions.vector, -- dimension fixed once the AI provider is chosen (Q-30)
  created_at timestamptz not null default now()
);

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  kind text not null, -- e.g. exercise_explainer, substitution, programme_draft, checkin_summary, projection
  risk_tier smallint not null check (risk_tier between 1 and 3), -- T4 medical is out of scope
  content jsonb not null,
  citations jsonb not null default '[]'::jsonb,
  input_refs jsonb not null default '[]'::jsonb,
  model_version text,
  rule_version text,
  calculator_version text,
  confidence text check (confidence in ('low', 'moderate', 'high', 'insufficient_data')),
  review_status public.review_status not null default 'pending',
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  client_accepted boolean,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Privacy requests and audit log
-- ---------------------------------------------------------------------------
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  kind public.request_kind not null,
  details text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed', 'rejected')),
  received_at timestamptz not null default now(),
  due_on date,
  resolved_at timestamptz,
  resolution text,
  entered_by uuid references auth.users (id) default auth.uid()
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id uuid,
  client_id uuid
);
comment on table public.audit_events is 'Append-only. Records who touched which record; never stores record content.';

create or replace function public.write_audit_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_events (actor_id, action, table_name, record_id, client_id)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    nullif(rec ->> 'id', '')::uuid,
    case when tg_table_name = 'clients' then nullif(rec ->> 'id', '')::uuid
         else nullif(rec ->> 'client_id', '')::uuid end
  );
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.organisations enable row level security;
alter table public.profiles enable row level security;
alter table public.measurement_types enable row level security;
alter table public.exercises enable row level security;
alter table public.evidence_sources enable row level security;
alter table public.evidence_chunks enable row level security;
alter table public.audit_events enable row level security;
alter table public.programme_items enable row level security;
alter table public.set_logs enable row level security;

create policy "members read own organisation" on public.organisations
  for select to authenticated using (id = (select public.my_org_id()));

create policy "users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "users update own display settings" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and role is not distinct from (select public.my_org_role())
    and organisation_id is not distinct from (select public.my_org_id())
  );

create policy "signed-in users read measurement types" on public.measurement_types
  for select to authenticated using (true);

create policy "coaches manage org exercises" on public.exercises
  for all to authenticated
  using ((organisation_id is null or organisation_id = (select public.my_org_id())) and (select public.my_org_role()) in ('owner', 'coach'))
  with check (organisation_id = (select public.my_org_id()) and (select public.my_org_role()) in ('owner', 'coach'));
create policy "clients read published exercises" on public.exercises
  for select to authenticated
  using (is_published and (organisation_id is null or organisation_id = (select public.my_org_id())));

create policy "coaches read evidence" on public.evidence_sources
  for select to authenticated using ((select public.my_org_role()) in ('owner', 'coach'));
create policy "owner manages evidence" on public.evidence_sources
  for all to authenticated using ((select public.my_org_role()) = 'owner') with check ((select public.my_org_role()) = 'owner');
create policy "coaches read evidence chunks" on public.evidence_chunks
  for select to authenticated using ((select public.my_org_role()) in ('owner', 'coach'));
create policy "owner manages evidence chunks" on public.evidence_chunks
  for all to authenticated using ((select public.my_org_role()) = 'owner') with check ((select public.my_org_role()) = 'owner');

create policy "owner reads audit log" on public.audit_events
  for select to authenticated using ((select public.my_org_role()) = 'owner' and public.can_coach_client(client_id));

-- clients table
alter table public.clients enable row level security;
create policy "coaches create clients in own org" on public.clients
  for insert to authenticated
  with check (organisation_id = (select public.my_org_id()) and (select public.my_org_role()) in ('owner', 'coach'));
create policy "coaches read assigned clients" on public.clients
  for select to authenticated using (public.can_coach_client(id) or user_id = (select auth.uid()));
create policy "coaches update assigned clients" on public.clients
  for update to authenticated using (public.can_coach_client(id)) with check (public.can_coach_client(id));
create policy "coaches delete assigned clients" on public.clients
  for delete to authenticated using (public.can_coach_client(id));

alter table public.coach_assignments enable row level security;
create policy "coaches read own assignments" on public.coach_assignments
  for select to authenticated using (coach_id = (select auth.uid()));

-- Every table keyed by client_id: assigned coach has full access; the client can read own rows (Stage 2).
do $$
declare
  t text;
begin
  foreach t in array array[
    'consent_records', 'screenings', 'goals', 'client_equipment', 'measurements',
    'programmes', 'sessions', 'wellbeing_checkins', 'nutrition_profiles',
    'appointments', 'safety_incidents', 'recommendations', 'data_requests'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "assigned coach full access" on public.%I for all to authenticated
         using (public.can_coach_client(client_id)) with check (public.can_coach_client(client_id))', t);
    execute format(
      'create policy "client reads own rows" on public.%I for select to authenticated
         using (public.is_own_client_record(client_id))', t);
    execute format(
      'create trigger audit_%s after insert or update or delete on public.%I
         for each row execute function public.write_audit_event()', t, t);
  end loop;
end;
$$;

create trigger audit_clients after insert or update or delete on public.clients
  for each row execute function public.write_audit_event();

-- Child tables inherit access from their parent
create policy "assigned coach full access" on public.programme_items
  for all to authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id and public.can_coach_client(p.client_id)))
  with check (exists (select 1 from public.programmes p where p.id = programme_id and public.can_coach_client(p.client_id)));
create policy "client reads own rows" on public.programme_items
  for select to authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id and public.is_own_client_record(p.client_id)));

create policy "assigned coach full access" on public.set_logs
  for all to authenticated
  using (exists (select 1 from public.sessions s where s.id = session_id and public.can_coach_client(s.client_id)))
  with check (exists (select 1 from public.sessions s where s.id = session_id and public.can_coach_client(s.client_id)));
create policy "client reads own rows" on public.set_logs
  for select to authenticated
  using (exists (select 1 from public.sessions s where s.id = session_id and public.is_own_client_record(s.client_id)));

-- Helper functions are callable by signed-in users only
revoke execute on function public.can_coach_client(uuid), public.is_own_client_record(uuid),
  public.my_org_role(), public.my_org_id(), public.has_consent(uuid, public.consent_purpose) from public, anon;
grant execute on function public.can_coach_client(uuid), public.is_own_client_record(uuid),
  public.my_org_role(), public.my_org_id(), public.has_consent(uuid, public.consent_purpose) to authenticated;
revoke execute on function public.handle_new_user(), public.write_audit_event(), public.assign_creator_as_coach() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Private storage for consent scans and optional progress photos
-- Path convention: {client_id}/{purpose}/{filename}
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('client-files', 'client-files', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "assigned coach manages client files" on storage.objects
  for all to authenticated
  using (bucket_id = 'client-files' and public.can_coach_client(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'client-files' and public.can_coach_client(((storage.foldername(name))[1])::uuid));
