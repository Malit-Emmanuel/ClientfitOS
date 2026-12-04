# Stage 1 requirements — coach-entered workspace

*Source: Master Blueprint v1.1, Addendum B, Decision Register v2. Status: draft for Emmanuel's review.*

Stage 1 user: **Emmanuel (owner + coach)**. Clients do not log in.

## Epics and acceptance criteria

| ID | As the coach, I want to… | Accepted when |
| --- | --- | --- |
| S1-AUTH | Sign in securely | Email + password with MFA; no default accounts; sign-ups get no access until assigned a role |
| S1-CLIENT | Add and edit a client profile | Under-18 dates of birth rejected; profile-only (no login); stored with `entered_by` and `source='coach'` |
| S1-CONSENT | Record in-person consent | Printable consent form (EN/SW); record purpose, notice version, date and a scan of the signed form; withdrawal recorded without deleting history; optional purposes can be declined while core coaching continues |
| S1-SCREEN | Record PAR-Q+ screening | Answers, outcome (cleared / refer / restricted), plain-language restrictions, review date; "refer" blocks new programme activation until cleared |
| S1-GOAL | Set goals | All seven goal types; baseline, target, unit, target date |
| S1-EQUIP | Record where and with what the client trains | Gym / home / outdoor equipment lists; programme builder filters exercises to these |
| S1-ASSESS | Record measurements and tests | Canonical units with original units kept; method, device, protocol recorded; corrections link to the original instead of overwriting; unusual values flagged for verification |
| S1-LIB | Build my exercise library | Own content, EN/SW names and cues, safety notes, regression/progression links; unpublished until reviewed |
| S1-PROG | Build versioned programmes | Draft → active → archived; previous versions kept; AI-drafted programmes need my approval |
| S1-LOG | Log sessions fast on my phone | Planned vs actual per set; planned / attempted / completed / modified / skipped; pain flag; skip reason optional |
| S1-CHECKIN | Record wellbeing check-ins | Sleep, energy, stress, soreness, mood, recovery (1–5) |
| S1-NUTR | Record optional nutrition Levels 0–2 | Preferences, habits, allergies only if volunteered; level can be paused |
| S1-PROGRESS | See progress | Trend charts with smoothing, annotations, baseline vs current; projections only when 6 readings over 4+ weeks exist, shown as a range with assumptions |
| S1-REPORT | Give the client a report | Monthly PDF in EN or SW, plain language, no unnecessary sensitive data |
| S1-CAL | Keep a session calendar | Appointments per client, linked to sessions |
| S1-SAFE | Record safety incidents | Red-flag symptoms stop the session flow and show referral guidance; incident time-stamped and linked to follow-up |
| S1-AI | Get evidence-grounded AI help | T1 explainers and T2 substitutions/programme drafts/note summaries; every output cites sources and versions; pending until I approve |
| S1-PRIV | Handle privacy requests | Log access / correction / export / deletion requests with due dates; export a client's full record |
| S1-AUDIT | See who changed what | Audit log of inserts/updates/deletes without storing record content |

## Non-functional

- Mobile-first, works on slow connections; autosave; WCAG 2.2 AA target.
- Data hosted in the EU (Frankfurt/Amsterdam); cross-border transfer assessment before real data.
- Daily backups and a tested restore before real data (RPO ≤ 24 h, RTO ≤ 4 h).
- AI spend ≤ KSh 2,000/month with hard caps.
