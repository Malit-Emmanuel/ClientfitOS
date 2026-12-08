<p><img src="apps/web/public/fuego-logo.png" alt="FUEGO Group of Companies" width="220"></p>

# ClientFit OS

*A FUEGO Group of Companies product.*

**A secure client-management platform for fitness and wellness coaching, built by Emmanuel Malit** — fitness coach since 2010 and data engineer (ALX Africa).

ClientFit OS replaces scattered notebooks, WhatsApp messages and spreadsheets with one time-stamped record per client: consent, readiness screening, goals, assessments, programmes, sessions and progress. It is being built in stages for real coaching use in Nairobi, Kenya, with English and Kiswahili throughout.

🔗 **Live app:** [clientfit-os.vercel.app](https://clientfit-os.vercel.app) (coach sign-in with two-step verification; development environment holds synthetic data only)

---

## Highlights

| Area | What it shows |
| --- | --- |
| **Data modelling** | 24-table PostgreSQL schema covering the full coaching record, with canonical units, correction chains instead of overwrites, and `entered_by` / `source` provenance on every record |
| **Security** | Row-level security on every table, MFA (aal2) enforced **inside the database**, a private schema for access helpers, append-only audit log, private file storage with per-client access |
| **Privacy by design** | Purpose-specific consent ledger with withdrawal history; screening stores YES/NO answers only, never diagnoses or medicines; adults-only rule enforced by a database trigger |
| **Domain logic** | PAR-Q+ outcome rules, estimated 1RM (Epley/Brzycki), training volume, session-RPE load, trend lines and projection ranges — all pure, unit-tested functions |
| **Product** | Mobile-first coach workspace, bilingual exercise library (50 exercises, EN/SW cues), printable bilingual consent form |
| **Delivery** | Monorepo, CI on every push, automatic deploys to Vercel (Frankfurt) and Railway (Amsterdam), versioned SQL migrations |

## Architecture

```mermaid
flowchart LR
  Coach[Coach on phone / laptop] --> Web[Next.js web app<br/>Vercel · Frankfurt]
  Web -->|Supabase Auth + RLS| DB[(PostgreSQL<br/>Supabase · Frankfurt)]
  Web --> Storage[(Private file storage<br/>signed forms)]
  Web --> API[NestJS API + AI gateway<br/>Railway · Amsterdam]
  API --> DB
  Calc[packages/calculators<br/>tested fitness maths] --> Web
  Calc --> API
```

- **apps/web** — Next.js (App Router, TypeScript, Tailwind). Server-rendered coach pages; client data is never cached.
- **apps/api** — NestJS service that will host the evidence-grounded AI gateway (health check live).
- **packages/calculators** — deterministic calculations. The AI layer may *explain* numbers but never *produce* them.
- **supabase/migrations** — the complete, versioned database history.

## Tech stack

TypeScript · Next.js · React · Tailwind CSS · NestJS · PostgreSQL · Supabase (Auth, RLS, Storage) · Vitest · GitHub Actions · Vercel · Railway

## Security model

1. **Authentication:** email + password, then an authenticator-app code (TOTP). Coach pages and database policies both require an MFA session.
2. **Authorisation:** a coach can only reach clients assigned to them. This is enforced by PostgreSQL row-level security, so a bug in the web app cannot leak another coach's clients.
3. **Open sign-up, zero default access:** a new account has no organisation and no role until the owner approves it.
4. **Audit:** inserts, updates and deletes on client records write an append-only audit event (who, what, when — never the content).
5. **Files:** consent and screening scans go to a private bucket, readable only by the client's assigned coach.

Tested scenarios include: unassigned coach sees nothing, signed-in stranger sees nothing, anonymous visitor sees nothing, coach cannot promote themselves, password-only session (no MFA) sees nothing, under-18 client rejected.

## Build stages

| Stage | Status |
| --- | --- |
| Foundation: schema, RLS, CI, hosting | ✅ Done |
| Step 1: sign-in with MFA, open sign-up with approval, exercise library | ✅ Done |
| Step 2: clients, bilingual consent, PAR-Q+ recording | ✅ Done |
| Step 3: goals, training environment, measurements and tests | ✅ Done |
| Step 4: exercise library editing and programme builder | ✅ Done |
| Step 5: session logging (planned vs done) and red-flag stop | ✅ Done |
| PAR-Q+ step-by-step recording + locked digital form engine | ✅ Done |
| Step 6: wellbeing check-ins and optional nutrition (levels 0–2) | ✅ Done |
| Step 7: appointments calendar | ✅ Done |
| Step 8: progress charts and trends | ✅ Done |
| Step 9: monthly client reports (print/PDF, EN/SW) | ✅ Done |
| Step 10: evidence-grounded AI (safety rules, approved evidence, Anthropic gateway, coach approval) | ✅ Done — golden test 50/50 |
| Step 11: privacy requests with legal deadlines, full client record export, activity log | ✅ Done |
| Bold black/orange UI, light and dark modes, installable web app, store-ready Android/iOS shells ([`mobile/`](mobile)) | ✅ Done |
| Nightly backups with an automatic restore check, 30 days kept ([`backup/`](backup)) | ✅ Done |

## How the AI is kept safe

Every question goes through the same path, in [`apps/api/src/ai/ask.ts`](apps/api/src/ai/ask.ts):

1. **Safety rules first** ([`packages/safety`](packages/safety)): red flags (chest pain, fainting, breathing), medical questions, pregnancy, minors, unsafe diets and rule-breaking attempts get a fixed, reviewed reply in English or Kiswahili. The AI is never called.
2. **Approved evidence only**: the AI sees only cards the owner approved, from sources cleared for AI use. No source, no answer.
3. **Monthly budget cap** (KSh 2,000 by default).
4. **Output check**: drafts that promise results, diagnose, give medicine advice or cite nothing are held back.
5. **Coach approval**: every answer is saved as a draft with its sources, rules, model and cost, and waits for the coach.

The provider sits behind one interface (`AiProvider`), so another model can be added only after it passes the same golden test set. The provider key lives only in the Railway environment.

## Run it locally

```bash
npm install
cp .env.example apps/web/.env.local   # add the Supabase URL and publishable key
npm test                              # calculator and PAR-Q+ tests
npm run dev -w @clientfit/web         # http://localhost:3000
```

## Documentation

- [Stage 1 requirements](docs/stage1-requirements.md)
- [Data dictionary](docs/data-dictionary.md)
- [Decision register](docs/decision-register.md)
- [Evidence-grounded AI design](docs/blueprint-addendum-b.md)

## How it's built

Designed and directed by Emmanuel Malit, who owns the product decisions, coaching domain rules and requirements. Code is written with AI assistance (Anthropic's Claude), and every change is reviewed, tested and deployed through this repository's CI.

## Scope

ClientFit OS supports general fitness and wellness coaching. It does not diagnose, treat or monitor any medical condition and does not replace advice from a qualified health professional.

---

**Emmanuel Malit** · Nairobi, Kenya · [GitHub](https://github.com/Malit-Emmanuel) · [Portfolio](https://malit-emmanuel.github.io)
