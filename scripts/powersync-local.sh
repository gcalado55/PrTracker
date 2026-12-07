#!/usr/bin/env bash
# Start (or restart) the local PowerSync Service against the local Supabase stack.
#
#   ./scripts/powersync-local.sh          start / apply config changes
#   ./scripts/powersync-local.sh down     stop it
#   ./scripts/powersync-local.sh logs     follow its logs
#
# Needs `supabase start` first. Local only: the passwords here never leave
# your machine. The hosted project uses PowerSync Cloud (docs/sync.md).
set -euo pipefail

cd "$(dirname "$0")/.."
# `docker compose` (plugin) or the standalone `docker-compose` (e.g. Colima + Homebrew).
if docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose -f powersync/local/docker-compose.yaml)
else
  COMPOSE=(docker-compose -f powersync/local/docker-compose.yaml)
fi
DB_CONTAINER=supabase_db_PrTracker

case "${1:-up}" in
  down) exec "${COMPOSE[@]}" down ;;
  logs) exec "${COMPOSE[@]}" logs -f powersync ;;
  up) ;;
  *) echo "usage: $0 [up|down|logs]" >&2; exit 2 ;;
esac

if ! docker inspect -f '{{.State.Running}}' "$DB_CONTAINER" 2>/dev/null | grep -q true; then
  echo "The local Supabase stack isn't running. Run: supabase start" >&2
  exit 1
fi

psql_local() { docker exec -i "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U postgres -qtA "$@"; }

# The migration creates powersync_role without a login; allow it locally.
psql_local -d postgres -c "alter role powersync_role with login password 'powersync-local';"

# PowerSync keeps its bucket storage in a separate database.
if [ "$(psql_local -d postgres -c "select 1 from pg_database where datname = 'powersync_storage'")" != "1" ]; then
  psql_local -d postgres -c "create database powersync_storage;"
fi

"${COMPOSE[@]}" up -d --force-recreate

echo "Waiting for PowerSync on http://127.0.0.1:8080 ..."
for _ in $(seq 1 60); do
  if curl -fs http://127.0.0.1:8080/probes/liveness >/dev/null 2>&1; then
    echo "PowerSync is up."
    exit 0
  fi
  sleep 1
done
echo "PowerSync didn't come up. Check: $0 logs" >&2
exit 1
