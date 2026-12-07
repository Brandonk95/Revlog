#!/bin/sh
set -e
cd /pb

# Apply any new schema migrations (runs on every start, so auto-updates are safe).
./pocketbase migrate up --dir=/pb/pb_data --migrationsDir=/pb/pb_migrations

# Optional: create/update the PocketBase admin (superuser) from env vars.
if [ -n "$PB_ADMIN_EMAIL" ] && [ -n "$PB_ADMIN_PASSWORD" ]; then
  ./pocketbase superuser upsert "$PB_ADMIN_EMAIL" "$PB_ADMIN_PASSWORD" --dir=/pb/pb_data >/dev/null
  echo "Superuser $PB_ADMIN_EMAIL is ready (admin UI at /_/)"
fi

exec ./pocketbase serve --http=0.0.0.0:8090 --dir=/pb/pb_data \
  --migrationsDir=/pb/pb_migrations --publicDir=/pb/pb_public
