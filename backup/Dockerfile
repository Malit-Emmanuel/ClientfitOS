# Nightly ClientFit OS backup with a restore check (runs as a Railway cron job).
# Postgres 17 tools + pgvector match the Supabase database, so the restore
# check runs against the same major version and extensions.
FROM pgvector/pgvector:pg17

RUN apt-get update \
 && apt-get install -y --no-install-recommends awscli ca-certificates curl gnupg jq \
 && rm -rf /var/lib/apt/lists/*

COPY backup.sh restore-check.sql /opt/backup/
RUN chmod +x /opt/backup/backup.sh && mkdir -p /work && chown postgres:postgres /work

USER postgres
WORKDIR /work
ENTRYPOINT ["/opt/backup/backup.sh"]
