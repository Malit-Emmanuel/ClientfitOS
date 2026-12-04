# ClientFit OS

Evidence-grounded AI fitness & wellness client platform. Built for coach Emmanuel Malit; Stage 1 is a coach-only workspace for recording and coaching his own clients.

> ClientFit OS supports general fitness and wellness coaching. It does not diagnose, treat or monitor any medical condition and does not replace advice from a qualified health professional.

## Status

**Phase 0 — foundation.** Development environment only, **synthetic data only**. No real client data until the legal review (Decision Register Q-28) is complete.

## Repository layout

| Path | What it is | Runs on |
| --- | --- | --- |
| `apps/web` | Next.js coach workspace (later: client portal) | Vercel (`fra1`) |
| `apps/api` | NestJS API and AI gateway (health check only so far) | Railway (EU West) |
| `packages/calculators` | Deterministic, tested fitness calculations: units, estimated 1RM, volume, BMI, trends, data sufficiency, projection ranges | Shared |
| `supabase/migrations` | Database schema, row-level security, storage bucket | Supabase (Frankfurt) |
| `docs/` | Decision register, AI addendum, data dictionary, Stage 1 requirements | — |

## Key rules (from the blueprint)

- **Coach-in-the-loop.** AI drafts; the coach approves anything that changes a client's plan.
- **Numbers come from `packages/calculators`, never from the language model.**
- **No source, no answer.** AI answers only from the approved evidence library.
- **Every record stores `entered_by` and `source`** (coach / client / device / import).
- **Corrections never overwrite history.**
- **Adults only (18+).** Enforced in the database.
- **Row-level security on every table.** A coach sees only clients assigned to them.

## Getting started

```bash
npm install
npm test                      # calculator tests
npm run build -w @clientfit/web
npm run build -w @clientfit/api
```

Copy `.env.example` to `apps/web/.env.local` and fill in the Supabase publishable key. Never commit real keys; this repository is public.

## Database

Migrations in `supabase/migrations` are applied to the `clientfit-dev` Supabase project (region eu-central-1). Access helpers live in the non-exposed `private` schema.

## Planning documents

- [Decision register](docs/decision-register.md)
- [Addendum B: evidence-grounded AI & GymOS refactor](docs/blueprint-addendum-b.md)
- [Stage 1 requirements](docs/stage1-requirements.md)
- [Data dictionary](docs/data-dictionary.md)
