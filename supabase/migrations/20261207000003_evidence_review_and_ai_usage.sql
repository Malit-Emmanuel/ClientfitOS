-- Step 10: evidence library review + AI usage receipts (Addendum B §B3)
-- Rule: the AI may only use evidence the owner has approved, chunk by chunk.

alter table public.evidence_chunks
  add column title text,
  add column status text not null default 'proposed' check (status in ('proposed', 'approved', 'retired')),
  add column reviewed_by uuid references auth.users (id),
  add column reviewed_at timestamptz,
  add column updated_at timestamptz not null default now();

create index evidence_chunks_approved_idx on public.evidence_chunks (source_id) where status = 'approved';

-- Approval needs a reviewer and a date; the AI never reads anything else.
alter table public.evidence_chunks add constraint evidence_chunk_review_recorded
  check (status <> 'approved' or (reviewed_by is not null and reviewed_at is not null));
alter table public.evidence_sources add constraint evidence_source_review_recorded
  check (status <> 'approved' or (reviewed_by is not null and review_date is not null));

-- Receipts: what the AI was asked, which rules fired, what it cost.
alter table public.recommendations
  add column question text,
  add column safety jsonb not null default '{}'::jsonb,
  add column usage jsonb not null default '{}'::jsonb,
  add column provider text;

create trigger audit_evidence_sources after insert or update or delete on public.evidence_sources
  for each row execute function private.write_audit_event();
create trigger audit_evidence_chunks after insert or update or delete on public.evidence_chunks
  for each row execute function private.write_audit_event();

-- Seed: WHO 2020 physical activity guidelines as PROPOSED rule cards.
-- Written in our own words with section references; the owner reads and approves each one.
with src as (
  insert into public.evidence_sources (title, publisher, version, url, licence_notes, ai_use_allowed, status)
  values (
    'WHO guidelines on physical activity and sedentary behaviour',
    'World Health Organization',
    '2020',
    'https://www.who.int/publications/i/item/9789240015128',
    'Licence CC BY-NC-SA 3.0 IGO. Cards are paraphrased summaries with citation; no WHO text is reproduced. Check the licence before any commercial use.',
    false,
    'proposed'
  )
  returning id
)
insert into public.evidence_chunks (source_id, section_ref, title, content, language)
select src.id, c.section_ref, c.title, c.content, 'en'
from src, (values
  ('Adults 18-64, recommendation 1', 'Weekly aerobic activity (adults)',
   'Adults aged 18 to 64 benefit from 150 to 300 minutes of moderate-intensity aerobic activity each week, or 75 to 150 minutes of vigorous-intensity activity, or a mix of the two that adds up to the same amount.'),
  ('Adults 18-64, recommendation 2', 'Strength training days (adults)',
   'Adults should also do muscle-strengthening activities that work all the major muscle groups, at moderate or greater intensity, on 2 or more days a week.'),
  ('Adults 18-64, recommendation 3', 'Going beyond the minimum (adults)',
   'For additional health benefits, adults may go beyond 300 minutes of moderate-intensity or 150 minutes of vigorous-intensity aerobic activity per week, or an equivalent mix.'),
  ('Older adults 65+, recommendation', 'Balance and strength for older adults',
   'Adults aged 65 and over should follow the adult recommendations and, as part of their weekly activity, do varied multicomponent activity that emphasises functional balance and strength training at moderate or greater intensity on 3 or more days a week, to improve function and prevent falls.'),
  ('All ages, good practice statements', 'Some activity is better than none',
   'Some physical activity is better than none. People who are not meeting the recommendations should start with small amounts and gradually increase how often, how hard and how long they are active.'),
  ('Sedentary behaviour, adults', 'Reduce sitting time',
   'Adults should limit the time spent sitting or lying down. Replacing sedentary time with physical activity of any intensity, including light activity, brings health benefits.'),
  ('Chronic conditions and disability', 'Living with a chronic condition or disability',
   'Adults living with chronic conditions or disability are advised to aim for the same weekly activity amounts where they are able, with guidance from a health professional on the types and amounts that suit them.'),
  ('Pregnancy and postpartum', 'Pregnancy and after birth',
   'Women without contraindications are encouraged to stay physically active during pregnancy and after birth, aiming for at least 150 minutes of moderate-intensity aerobic activity a week, with advice from their health-care provider.')
) as c(section_ref, title, content);
