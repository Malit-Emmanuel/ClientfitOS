-- Published exercises are readable without MFA only by client accounts (Stage 2).
-- Coaches and owners reach the library through the MFA-gated policy.
drop policy "clients read published exercises" on public.exercises;
create policy "clients read published exercises" on public.exercises
  for select to authenticated
  using (
    is_published
    and (select private.my_org_role()) = 'client'
    and (organisation_id is null or organisation_id = (select private.my_org_id()))
  );
