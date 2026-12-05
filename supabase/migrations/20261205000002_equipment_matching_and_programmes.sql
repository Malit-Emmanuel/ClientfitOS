-- Equipment matching for the programme builder.
-- exercises.equipment      = items ALL required (e.g. barbell + squat rack)
-- exercises.equipment_any  = at least ONE of these needed (e.g. dumbbells or kettlebell)
-- Both empty = bodyweight.
alter table public.exercises add column equipment_any text[] not null default '{}';
comment on column public.exercises.equipment is 'Equipment that is ALL required';
comment on column public.exercises.equipment_any is 'At least one of these is required (alternatives)';

-- Which environment a programme is written for, to filter the library.
alter table public.programmes add column environment public.training_environment;

-- At most one active programme per client.
create unique index programmes_one_active_per_client on public.programmes (client_id) where status = 'active';
