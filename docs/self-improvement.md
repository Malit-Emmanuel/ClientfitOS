# Self-improvement loop

ClientFit OS improves itself through pull requests that the owner reviews. Nothing reaches the live app without a merge.

| Step | What happens | Where |
|---|---|---|
| 1. Watch | Server errors, slow API requests (over 3 s) and coach feedback are written to `app_events` | Web: `src/instrumentation.ts`, API: `src/telemetry/`, DB: `log_app_event()` |
| 2. Review | A scheduled agent reads open problems in `app_events` | *(next step)* |
| 3. Propose | The agent opens a pull request with a fix and a test | GitHub |
| 4. Check | CI runs tests, lint, build; Vercel makes a preview | GitHub Actions, Vercel |
| 5. Approve | The owner merges or closes the pull request | GitHub |
| 6. Watch again | If errors rise after a release, roll back | Vercel / Railway |

## Privacy rules for `app_events`

- Never client records. Routes are file patterns (`/coach/clients/[id]`), not real URLs.
- Messages are scrubbed of emails, phone and ID numbers, UUIDs and tokens (`@clientfit/telemetry`).
- Only the owner, signed in with MFA, can read the table; the owner can change only `status`.
- `log_app_event()` caps lengths and stores at most 120 events a minute.

## Owner view

Settings → **App health** (`/coach/settings/app-health`) groups repeats of the same problem and lets the owner mark them Seen, Fixed or Ignore. Coaches see a "Report a problem" form.

## Settings

- API on Railway: `SLOW_REQUEST_MS` (optional, default 3000). Uses the existing `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- Web on Vercel: no new settings; uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
