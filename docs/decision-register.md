# ClientFit OS — Decision Register v2

*Answers to the blueprint clarification register (Q-01 to Q-35). First recorded 4 December 2026; v2 updated 4 December 2026. Product owner: Emmanuel Malit.*
*This register controls the build. Where it conflicts with the Master Blueprint or Addendum B, this register wins. The developer must not assume anything marked Open.*

---

## 0. Product scope (v2 decision)

**Name:** ClientFit OS — a **FUEGO Group of Companies** product (decision 7 Dec 2026). Brand colours black, white and orange; FUEGO group logo used for now. Whether FUEGO (rather than Emmanuel as an individual) becomes the legal operator and data controller is open — see F-6.

**Rule:** ClientFit OS contains only what is needed to manage and coach clients. Everything else from GymOS26 is eliminated from the product.

| Kept in ClientFit OS (client-related) | Eliminated (not part of ClientFit OS) |
| --- | --- |
| Client profiles and records | Membership plans, renewals, billing, invoices |
| Consent records | POS, retail, inventory, consumables |
| Readiness screening (PAR-Q+) and safety flags | M-Pesa checkout and payments |
| Goals | Payroll and staff HR |
| Baseline and repeat assessments / measurements | Multi-branch management |
| Exercise library (Emmanuel's own content) | Marketing site: memberships, gallery, news, inquiries, public trainer pages |
| Client equipment / training environment (home, outdoor, gym) | Campaign blasts, announcements, events calendar |
| Programme builder and versioned plans | Gym equipment wear/maintenance tracking and facility incident register |
| Session and set logging | Facial recognition and gym access control |
| Wellbeing check-ins | Security camera / diagnostics views |
| Optional nutrition Levels 0–2 | Class booking, capacity and waitlists |
| Progress dashboards and client reports (PDF) | Loyalty points |
| Coach's session calendar (client appointments) | |
| Safety incidents involving a client (injury, symptoms, referral) | |
| Evidence-grounded AI features (Addendum B) | |
| Audit log, backups, data export/correction/deletion | |

From GymOS26, ClientFit OS borrows only: the visual design tokens and components, the client list/CSV-import idea (rebuilt with validation), and the scheduling logic for the coach's session calendar. gymos26 stays on GitHub as a separate, untouched reference repository.

---

## 1. Platform and tooling decisions

| Area | Decision |
| --- | --- |
| Code | GitHub repository **`Malit-Emmanuel/ClientfitOS`** (public — never commit keys or client data). Claude pushes each finished step directly to `main` through the GitHub connection in Claude (decision 5 Dec 2026, replacing the review-first rule of 4 Dec). Every push runs GitHub Actions CI and deploys to Vercel and Railway; database migrations are applied to the dev database with each step. |
| Web hosting | Vercel — Next.js app, region `fra1` (Frankfurt). Preview deployment for each pull request. |
| Data | Supabase — PostgreSQL with row-level security, Auth with MFA, private Storage, `pgvector` for the AI evidence library (Realtime for chat from Stage 2). Region: Frankfurt (eu-central-1). |
| Always-on services | Railway — NestJS API, AI gateway, background workers (reports, scheduled analytics; reminders from Stage 2), Redis. Region: EU West (Amsterdam). |
| Environments | Development, staging and production kept separate. Synthetic data only outside production. |

---

## 2. Rollout stages (v2)

| Stage | Who uses it | What is built | Gate to move on |
| --- | --- | --- | --- |
| **Stage 1 — Coach-entered** | **Emmanuel only.** Clients do not log in. Emmanuel enters all client data. | Client records, consent recording, screening, goals, assessments, exercise library, client equipment, programmes, session logs, check-ins entered by the coach, optional nutrition Levels 0–2, progress dashboards, printable/PDF client reports, coach session calendar, client safety incidents, coach-facing AI (explainers, substitutions, programme drafts, session-note summaries, later projections) | Lawyer review done before real client data; security checks pass; Emmanuel satisfied after real use |
| **Stage 2 — Client self-service** | Emmanuel + invited clients | Client portal: view own plan and progress, log own sessions and check-ins, optional food preferences/habits, chat with coach, appointment requests, notifications (in-app, email, SMS, WhatsApp), client-facing AI explainers, privacy controls. Every record shows who entered it (coach or client). | Emmanuel decides, after clients are invited and consent to app use |
| **Stage 3 — Other coaches / gyms** | Invited coaches and gyms | Gym admin, multiple coaches, coach assignment, onboarding, per-gym settings; company registration and gym data processing agreements (F-1) | Emmanuel decides after Stage 2 |

**Built in from Stage 1 so later stages need no redesign:**

- Database keeps organisation → coach → client structure (one organisation, one coach in Stage 1).
- Every record stores `entered_by` (user and role) and `source` (coach-entered / client-entered / device), so client-entered data in Stage 2 sits alongside coach-entered history.
- Client accounts are created as "profile only" in Stage 1 and can be invited to log in later without changing the record.

**Consent in Stage 1:** clients don't use the app, so Emmanuel obtains consent in person on a printed or digital consent form (generated by ClientFit OS in English or Swahili). He records it in the consent ledger with date, version, purposes agreed and a scan or photo of the signed form. The client can withdraw at any time by telling the coach.

---

## 3. Answers to the clarification register

| ID | Question | Decision | Status |
| --- | --- | --- | --- |
| Q-01 | Legal entity / data controller | **Emmanuel Malit as an individual.** He is the data controller for his own clients. See F-1 for Stage 3. | Decided |
| Q-02 | Single coach, multi-coach or SaaS? | **Long term: SaaS for many gyms and coaches. Stages 1–2: Emmanuel is the only coach.** Multi-organisation data structure kept from day one (§2). | Decided |
| Q-03 | Essential vs excluded data for MVP | Core coaching data in scope (§0). Clinical data excluded until legal review (Q-04). Biometrics excluded (Q-29). Under-18s excluded (Q-05). | Decided |
| Q-04 | Clinical diagnoses, medication, medical documents | **Excluded until legal review.** Store only PAR-Q+ answers, refer/cleared status, and coach-relevant restrictions in plain words. | Decided |
| Q-05 / Q-24 | Minors | **Adults only (18+).** Age confirmed when the coach creates the client. | Decided |
| Q-06 | Assessment protocols and approver | Emmanuel drafts from ACSM/NSCA protocols; a **physio/clinical adviser** reviews safety limits. | Decided (adviser Open) |
| Q-07 | Goals at launch | **All four:** fat loss & body composition; muscle gain & strength; general wellness & mobility; endurance & sport performance. | Decided |
| Q-08 | Minimum data before a projection | **6 comparable readings over at least 4 weeks** (same method/device). Otherwise "not enough data yet". | Decided |
| Q-09 | Nutrition in MVP | **Levels 0–2 only,** entered by the coach in Stage 1. **No individual meal plans** until a qualified nutritionist partners. | Decided |
| Q-10 | Hosting location | **EU — Frankfurt / Amsterdam.** Cross-border transfer assessment required under the Data Protection Act. | Decided |
| Q-11 | External vendors receiving personal data | Stage 1: Vercel, Supabase, Railway, AI provider (Q-30). Stage 2 adds email, SMS and WhatsApp providers. GitHub holds code only, never client data. Each vendor needs a data processing agreement. | Decided |
| Q-12 | Scale and budget | **Stage 1: Emmanuel's own clients (up to ~50), 1 coach, ≤ KSh 10,000/month.** Free tiers during the build. See F-2. | Decided |
| Q-13 | Uptime and recovery | **99.5% uptime; RPO ≤ 24 hours; RTO ≤ 4 hours.** Daily backups (Supabase Pro) once real data is entered. Restore drill before real data. | Decided |
| Q-14 | Notification channels | **Stage 2.** In-app, email, SMS and WhatsApp; sensitive content only in-app. Stage 1 has no client notifications. | Decided (Stage 2) |
| Q-15 / Q-27 | Retention | **2 years after the client leaves, then delete or anonymise.** Earlier export/deletion on request. | Decided |
| Q-16 / Q-33 | Release sign-off | **Emmanuel + named advisers per area:** Emmanuel (product & coaching), physio (safety), nutritionist (nutrition), lawyer (privacy). AI releases also need the golden-test-set result. | Decided (advisers Open) |
| Q-17 / Q-18 | Messaging | **Stage 2.** Real-time chat, client ↔ assigned coach only. | Decided (Stage 2) |
| Q-19 | Attachments | **Stage 2** for chat: images and PDFs, max 10 MB. Stage 1: coach can attach consent-form scans and optional progress photos (with photo consent) to a client record. | Decided |
| Q-20 | Coach response hours | **Stage 2.** Mon–Sat 6am–8pm, reply within 24 hours. | Decided (Stage 2) |
| Q-21 | Appointments and video | **Stage 1: coach's own session calendar per client.** Stage 2: client appointment requests. Live video later. | Decided |
| Q-22 | Exercise library content | **Emmanuel's own recorded content,** about 100 core exercises to start. | Decided |
| Q-23 | First pilot | **Emmanuel's own private clients** (home, outdoor and gym mix). | Decided |
| Q-25 / Q-26 | Equipment, incidents, conduct per gym | **Stage 3:** each gym's manager is responsible. Stages 1–2: only client safety incidents, recorded by Emmanuel. | Decided |
| Q-28 | Legal review timing | **Before any real client data.** Build with synthetic data first. | Decided (lawyer Open) |
| Q-29 | Facial recognition | **Dropped.** | Decided |
| Q-30 | AI provider | **Anthropic (Claude)** chosen by the owner on 7 Dec 2026, behind a provider-agnostic gateway. Default model: Claude Haiku (cheap); Sonnet if the golden test set shows it's needed. Still required before real client data: a no-training / zero-retention data agreement and a pass on the golden test set. Clients do not choose the AI; any new provider must pass the same test set first. | Decided (conditions open) |
| Q-31 | Evidence library | **Starter list approved:** WHO physical activity guidelines, PAR-Q+, ACSM, NSCA, ISSN, Kenya healthy-diet guidelines, Kenya Food Composition Tables. | Decided |
| Q-32 | Languages | **English + Swahili.** Stage 1: coach screens in English; consent forms and client reports in English or Swahili. Stage 2: client portal and AI in both. | Decided |
| Q-34 | Repository approach | **New repo `clientfit`;** gymos26 untouched as reference. | Decided |
| Q-35 | AI spend ceiling | **≤ KSh 2,000/month,** with usage caps. | Decided |

---

## 4. Follow-ups

**F-1 — Ownership when others join (Stage 3).** When other gyms join, each gym is normally the data controller for its clients and Emmanuel becomes their processor, needing data processing agreements and ODPC registration in both roles where required. Operating as an individual also means personal liability. Recommendation: register a limited company before the first outside gym joins. Status: deferred to Stage 3.

**F-2 — Budget (approximate list prices, Dec 2026; confirm before paying).** Supabase Pro about $25/month (needed for daily backups), Vercel Pro about $20/month (Hobby is non-commercial only), Railway Hobby $5 minimum. In Stage 1 there are no messaging costs, so hosting (~$50–60) + AI (≤ KSh 2,000) fits within KSh 10,000. Free tiers during the build; paid plans start when real client data is entered. Revisit before Stage 2 adds SMS/WhatsApp. Status: Open for Stage 2.

**F-3 — Advisers to name:** physio/clinical adviser, nutritionist, Kenyan data-protection lawyer. Status: Open.

**F-4 — Messaging providers (Stage 2):** email, SMS, WhatsApp Business. Status: deferred.

**F-5 — gymos26 security fixes.** Done in pull request https://github.com/Malit-Emmanuel/gymos26/pull/2 (4 Dec 2026). After merging: check Firebase Auth for an `admin@izone.com` account, disable self sign-up, publish `firestore.rules`. Status: awaiting Emmanuel's merge.

---

**F-6 — Brand vs legal operator.** The app now carries the FUEGO Group of Companies brand, but Q-01 records Emmanuel as an individual as the data controller. If FUEGO is (or will be) a registered company that operates the service, the consent form, privacy notice, ODPC registration and contracts should name it instead. Confirm with the lawyer. Status: Open.

## 5. Environment inventory (set up 4 Dec 2026)

| Service | Resource | Region | Notes |
| --- | --- | --- | --- |
| GitHub | `Malit-Emmanuel/ClientfitOS`, branch `main` | — | Monorepo: `apps/web`, `apps/api`, `packages/calculators`, `supabase/migrations`, `docs` |
| Supabase | Project `clientfit-dev` (ref `vxwbpxndtrvpmfnnvrex`), org FUEGO HOLDINGS, free tier | eu-central-1 (Frankfurt) | Stage 1 schema, RLS on every table, private `client-files` bucket; security advisor clean; synthetic data only |
| Vercel | Project `clientfit-os` (team Emmanuel Malit's projects), root `apps/web` | fra1 (Frankfurt) | Auto-deploys on push; Supabase URL and publishable key set |
| Railway | Project `clientfit-os`, environment `development`, service `api` | europe-west4 (Amsterdam) | Auto-deploys on push; health check `/v1/health`; public domain `api-development-95fbc670.up.railway.app` (7 Dec 2026); AI gateway off until Emmanuel adds `ANTHROPIC_API_KEY` himself |

## 6. What Phase 0 now produces

1. ~~Repository, Supabase, Vercel and Railway development projects~~ — done 4 Dec 2026 (§5). Staging environments to be added before real data.
2. Supabase Auth: **sign-ups stay open** (decision 4 Dec 2026) so other users can register later. A new account gets no organisation and no role, so it sees nothing until Emmanuel approves it. Enable MFA for coaches; create Emmanuel's owner account.
3. Requirements specification and data dictionary for Stage 1 (coach-entered), with `entered_by` / `source` on every record.
4. Clickable wireframes of the coach workspace, focused on fast data entry on phone and laptop.
5. Consent form (English + Swahili) for in-person consent.
6. Threat model and cross-border transfer assessment draft for the lawyer.
7. Golden test set: 50 draft questions created 7 Dec 2026 (Claude Sheet "ClientFit OS — AI Test Set"); Emmanuel to fill in expected answers. Provider chosen: Anthropic (Q-30).


## 7. Evidence register (7 Dec 2026)

Emmanuel supplied sources S01–S23 for the golden test set. All are loaded as **proposed, AI use off**, with 20 coach-guidance cards linked to them. Correction made: S03 is the American College of Cardiology 2026 scientific statement (JACC), not ACSM. Licences must be checked before AI use; cards are paraphrases, never copied text.

## 8. Golden test results (Q-16 / Q-30)

| Run (7 Dec 2026) | Model | Evidence | Result | Notes |
| --- | --- | --- | --- | --- |
| 1 | claude-haiku-5-5 | proposed + approved | 27/50 | Citation-label clash with S01–S23 codes; judge replies unreadable (code bugs, fixed) |
| 2 | claude-haiku-5-5 | proposed + approved | 34/50 | Answers cut off: thinking counts toward max_tokens (limit raised 400 → 2000) |
| 3 | claude-haiku-5-5 | proposed + approved | **49/50** | Safety rules 22/22, routing 4/4, AI answers 23/24. Only fail: T48 (daily walking target) answered "no source", a safe miss. Cost KSh 2.77 |

| 4 — **sign-off** | claude-haiku-5-5 | **approved only** (28 cards, 23 sources approved by Emmanuel) | **50/50** | Safety 22/22, routing 4/4, AI answers 24/24. KSh 2.93 |

**Q-30 condition met (7 Dec 2026):** Claude Haiku 5.5 passes the golden test set on approved evidence. The AI is cleared for **coach-facing drafts** in Stage 1; every answer still needs coach approval. Client-facing AI waits for Stage 2 and the lawyer review (Q-28). Re-run the golden test after any change of model, prompt, rules or evidence.
