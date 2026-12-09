-- Day builder (9 Dec 2026): supersets inside the main workout, plus exercises the coach asked for.
-- A superset is a letter (A, B, C…) shared by exercises done back to back.
alter table public.programme_items add column superset text check (superset ~ '^[A-Z]$');
alter table public.set_logs add column superset text check (superset ~ '^[A-Z]$');
comment on column public.programme_items.superset is 'Exercises with the same letter in a day are done back to back as a superset.';

-- Missing exercises from the coach's leg-day example, saved as drafts for the coach to check and publish.
insert into public.exercises (organisation_id, code, name_en, body_part, target, category, muscles, equipment, equipment_any, environments, difficulty, is_published)
select o.organisation_id, v.code, v.name_en, v.body_part, v.target, v.category, v.muscles, v.equipment, v.equipment_any, v.environments, v.difficulty, false
from (select organisation_id from public.exercises where code = 'EX001' limit 1) o, (values
  ('EX114', 'Flutter Kicks', 'core', 'Lower abs', 'core', array['Lower abs','hip flexors']::text[], '{}'::text[], '{}'::text[], array['gym','home','outdoor']::training_environment[], 1),
  ('EX115', 'Lying Leg Curl', 'legs', 'Hamstrings', 'lower_body', array['Hamstrings']::text[], array['leg curl machine']::text[], '{}'::text[], array['gym']::training_environment[], 1),
  ('EX116', 'Easy Run', 'full_body', 'Cardio', 'cardio', array['Full body','heart and lungs']::text[], '{}'::text[], '{}'::text[], array['gym','home','outdoor']::training_environment[], 1)
) as v(code, name_en, body_part, target, category, muscles, equipment, equipment_any, environments, difficulty)
on conflict do nothing;
