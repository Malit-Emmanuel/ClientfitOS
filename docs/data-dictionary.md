# Data dictionary — Stage 1 schema

*Source of truth: `supabase/migrations/`. Every client-linked table has row-level security: the assigned coach has full access; the client (Stage 2) can read their own rows. Inserts, updates and deletes write an audit event.*

| Table | Purpose | Key fields |
| --- | --- | --- |
| `organisations` | Business that owns client records (one in Stage 1) | name |
| `profiles` | One per login; role and organisation | role (owner/coach/client), organisation_id, preferred_language |
| `clients` | Client profile; login optional (Stage 2) | preferred_name, date_of_birth (18+ enforced), contact, language, units, status, user_id (null until invited) |
| `coach_assignments` | Which coach may access which client | client_id, coach_id, starts_on, ends_on (creator auto-assigned) |
| `consent_records` | Purpose-specific consent ledger | purpose, notice_version, language, method, granted_at, withdrawn_at, evidence_path |
| `screenings` | PAR-Q+ readiness screening | instrument_version, answers, outcome, restrictions (plain words, no diagnoses), review_date |
| `goals` | Client goals | goal_type, baseline/target value + unit, target_date, status, is_primary |
| `client_equipment` | Training environments and equipment | environment (gym/home/outdoor), equipment[], space_notes |
| `measurement_types` | Catalogue of measures (EN/SW names, canonical unit) | code, category, canonical_unit |
| `measurements` | Measurements and test results | value + unit (canonical), original value/unit, method, device, protocol, quality_flag, supersedes_id |
| `exercises` | Exercise library | names/cues EN+SW, category, pattern, muscles, equipment, environments, safety_notes, regression/progression, is_published |
| `programmes` | Versioned training plans | version, previous_version_id, status, ai_drafted, approved_by/at |
| `programme_items` | Prescription per exercise | day_label, position, sets, reps, load, tempo, rest, RPE/RIR targets |
| `sessions` | Planned and actual sessions | status (planned/attempted/completed/modified/skipped), presence, readiness, session_rpe, pain_reported |
| `set_logs` | Actual set performance | planned vs actual reps/load, RPE/RIR, substitution |
| `wellbeing_checkins` | Sleep, energy, stress, soreness, mood, recovery | 1–5 scales, sleep_hours |
| `nutrition_profiles` | Optional nutrition Levels 0–2 | disclosure_level, preferences, habits, allergies (only if volunteered), is_paused |
| `appointments` | Coach session calendar | starts_at, ends_at, status, linked session |
| `safety_incidents` | Client safety events and referrals | kind, description, action_taken, referral_made, status |
| `evidence_sources` | Approved AI evidence library | title, publisher, version, licence_notes, ai_use_allowed, status, reviewer |
| `evidence_chunks` | Retrievable passages | content, language, embedding (dimension set after Q-30) |
| `recommendations` | Every AI output with its receipts | kind, risk_tier (1–3), content, citations, input_refs, model/rule/calculator versions, confidence, review_status |
| `data_requests` | Privacy requests | kind, status, due_on, resolution |
| `audit_events` | Append-only access trail (no content) | actor_id, action, table_name, record_id, client_id |

**Storage:** private bucket `client-files` (images and PDFs, max 10 MB), path `{client_id}/{purpose}/{file}`; only the assigned coach can read or write.

**Common fields:** `entered_by` (user), `source` (coach / client / device / import), `created_at`.


### exercises — body-part grouping (added 7 Dec 2026)

| Column | Meaning |
| --- | --- |
| `body_part` | Main body part worked, used to group the library: `warm_up`, `chest`, `back`, `shoulders`, `arms`, `legs`, `core`, `full_body` |
| `target` | Specific muscle or focus within it, e.g. Upper chest, Hamstrings, Rear delts |

`category` still records the training type (warm-up, upper push, lower body, power…). New exercises start unpublished; only published ones can be added to programmes or seen by clients.
