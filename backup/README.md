# Nightly backups with a restore check

Runs on Railway as the cron service **backup** (Amsterdam), every night at
03:00 Nairobi time (`0 0 * * *` UTC). Each run:

1. counts the rows in every table of the `public`, `private`, `auth` and `storage` schemas;
2. dumps those schemas with `pg_dump` (Postgres 17, custom format);
3. downloads every file in Supabase Storage (signed PAR-Q+ scans, uploads), when a secret key is set;
4. **restores the dump into an empty Postgres inside the container** and checks that
   every table came back with the same number of rows, and that every file downloaded
   at its recorded size. A backup that fails this check counts as failed;
5. packs `db.dump`, `files/` and `report.json` into one archive (encrypted with GPG
   AES-256 when `BACKUP_PASSPHRASE` is set), uploads it to the Railway bucket
   `clientfit-backups` under `backups/`, and deletes archives older than 30 days;
6. writes the result to `public.backup_runs`. The owner sees a warning under
   "Needs you" on the coach home page when no good backup exists, the last run
   failed, or the last good one is older than 36 hours.

Backups never go to GitHub. Logs show table names, counts and sizes only.

## Variables (Railway → backup service → Variables)

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase → Connect → **Session pooler** URI, with the database password. Set it yourself in Railway; never paste it in chat. |
| `SUPABASE_URL` | `https://vxwbpxndtrvpmfnnvrex.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → a **secret** key. Needed to back up the scanned files. |
| `BACKUP_PASSPHRASE` | Optional but recommended: a long passphrase. Store it in your password manager too: without it the archives cannot be opened. |
| `S3_BUCKET`, `S3_ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION` | References to the bucket (already set). |
| `RETENTION_DAYS` | `30` |

## Restore steps

Use these when data is lost or damaged. Restore into a **new** Supabase project
first, check it, then point the app at it (or copy the missing rows back).

1. **Get the archive.** Railway → `clientfit-backups` bucket → `backups/` → download
   the newest `clientfit-YYYYMMDDTHHMMSSZ.tar.gpg` (its `.json` report next to it
   shows the row counts it was checked against).
2. **Decrypt and unpack** (skip `gpg` if the file ends in `.tar`):
   ```sh
   gpg --decrypt clientfit-….tar.gpg > backup.tar   # asks for BACKUP_PASSPHRASE
   tar -xf backup.tar                                # db.dump, files/, report.json
   ```
3. **Make the target.** Create a new Supabase project in Frankfurt (eu-central-1)
   and copy its Session pooler URI. Supabase already has the `auth` and `storage`
   schemas, roles and extensions.
4. **Restore the app data** (Postgres 17 client tools):
   ```sh
   pg_restore --no-owner --no-privileges --clean --if-exists \
     -n public -n private -d "$NEW_DATABASE_URL" db.dump
   pg_restore --no-owner --no-privileges --data-only \
     -t users -t identities -t mfa_factors -n auth -d "$NEW_DATABASE_URL" db.dump
   pg_restore --no-owner --no-privileges --data-only \
     -t buckets -t objects -n storage -d "$NEW_DATABASE_URL" db.dump
   ```
   Restore `auth` before signing anyone in, so accounts, passwords and MFA keep working.
   Then re-run `supabase/migrations` grants if the new project lacks any.
5. **Upload the files** back to the same paths, e.g. with the Supabase CLI:
   `supabase storage cp -r files/client-files ss:///client-files --experimental`.
6. **Check** the row counts against `report.json`, sign in, open a client and a
   signed PAR-Q+ scan.
7. **Switch the app** (Vercel and Railway `SUPABASE_URL` / keys) to the new
   project, or copy the needed rows back into the old one.

## Run it by hand

Railway → backup service → **Run now**, or locally:

```sh
docker build -t clientfit-backup backup
docker run --rm -e DATABASE_URL=… clientfit-backup   # no S3_BUCKET = test run, nothing uploaded
```
