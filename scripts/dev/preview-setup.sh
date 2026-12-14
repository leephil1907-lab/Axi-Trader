#!/usr/bin/env bash
# ------------------------------------------------------------------------------
# Bring up a complete local preview database for this repo.
#
#   bash scripts/dev/preview-setup.sh
#
# 1. starts a throwaway PostgreSQL 16 cluster on 127.0.0.1:5433 (data dir
#    /tmp/axipg) if one is not already running,
# 2. creates the `axi` database,
# 3. applies prisma/migrations in order (the same files `prisma migrate deploy`
#    would apply — this only skips the Prisma CLI, whose engine binary is not
#    downloadable in some sandboxes),
# 4. seeds the preview data (funding methods, demo client + operator accounts).
#
# It never touches a remote database: DATABASE_URL is overridden to localhost.
# Requires a Postgres server binary; this sandbox gets one with
#   python3 -m venv /tmp/pgvenv && /tmp/pgvenv/bin/pip install pgserver
# ------------------------------------------------------------------------------
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DATA_DIR="${AXI_PG_DATA:-/tmp/axipg}"
PORT="${AXI_PG_PORT:-5433}"
PGBIN="${AXI_PGBIN:-/tmp/pgvenv/lib/python3.11/site-packages/pgserver/pginstall/bin}"

if [[ ! -x "$PGBIN/psql" ]]; then
  echo "Postgres binaries not found at $PGBIN" >&2
  echo "Install them with: python3 -m venv /tmp/pgvenv && /tmp/pgvenv/bin/pip install pgserver" >&2
  exit 1
fi

if ! "$PGBIN/pg_ctl" -D "$DATA_DIR" status >/dev/null 2>&1; then
  echo "Initializing PostgreSQL cluster in $DATA_DIR"
  mkdir -p "$DATA_DIR"
  if [[ ! -f "$DATA_DIR/PG_VERSION" ]]; then
    "$PGBIN/initdb" -D "$DATA_DIR" -U postgres --auth=trust -E UTF8 >/tmp/axi-initdb.log 2>&1
  fi
  "$PGBIN/pg_ctl" -D "$DATA_DIR" -l /tmp/axi-pg.log -o "-p $PORT -k /tmp -c listen_addresses=127.0.0.1" start
  sleep 2
fi

export DATABASE_URL="postgresql://postgres@127.0.0.1:${PORT}/axi?schema=public"
export DIRECT_URL="$DATABASE_URL"

if ! "$PGBIN/psql" -h 127.0.0.1 -p "$PORT" -U postgres -lqt | cut -d '|' -f 1 | grep -qw axi; then
  "$PGBIN/createdb" -h 127.0.0.1 -p "$PORT" -U postgres axi
fi

APPLIED_MARKER="$("$PGBIN/psql" -h 127.0.0.1 -p "$PORT" -U postgres -d axi -tAc "select to_regclass('public.\"User\"') is not null")"
if [[ "$APPLIED_MARKER" != "t" ]]; then
  echo "Applying prisma/migrations"
  for migration in "$ROOT"/prisma/migrations/*/migration.sql; do
    echo "  - $(basename "$(dirname "$migration")")"
    "$PGBIN/psql" -h 127.0.0.1 -p "$PORT" -U postgres -d axi -v ON_ERROR_STOP=1 -q -f "$migration" 2>&1 | grep -v "already exists, skipping" || true
  done
fi

echo "Seeding preview data"
cd "$ROOT"
node scripts/dev/seed.mjs

echo
echo "Preview database ready: $DATABASE_URL"
echo "  client   client@preview.local   / Preview123!"
echo "  operator operator@preview.local / Preview123!"
