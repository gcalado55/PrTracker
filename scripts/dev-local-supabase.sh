#!/usr/bin/env bash
# Run the app against the LOCAL Supabase (`supabase start`) and the local
# PowerSync Service (scripts/powersync-local.sh) instead of the hosted project
# in .env.local. Extra arguments go to `expo start`, e.g.
#   ./scripts/dev-local-supabase.sh --web
#   ./scripts/dev-local-supabase.sh --ios
# Android emulator: also run `adb reverse tcp:54321 tcp:54321` and
# `adb reverse tcp:8080 tcp:8080` so the emulator's 127.0.0.1 reaches your Mac.
#
# How: in development Expo applies .env files on top of shell variables, and
# .env.development.local wins over .env.local. So this script writes a
# temporary .env.development.local (git-ignored) and deletes it on exit.
set -euo pipefail
cd "$(dirname "$0")/.."

OVERRIDE=.env.development.local
MARKER='# Written by scripts/dev-local-supabase.sh'

if [[ -f "$OVERRIDE" ]] && ! grep -qF "$MARKER" "$OVERRIDE"; then
  echo "$OVERRIDE exists and wasn't created by this script; not touching it." >&2
  exit 1
fi

eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY)=' || true)"
if [[ -z "${API_URL:-}" ]]; then
  echo "Local Supabase is not running. Start it with: supabase start" >&2
  exit 1
fi

cat > "$OVERRIDE" <<EOF
$MARKER while it runs; it deletes this file when it stops.
EXPO_PUBLIC_SUPABASE_URL=$API_URL
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$PUBLISHABLE_KEY
EXPO_PUBLIC_POWERSYNC_URL=http://127.0.0.1:8080
EOF
trap 'rm -f "$OVERRIDE"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Using local Supabase at $API_URL"
if ! curl -fs http://127.0.0.1:8080/probes/liveness >/dev/null 2>&1; then
  echo "Note: local PowerSync isn't running, so nothing will sync. Start it with: ./scripts/powersync-local.sh" >&2
fi
# Not `exec`: the script must stay alive to delete the override file.
npx expo start --clear "$@"
