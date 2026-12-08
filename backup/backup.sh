#!/usr/bin/env bash
# ClientFit OS nightly backup with a restore check.
#
# 1. Counts the rows in every table, then dumps the database (pg_dump, custom format).
# 2. Downloads every file in Supabase Storage (signed PAR-Q+ scans and other uploads).
# 3. Restores the dump into an empty Postgres 17 inside this container and checks
#    that every table came back with the same number of rows, and that every file
#    downloaded at its recorded size. The backup only counts as good if this passes.
# 4. Packs everything (encrypted when BACKUP_PASSPHRASE is set), uploads it to the
#    backup bucket and deletes backups older than RETENTION_DAYS.
# 5. Writes the result to public.backup_runs so the app can warn the owner.
#
# Logs show table names, counts and sizes only, never client data.
set -Eeuo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to the Supabase session pooler connection string}"
SCHEMAS="${BACKUP_SCHEMAS:-public private auth storage}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
PREFIX="${S3_PREFIX:-backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
NAME="clientfit-${STAMP}"
WORK="${WORK_DIR:-/work}/${NAME}"
PGLOCAL="${WORK_DIR:-/work}/pg-restore-check"
STARTED="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
DUMP_BYTES=0
FILES_COUNT=0
FILES_BYTES=0
TABLES_CHECKED=0
ROWS_CHECKED=0
OBJECT_KEY=""

log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }

record_run() { # ok message
  local ok="$1" msg="$2"
  psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 \
    -v ok="$ok" -v msg="$msg" -v started="$STARTED" -v key="$OBJECT_KEY" \
    -v dump_bytes="$DUMP_BYTES" -v files_count="$FILES_COUNT" -v files_bytes="$FILES_BYTES" \
    -v tables="$TABLES_CHECKED" -v rows="$ROWS_CHECKED" <<'SQL' || log "Could not record the run in public.backup_runs"
insert into public.backup_runs (started_at, finished_at, ok, message, object_key, dump_bytes, files_count, files_bytes, tables_checked, rows_checked)
values (:'started', now(), :'ok', :'msg', nullif(:'key', ''), :'dump_bytes', :'files_count', :'files_bytes', :'tables', :'rows');
SQL
}

stop_local_pg() {
  if [ -f "$PGLOCAL/data/postmaster.pid" ]; then pg_ctl -D "$PGLOCAL/data" -m immediate stop >/dev/null 2>&1 || true; fi
}

fail() {
  log "BACKUP FAILED: $1"
  stop_local_pg
  record_run false "$1"
  exit 1
}
trap 'fail "unexpected error on line $LINENO"' ERR

mkdir -p "$WORK/files"
cd "$WORK"

# ---------------------------------------------------------------------------
# Row counts (every base table in the backed-up schemas)
# ---------------------------------------------------------------------------
COUNT_SQL="select n.nspname || '.' || c.relname || ' ' ||
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p') and n.nspname = any (string_to_array(:'schemas', ' '))
order by 1;"

count_rows() { # connection -> "schema.table count" lines
  psql "$1" -X -A -t -v ON_ERROR_STOP=1 -v schemas="$SCHEMAS" <<<"$COUNT_SQL"
}

log "Counting rows before the dump"
count_rows "$DATABASE_URL" > counts-before.txt

log "Dumping schemas: $SCHEMAS"
DUMP_ARGS=()
for s in $SCHEMAS; do DUMP_ARGS+=(-n "$s"); done
pg_dump "$DATABASE_URL" -Fc --no-owner --no-privileges "${DUMP_ARGS[@]}" -f db.dump \
  || fail "pg_dump could not dump the database"
DUMP_BYTES="$(stat -c %s db.dump)"
log "Dump written: ${DUMP_BYTES} bytes"

count_rows "$DATABASE_URL" > counts-after.txt

# ---------------------------------------------------------------------------
# Storage files
# ---------------------------------------------------------------------------
FILES_NOTE="files not included (SUPABASE_URL or SUPABASE_SECRET_KEY not set)"
if [ -n "${SUPABASE_URL:-}" ] && [ -n "${SUPABASE_SECRET_KEY:-}" ] && [[ " $SCHEMAS " == *" storage "* ]]; then
  log "Downloading storage files"
  psql "$DATABASE_URL" -X -A -t -F $'\t' -v ON_ERROR_STOP=1 \
    -c "select bucket_id, name, coalesce(metadata->>'size', '') from storage.objects where name not like '%/.emptyFolderPlaceholder' order by bucket_id, name" \
    > files-index.tsv
  : > files-check.txt
  while IFS=$'\t' read -r bucket name size; do
    [ -z "$bucket" ] && continue
    path="$(jq -rn --arg p "$name" '$p | split("/") | map(@uri) | join("/")')"
    dest="files/${bucket}/${name}"
    mkdir -p "$(dirname "$dest")"
    curl -fsS --retry 3 -o "$dest" \
      -H "apikey: ${SUPABASE_SECRET_KEY}" -H "Authorization: Bearer ${SUPABASE_SECRET_KEY}" \
      "${SUPABASE_URL%/}/storage/v1/object/authenticated/${bucket}/${path}" \
      || fail "could not download a file from storage bucket ${bucket}"
    got="$(stat -c %s "$dest")"
    if [ -n "$size" ] && [ "$size" != "$got" ]; then
      echo "size mismatch in bucket ${bucket}" >> files-check.txt
    fi
    FILES_COUNT=$((FILES_COUNT + 1))
    FILES_BYTES=$((FILES_BYTES + got))
  done < files-index.tsv
  [ -s files-check.txt ] && fail "$(wc -l < files-check.txt) downloaded file(s) did not match their recorded size"
  FILES_NOTE="${FILES_COUNT} files, ${FILES_BYTES} bytes, all sizes match"
  log "Files: $FILES_NOTE"
fi

# ---------------------------------------------------------------------------
# Restore check into a throwaway local Postgres
# ---------------------------------------------------------------------------
log "Restore check: starting an empty Postgres"
rm -rf "$PGLOCAL" && mkdir -p "$PGLOCAL"
initdb -D "$PGLOCAL/data" -U postgres --auth=trust >/dev/null
pg_ctl -D "$PGLOCAL/data" -o "-k $PGLOCAL -p 5433 -c listen_addresses=''" -w -l "$PGLOCAL/server.log" start >/dev/null
LOCAL="postgresql://postgres@/postgres?host=${PGLOCAL}&port=5433"
psql "$LOCAL" -X -q -v ON_ERROR_STOP=1 -f /opt/backup/restore-check.sql >/dev/null

log "Restore check: restoring the dump"
# Errors here are judged by the row-count comparison below, not by the exit code.
pg_restore --no-owner --no-privileges -d "$LOCAL" db.dump 2> restore-errors.log || true
# Show what failed without any row contents (CONTEXT/DETAIL lines can quote data).
RESTORE_ERRORS="$(grep -c '^pg_restore: error:' restore-errors.log || true)"
if [ "$RESTORE_ERRORS" != "0" ]; then
  log "pg_restore reported ${RESTORE_ERRORS} error(s) (Supabase-internal objects are expected):"
  grep '^pg_restore: error:' restore-errors.log | grep -v 'CONTEXT\|DETAIL' | cut -c1-200 | head -20
fi

log "Restore check: comparing row counts"
count_rows "$LOCAL" > counts-restored.txt
stop_local_pg

MISMATCH="$(awk '
  FILENAME == ARGV[1] { before[$1] = $2; next }
  FILENAME == ARGV[2] { after[$1] = $2; next }
  { restored[$1] = $2 }
  END {
    for (t in before) {
      lo = before[t]; hi = (t in after) ? after[t] : before[t]
      if (lo > hi) { x = lo; lo = hi; hi = x }
      if (!(t in restored)) print t " missing after restore"
      else if (restored[t] + 0 < lo + 0 || restored[t] + 0 > hi + 0) print t " expected " before[t] " got " restored[t]
    }
  }' counts-before.txt counts-after.txt counts-restored.txt)"
if [ -n "$MISMATCH" ]; then
  echo "$MISMATCH" | head -30
  fail "restore check failed: $(echo "$MISMATCH" | wc -l) table(s) did not come back complete"
fi
TABLES_CHECKED="$(wc -l < counts-before.txt)"
ROWS_CHECKED="$(awk '{ s += $2 } END { print s + 0 }' counts-restored.txt)"
log "Restore check passed: ${TABLES_CHECKED} tables, ${ROWS_CHECKED} rows"

jq -n --arg started "$STARTED" --arg schemas "$SCHEMAS" --arg files "$FILES_NOTE" \
  --argjson dump_bytes "$DUMP_BYTES" --argjson tables "$TABLES_CHECKED" --argjson rows "$ROWS_CHECKED" \
  --argjson restore_errors "$RESTORE_ERRORS" --rawfile counts counts-restored.txt \
  '{started: $started, schemas: $schemas, dump_bytes: $dump_bytes, files: $files,
    restore_check: {passed: true, tables: $tables, rows: $rows, pg_restore_errors: $restore_errors},
    table_rows: ($counts | split("\n") | map(select(length > 0) | split(" ") | {(.[0]): (.[1] | tonumber)}) | add)}' \
  > report.json

# ---------------------------------------------------------------------------
# Pack, encrypt, upload, prune
# ---------------------------------------------------------------------------
tar -cf "../${NAME}.tar" db.dump files report.json
ARCHIVE="../${NAME}.tar"
if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  gpg --batch --yes --quiet --symmetric --cipher-algo AES256 --passphrase-fd 3 \
    -o "${ARCHIVE}.gpg" "$ARCHIVE" 3<<<"$BACKUP_PASSPHRASE"
  rm -f "$ARCHIVE"
  ARCHIVE="${ARCHIVE}.gpg"
fi

if [ -n "${S3_BUCKET:-}" ]; then
  # Railway buckets use virtual-hosted URLs (bucket name in the host name).
  aws configure set default.s3.addressing_style "${S3_ADDRESSING_STYLE:-virtual}"
  S3=(aws s3 --only-show-errors)
  S3API=(aws s3api)
  if [ -n "${S3_ENDPOINT:-}" ]; then S3+=(--endpoint-url "$S3_ENDPOINT"); S3API+=(--endpoint-url "$S3_ENDPOINT"); fi
  OBJECT_KEY="${PREFIX}/$(basename "$ARCHIVE")"
  log "Uploading $(stat -c %s "$ARCHIVE") bytes to the backup bucket"
  "${S3[@]}" cp "$ARCHIVE" "s3://${S3_BUCKET}/${OBJECT_KEY}" || fail "upload to the backup bucket failed"
  "${S3[@]}" cp report.json "s3://${S3_BUCKET}/${PREFIX}/${NAME}.json" || fail "report upload failed"

  CUTOFF="clientfit-$(date -u -d "-${RETENTION_DAYS} days" +%Y%m%dT%H%M%SZ)"
  "${S3API[@]}" list-objects-v2 --bucket "$S3_BUCKET" --prefix "${PREFIX}/clientfit-" --query 'Contents[].Key' --output text \
    | tr '\t' '\n' | while read -r key; do
      [ -z "$key" ] || [ "$key" = "None" ] && continue
      base="$(basename "$key")"
      if [[ "${base%%.*}" < "$CUTOFF" ]]; then
        log "Deleting old backup ${base}"
        "${S3[@]}" rm "s3://${S3_BUCKET}/${key}"
      fi
    done
else
  log "S3_BUCKET not set: keeping the archive in the container only (test run)"
fi

trap - ERR
record_run true "Backup and restore check passed: ${TABLES_CHECKED} tables, ${ROWS_CHECKED} rows; ${FILES_NOTE}"
log "Done: ${OBJECT_KEY:-local archive $(basename "$ARCHIVE")}"
