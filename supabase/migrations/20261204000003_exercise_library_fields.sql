-- Exercise library fields to match Emmanuel's library (categories, levels, IDs).
alter table public.exercises
  add column code text,
  add column equipment_note text;

alter table public.exercises drop constraint exercises_category_check;
alter table public.exercises add constraint exercises_category_check check (category in (
  'lower_body', 'upper_push', 'upper_pull', 'core', 'power', 'cardio', 'carry', 'mobility',
  'balance', 'recovery', 'group'
));

alter table public.exercises drop constraint exercises_difficulty_check;
alter table public.exercises add constraint exercises_difficulty_check check (difficulty between 1 and 3);
comment on column public.exercises.difficulty is '1 = Beginner, 2 = Intermediate, 3 = Advanced';
comment on column public.exercises.code is 'Coach-facing ID, e.g. EX001; unique within an organisation';
comment on column public.exercises.equipment_note is 'Equipment as the coach wrote it, including alternatives ("Dumbbell or kettlebell")';

create unique index exercises_org_code_key on public.exercises (organisation_id, code) where code is not null;
