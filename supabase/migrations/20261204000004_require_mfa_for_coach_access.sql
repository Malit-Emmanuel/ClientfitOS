-- Coaches and owners must have completed MFA (aal2) in the current session before the
-- database returns any client data or exercise library rows (Blueprint §13).
create or replace function private.session_is_mfa()
returns boolean
language sql stable set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;
grant execute on function private.session_is_mfa() to authenticated;

create or replace function private.can_coach_client(p_client_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.session_is_mfa() and exists (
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

-- Creating a client also requires MFA.
drop policy "coaches create clients in own org" on public.clients;
create policy "coaches create clients in own org" on public.clients
  for insert to authenticated
  with check (
    (select private.session_is_mfa())
    and organisation_id = (select private.my_org_id())
    and (select private.my_org_role()) in ('owner', 'coach')
  );

drop policy "coaches manage org exercises" on public.exercises;
create policy "coaches manage org exercises" on public.exercises
  for all to authenticated
  using (
    (select private.session_is_mfa())
    and (organisation_id is null or organisation_id = (select private.my_org_id()))
    and (select private.my_org_role()) in ('owner', 'coach')
  )
  with check (
    (select private.session_is_mfa())
    and organisation_id = (select private.my_org_id())
    and (select private.my_org_role()) in ('owner', 'coach')
  );

drop policy "coaches read evidence" on public.evidence_sources;
create policy "coaches read evidence" on public.evidence_sources
  for select to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) in ('owner', 'coach'));
drop policy "owner manages evidence" on public.evidence_sources;
create policy "owner manages evidence" on public.evidence_sources
  for all to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner')
  with check ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner');
drop policy "coaches read evidence chunks" on public.evidence_chunks;
create policy "coaches read evidence chunks" on public.evidence_chunks
  for select to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) in ('owner', 'coach'));
drop policy "owner manages evidence chunks" on public.evidence_chunks;
create policy "owner manages evidence chunks" on public.evidence_chunks
  for all to authenticated
  using ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner')
  with check ((select private.session_is_mfa()) and (select private.my_org_role()) = 'owner');
