-- Body parts ticked when a session's workout is built at the start ("today: back, chest, arms, core").
-- Adding or swapping exercises during the session then only offers these parts (plus warm-up and full body).
alter table public.sessions
  add column if not exists body_parts text[] not null default '{}';
