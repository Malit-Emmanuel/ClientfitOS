-- Digital questionnaire engine (PAR-Q+ option C).
-- The owner loads the official wording once; a version is then LOCKED and can never be
-- edited (the PAR-Q+ must be used unchanged). A locked version can only be ENABLED once a
-- permission reference is recorded (licence is CC BY-NC-ND 4.0: commercial use needs
-- written permission from the PAR-Q+ Collaboration).
create table public.questionnaire_versions (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id),
  instrument text not null default 'PAR-Q+',
  version_label text not null,
  content jsonb not null default '{}'::jsonb,
  source_note text,
  permission_reference text,
  stores_condition_details boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'locked', 'retired')),
  enabled boolean not null default false,
  locked_at timestamptz,
  locked_by uuid references auth.users (id),
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now(),
  constraint enabled_needs_lock_and_permission check (
    not enabled or (status = 'locked' and coalesce(length(trim(permission_reference)), 0) > 0)
  )
);
comment on column public.questionnaire_versions.stores_condition_details is
  'False until legal advice under DPA s.46: condition/medication names are then not stored.';

create unique index questionnaire_one_enabled on public.questionnaire_versions (organisation_id, instrument) where enabled;

-- Locked content can never change.
create or replace function private.protect_locked_questionnaire()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.status <> 'draft' and (new.content is distinct from old.content or new.version_label is distinct from old.version_label) then
    raise exception 'A locked questionnaire version cannot be edited. Create a new version instead.';
  end if;
  if old.status = 'retired' and new.status <> 'retired' then
    raise exception 'A retired version cannot be reactivated.';
  end if;
  return new;
end;
$$;
create trigger questionnaire_locked_guard
  before update on public.questionnaire_versions
  for each row execute function private.protect_locked_questionnaire();

alter table public.questionnaire_versions enable row level security;
create policy "coaches read org questionnaires" on public.questionnaire_versions
  for select to authenticated
  using ((select private.session_is_mfa()) and organisation_id = (select private.my_org_id()) and (select private.my_org_role()) in ('owner', 'coach'));
create policy "owner manages questionnaires" on public.questionnaire_versions
  for all to authenticated
  using ((select private.session_is_mfa()) and organisation_id = (select private.my_org_id()) and (select private.my_org_role()) = 'owner')
  with check ((select private.session_is_mfa()) and organisation_id = (select private.my_org_id()) and (select private.my_org_role()) = 'owner');

-- Screenings remember which questionnaire version and how they were completed.
alter table public.screenings
  add column questionnaire_version_id uuid references public.questionnaire_versions (id),
  add column completion_method text not null default 'paper' check (completion_method in ('paper', 'digital')),
  add column signature_path text;
comment on column public.screenings.answers is
  'YES/NO only. Paper: {"general":{"q1":false..}, "follow_up":{"s1":false..}, "conditions_present":{"s1":true..}}. Digital: also {"items":{"<question id>":true|false}}. Never condition or medication names unless stores_condition_details is enabled.';
