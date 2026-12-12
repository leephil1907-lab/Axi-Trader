#!/bin/sh
set -e

# Fail fast on a missing database rather than booting into a broken state.
if [ -z "$DATABASE_URL" ]; then
  echo "FATAL: DATABASE_URL is not set. The service cannot start without a database." >&2
  exit 1
fi

if [ -z "$JWT_SECRET" ] || [ ${#JWT_SECRET} -lt 32 ]; then
  echo "FATAL: JWT_SECRET must be set to at least 32 characters. Sessions cannot be signed safely." >&2
  exit 1
fi

echo "Applying database migrations..."
npx prisma migrate deploy

echo "Starting the application on ${HOSTNAME:-0.0.0.0}:${PORT:-8080}"
exec node server.js
