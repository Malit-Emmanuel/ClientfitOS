-- Parts of a training day (9 Dec 2026): opening stretch, warm-up, main workout, cool-down, closing stretch.
-- Existing items and sets count as the main workout.
alter table public.programme_items
  add column phase text not null default 'main'
  check (phase in ('stretch_start', 'warm_up', 'main', 'cool_down', 'stretch_end'));
alter table public.set_logs
  add column phase text not null default 'main'
  check (phase in ('stretch_start', 'warm_up', 'main', 'cool_down', 'stretch_end'));
comment on column public.programme_items.phase is 'Part of the day: stretch_start, warm_up, main, cool_down, stretch_end.';
comment on column public.set_logs.phase is 'Part of the day the set belongs to, copied from the programme item.';
