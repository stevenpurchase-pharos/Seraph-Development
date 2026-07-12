#!/bin/sh
set -e

export PORT="${PORT:-8080}"
export HOSTNAME="${HOSTNAME:-0.0.0.0}"

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL is required" >&2
  exit 1
fi

if [ -z "$JWT_SECRET" ]; then
  echo "ERROR: JWT_SECRET is required" >&2
  exit 1
fi

echo "Applying Prisma migrations..."
cd /app/apps/web
npx prisma migrate deploy

echo "Starting Pharos HR on ${HOSTNAME}:${PORT}"
exec node /app/apps/web/server.js
