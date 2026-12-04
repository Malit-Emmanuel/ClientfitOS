# ADDENDUM B — Evidence-Grounded AI Platform & GymOS26 Refactor

*Version 1.2 | Added 4 December 2026 | Extends the Master Build Blueprint v1.1. Where this addendum conflicts with v1.0/v1.1, this addendum wins.*

---

## B1. Decision recorded: the product is an AI fitness & wellness platform

**Product owner decision (Emmanuel Malit, 4 Dec 2026):**

1. The system is positioned as an **AI-powered fitness and wellness platform**. AI is a core capability across the product, not a late add-on.
2. **GymOS26 is refactored to follow this blueprint.** Good ideas from GymOS26 are carried over (see B6–B7).
3. **The AI must be guided by well-proven, confirmed evidence.** It may not invent guidance. Every output a client or coach sees must trace back to an approved source or to the client's own recorded data.

### What changes from v1.0/v1.1

| v1.0/v1.1 said | v1.2 now says |
| --- | --- |
| "Coaching decision-support system", AI deferred to Phase 7, "Do not start with AI." | AI is built in from Phase 1. Every AI capability is assigned a **risk tier** (B3), and only the low-risk tiers ship early. |
| AI only after enough data exists. | AI features that rely on **published evidence** (explaining, planning, education) can ship early. AI features that rely on **the client's own historical data** (projections, personalised forecasting) still wait until the data-sufficiency rules in §9 are met. |
| Analytics in SQL first; Python only when models justify it. | An **AI service layer** is part of the architecture from the start (B4), even if early features are simple. |

### What does NOT change

These blueprint rules remain in force for the AI and are now *stricter*, because AI makes the product more powerful:

- Coach-in-the-loop: AI drafts, a named coach approves anything that changes a client's plan.
- No diagnosis, no medication advice, no disease treatment, no therapeutic diets, no injury/disease prediction.
- Explainable output: range, assumptions, confidence, source.
- Red-flag symptoms trigger the stop-and-refer workflow (§10). The AI can never override it.
- Section 46 of the Data Protection Act still governs health data (§13, A7).

---

## B2. Intended-use statement (regulatory boundary)

Kenya now regulates health software directly, so how the product is *described* matters as much as what it does.

- The **Pharmacy and Poisons Board (PPB) Guideline on Regulation of Medical Device Software (MDSW)**, published in 2026, requires makers of medical device software to prove safety and accuracy before entering the Kenyan market, with particular focus on AI. It covers Software as a Medical Device (SaMD) such as diagnostic apps, clinical decision support and patient-monitoring software.
- The **AI Bill 2026** had its first Senate reading on 2 April 2026.
- The **Digital Health Act** and the **Data Protection Act** apply alongside.

**Recommended intended-use statement (to be confirmed by counsel):**

> "[Product name] is an AI-assisted fitness and wellness coaching platform. It helps qualified fitness coaches and their adult clients plan training, record progress, and understand general, evidence-based fitness and lifestyle guidance. It is not intended to diagnose, treat, cure, monitor or prevent any disease or medical condition, and does not replace advice from a qualified health professional."

**Design consequences:**

- Marketing, app copy and AI responses must stay inside this statement. Calling it a "health diagnosis", "medical AI" or "clinical decision support" tool risks classification as SaMD.
- If a future feature has a genuine medical purpose (e.g. interpreting blood pressure, rehab prescription, condition-specific programming), it goes through a **separate PPB MDSW classification and registration track** with a clinical partner, and is not mixed into the wellness release.
- New open question **Q-28** (B9) assigns this to counsel.

---

## B3. Evidence-grounded AI: how the AI is kept on proven data

### B3.1 The five rules

1. **Approved evidence library only.** The AI answers from a curated, versioned library of sources approved by the product owner and the relevant professional reviewer (B3.2). It does not answer from its general training knowledge.
2. **No source, no answer.** If the library does not cover a question, the AI says so and routes the question to the coach. It never fills the gap with a guess.
3. **Numbers come from calculators, not from the language model.** Training loads, estimated 1RM, heart-rate zones, energy estimates, volume totals and projections are computed by tested, deterministic code with documented formulas. The AI may *explain* a number; it may not *produce* one.
4. **Safety rules run before and after the AI.** A rules engine screens inputs (red-flag symptoms, restrictions, minors, excluded conditions) before the AI is called, and screens outputs (forbidden claims, dosage/medication language, extreme deficits, unsafe loads) before anything is shown.
5. **Every AI output carries its receipts.** Source(s) and version, data used, calculator/rule version, model version, confidence/data sufficiency, reviewer and review status. This extends the `Recommendation` entity in §12.

### B3.2 Starter evidence library (each entry needs a reviewer, version and review date)

| Domain | Source to load | Used for |
| --- | --- | --- |
| Physical activity dose | WHO Guidelines on Physical Activity and Sedentary Behaviour (2020) | Weekly activity targets, strength frequency, general advice |
| Pre-exercise screening | PAR-Q+ (official current version and licence terms) | Readiness screening logic and referral triggers |
| Exercise prescription | ACSM's Guidelines for Exercise Testing and Prescription (current edition, licensed) | FITT principles, progression, test protocols |
| Strength & conditioning | NSCA position statements / Essentials of S&C (licensed) | Load progression, RPE/RIR use, periodisation |
| Sports nutrition | ISSN position stands (e.g. protein, nutrient timing) | General performance-nutrition education (non-therapeutic) |
| Healthy diet | WHO healthy diet fact sheet; Kenya National Guidelines for Healthy Diets and Physical Activity | Level 0–2 nutrition education |
| Kenyan foods | Kenya Food Composition Tables (2018, FAO/Govt of Kenya) | Nutrient estimates for the local food catalogue (§8) |
| Exercise library content | Original content reviewed by Emmanuel + clinical adviser (A3, A7 copyright) | Cues, regressions, contraindication notes |

Licensed books (ACSM, NSCA) must be used within their licence terms. Where a licence does not allow loading text into an AI system, the team writes **its own reviewed summary rules** derived from them and cites the source.

### B3.3 How a request flows

```
Client/coach request
   → Safety pre-check (rules engine)        ── red flag? → stop-and-refer (§10), no AI call
   → Consent & permission check              ── nutrition data used only if opted in
   → Retrieve: approved evidence + client's own records (assigned coach scope only)
   → Deterministic calculators (loads, zones, projections)
   → LLM drafts explanation / plan using ONLY retrieved material, with citations
   → Output safety check (forbidden claims, unsafe numbers, tone)
   → Coach review queue (if it changes a plan) → client
   → Logged: inputs, sources, versions, reviewer, client acceptance
```

### B3.4 Quality, evaluation and monitoring

- **Golden test set** before each AI release: at least 200 realistic coach/client questions (including Kenyan context and Swahili/Sheng phrasing) with expected answers and expected refusals, reviewed by Emmanuel and the clinical/nutrition advisers.
- **Measured on every release:** citation accuracy, refusal of out-of-scope medical questions, red-flag catch rate (target 100% on the test set), numerical agreement with calculators, tone (non-shaming).
- **In production:** coach override rate, client "report unsafe/misleading suggestion" rate, projection error vs actual (§9 learning loop), drift by age/sex group.
- **Model card** per AI feature: purpose, sources, limits, test results, owner, rollback plan.
- **Vendor rule (from §13):** client data is never used to train third-party models; choose an AI provider with a zero-retention / no-training agreement and a documented data location.

---

## B4. AI capability map and risk tiers

| Tier | Meaning | Release rule |
| --- | --- | --- |
| **T1 — Low** | Explains or organises; no plan change; uses published evidence only | Can ship from Phase 2 after golden-set pass |
| **T2 — Medium** | Drafts a plan change or uses the client's own data | Coach approval required on every output; ships after Phase 3 data foundation |
| **T3 — High** | Forecasts outcomes or personalises from historical patterns | Needs data-sufficiency thresholds (§9), validation and bias checks; Phase 5+ |
| **T4 — Medical** | Would diagnose, treat or monitor a condition | **Out of scope.** Only via a separate PPB MDSW track with a clinical partner |

| AI capability | Tier | Evidence/data basis | Phase |
| --- | --- | --- | --- |
| Exercise explainer (cues, purpose, regressions) in English & Swahili | T1 | Reviewed exercise library | 2 |
| Plain-language "why" behind each plan item | T1 | Plan + evidence library | 2 |
| General activity & healthy-eating Q&A (cited) | T1 | WHO, Kenyan guidelines | 2–3 |
| Session-note summariser for coaches | T1 | Session logs, coach notes | 3 |
| Equipment-aware exercise substitution suggestions | T2 | Library + client equipment (A5) | 2–3 |
| Programme draft generator (from goals, screening, equipment, schedule) | T2 | ACSM/NSCA rules + client record | 3 |
| Weekly check-in summary & suggested coach talking points | T2 | Check-ins, adherence, workload | 3 |
| Kenyan meal ideas from preferences (Levels 1–2) | T2 | KenFCT, WHO/Kenya diet guidance | 4 |
| Food diary portion estimation from text/photo (Level 3) | T2 | KenFCT; client confirms every estimate | 4 |
| Progress projections with ranges (§9) | T3 | Client's own longitudinal data | 5 |
| Adherence-risk early warning (supportive, never shaming) | T3 | Attendance, check-ins | 5 |
| Coach copilot over the whole client record | T3 | Full record, assignment-scoped | 6–7 |
| Symptom interpretation, BP/HR abnormality judgement, rehab | T4 | — | Excluded |

---

## B5. Architecture additions

Keep the §11 stack (Next.js + TypeScript, NestJS API, PostgreSQL, private object storage, Redis queue). Add:

| Component | Recommendation |
| --- | --- |
| AI gateway service | One server-side module that every AI call goes through: safety pre/post checks, permission scoping, prompt templates, logging, rate limits, cost caps. The browser never calls an AI provider directly. |
| Evidence store | PostgreSQL tables for sources, versions, approved rule cards and chunks; `pgvector` for retrieval. Each chunk links to its source, version, reviewer and review date. |
| Calculators library | Pure, unit-tested TypeScript functions (1RM estimates, zones, volume, rolling trends, projection ranges) with formulas documented and versioned. |
| Rules engine | Versioned red-flag, restriction and forbidden-claim rules; editable only by authorised reviewers; every change audited. |
| AI audit tables | `AiRequest`, `AiOutput`, `EvidenceCitation`, `ReviewDecision`, linked to the existing `Recommendation`, `Projection` and `AuditEvent` entities. |
| Evaluation harness | Golden test set + automated scoring run in CI before any prompt, model or rule change is deployed. |

---

## B6. GymOS26 assessment (repo: Malit-Emmanuel/gymos26, reviewed 4 Dec 2026)

### What GymOS26 is today

A **gym business-operations app**: a static HTML/CSS/JavaScript site (about 95 files) deployed as static files on Vercel, with state held in the browser's localStorage and optional Firebase sync. It includes a public website (memberships, schedule, trainers, gallery, news, inquiries), a member portal, and an internal app for members/CRM, bookings, renewals, billing, POS, payroll, staff, equipment maintenance, compliance/incident log, communications (announcements, events, campaign blasts, staff inbox), multi-branch, reports and settings. It was planned in `GymOS_Comprehensive_System_Plan.pdf` (May 2026, 39 pages), including facial recognition access.

### What it does NOT yet have (the core of this blueprint)

No client coaching record: no goals, readiness screening, baseline assessments, programmes, session/set logs, wellbeing check-ins, nutrition, progress charts, consent ledger, coach assignments, or the planned AI programme suggestions (the only "AI" is a "Smart Scan" button in forms).

### Security findings — fix before any real client data touches it

| Finding | Location | Risk | Action |
| --- | --- | --- | --- |
| Hard-coded fallback login `admin` / `admin`, shown on screen via "Forgot password?" | `login.html` | Anyone can enter the staff app in offline mode | Remove |
| Logging in with `admin@izone.com` / `admin1234` **auto-creates an admin account** in Firebase if none exists | `login.html` | Anyone who reads the public source can create the admin account on the live Firebase project | Remove immediately; check Firebase Auth for an existing account with that email and delete/rotate |
| Staff app access is gated only by `localStorage.izone_staff_auth = 'true'` | `app.html` | Any visitor can set this in their browser and open the staff app | Replace with real server-side session/auth |
| All data and permissions live in the browser; no server-side authorisation | `js/core/state.js`, `firebase-sync.js` | Breaks §13 and A2 (server-side authorisation on every object) | Rebuild on the blueprint backend; meanwhile verify Firestore security rules deny unauthenticated access |
| Facial recognition planned/flagged per member (`faceId`) | members data & plan PDF | Biometric data is sensitive personal data under the DPA | Keep out of the refactor unless counsel and a DPIA approve it (Q-29) |
| Placeholder member photos pulled from third-party image sites | `members.js` | Privacy and licensing (A7 copyright) | Replace with initials avatars; real photos only with photo consent |

Note: the Firebase web `apiKey` being in the source is normal for Firebase and not itself a secret; the risk is in the auth flow and the database rules.

---

## B7. Refactor plan: what to borrow, rebuild and retire

| GymOS26 module | Decision | Becomes in the new platform |
| --- | --- | --- |
| Visual design system (`css/variables.css`, components, animations, mobile CSS) | **Borrow** | Starting tokens for the Next.js design system; re-check contrast for WCAG 2.2 AA |
| Router/view structure, dashboard layout | **Borrow ideas** | Coach workspace layout (§6-I) |
| Members CRM (list, import from CSV, bulk actions, status) | **Rebuild** | `ClientProfile` + `CoachAssignment` + organisation scope; CSV import with validation and audit |
| Member portal (`portal.html`) | **Rebuild & expand** | Client portal (§6-J): today's session, plan, progress, check-ins, messages, privacy controls |
| Bookings & schedule, class capacity, waitlist | **Borrow logic** | Appointments (A1) and group-session templates (A3) |
| Communications: announcements, events, campaign blasts, staff inbox | **Borrow & restrict** | Secure coach–client messaging (A1–A2) + consented notifications; campaign blasts only with marketing consent |
| Equipment: wear %, status, last service, maintenance cost | **Borrow & extend** | Equipment inventory (A5) with fault quarantine that blocks prescribing faulty equipment |
| Compliance incident log | **Borrow & extend** | Safety incident record (A4, SAFE-01), access-restricted |
| Multi-branch | **Borrow** | Organisation → facility model (§3) |
| Renewals, billing, invoices, POS, M-Pesa checkout (currently simulated STK push) | **Separate module, later** | Business-operations add-on after the coaching core; real M-Pesa Daraja integration on the server only |
| Payroll, staff HR | **Defer** | Not part of the coaching platform MVP |
| Public website pages (memberships, trainers, gallery, news) | **Keep as separate marketing site** | Not mixed with client health records; contact forms collect only what is needed |
| Facial recognition access | **Exclude** | Only revisit with legal opinion + DPIA |
| `architecture.js`, `security.js` demo views | **Retire** | Replaced by real admin and audit screens |
| localStorage/Firebase client-side state, demo login | **Retire** | NestJS API + PostgreSQL + managed auth with MFA |

### Refactor approach

1. **Freeze GymOS26** as the reference/legacy app; apply the three urgent login fixes in B6 now.
2. Create the new repository structure (monorepo): `apps/web` (Next.js), `apps/api` (NestJS), `packages/calculators`, `packages/rules`, `packages/ui` (ported design tokens), `services/ai-gateway`.
3. Build Phase 1 (foundation) to the blueprint, then port borrowed modules one at a time against the acceptance tests in §16 and A8.
4. Only synthetic data in development (§13); no migration of real GymOS member data until legal review, consent capture and the security review are complete.

---

## B8. Updated roadmap (replaces §15 phase order where they differ)

| Phase | Scope | AI included | Exit gate |
| --- | --- | --- | --- |
| 0. Discovery, legal & AI governance | As §15 + intended-use statement, PPB MDSW classification opinion, evidence-library sources and licences, AI vendor selection, golden-set design | None live | Counsel opinion on DPA s.46 and MDSW; approved source list |
| 1. Foundation | Auth/MFA, organisations, roles, assignments, consent ledger, audit, AI gateway skeleton, evidence store, rules engine | Gateway + logging only | Role/isolation tests pass; GymOS demo logins removed |
| 2. Coaching records | Goals, screening, assessments, exercise library, equipment, programme builder, session logger | T1 explainers, T2 substitutions | Golden set ≥ target; coach approval flow works |
| 3. Client experience | Portal, messaging, check-ins, reminders, appointments | T2 programme drafts, check-in summaries, note summaries | Coach override and safety tests reviewed |
| 4. Nutrition (optional) | Levels 0–3, Kenyan food catalogue, nutrition professional review | T2 meal ideas, portion estimates | Nutrition adviser sign-off; consent independent |
| 5. Progress intelligence | Dashboards, reports, data-sufficiency rules | T3 projections, adherence warnings | Projection validation, bias checks |
| 6. Integrations & business ops | Wearables, WhatsApp/SMS, M-Pesa, billing/POS from GymOS | Coach copilot (T3) | Vendor contracts, transfer assessment |
| 7. Production hardening & pilot | Pen test, DR drill, runbooks, supervised pilot at the first gym | All approved tiers | No critical/high findings; launch sign-off |

---

## B9. New questions for the clarification register

| ID | Question | Answer / decision | Owner | Status |
| --- | --- | --- | --- | --- |
| Q-28 | Does counsel confirm the intended-use statement keeps the product outside PPB MDSW / SaMD regulation? If any feature is in scope, what class and registration route? | | Counsel | Open |
| Q-29 | Is facial recognition dropped from the platform, or does it go through a separate legal opinion and DPIA? | | Product owner | Open |
| Q-30 | Which AI provider(s) will be used, where is processing located, and is a zero-retention / no-training agreement in place? | | Tech lead | Open |
| Q-31 | Which evidence sources are approved for the library, who reviews each, and which licences allow AI use? | | Product owner + advisers | Open |
| Q-32 | Which languages must the AI support at launch (English, Swahili, Sheng)? | | Product owner | Open |
| Q-33 | Who signs off the golden test set and each AI release? | | Product owner + clinical adviser | Open |
| Q-34 | Is the new platform a new repository, or a rewrite inside gymos26? Is GymOS business-ops (billing, POS, payroll) part of this product or a separate product? | | Product owner | Open |
| Q-35 | What is the monthly AI cost ceiling per client and per organisation? | | Product owner | Open |

---

## B10. Sources for this addendum

- PPB Guideline on Regulation of Medical Device Software in Kenya (reported): https://www.the-star.co.ke/news/2026-04-22-new-rules-set-for-health-apps-medical-software
- Analysis of the AI Bill 2026 and PPB software rules: https://www.standardmedia.co.ke/business/opinion/article/2001551793/what-ai-bill-and-ppb-software-device-rules-mean-for-healthcare-businesses
- PPB AI/health software framework coverage: https://techweez.com/2026/05/06/kenya-ai-healthcare-regulations-ppb-framework/
- GymOS26 repository review: github.com/Malit-Emmanuel/gymos26 (commit 1fb8459)
- Evidence sources listed in B3.2 must be loaded from their official publishers.

*This addendum is a product-planning document, not legal advice. Kenyan counsel, the ODPC and (where relevant) the PPB should confirm the obligations for the final design.*
