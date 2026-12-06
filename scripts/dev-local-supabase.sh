#!/usr/bin/env bash
# Run the app against the LOCAL Supabase (`supabase start`) instead of the
# hosted project in .env.local. Extra arguments go to `expo start`, e.g.
#   ./scripts/dev-local-supabase.sh --web
#   ./scripts/dev-local-supabase.sh --ios
# Android emulator: also run `adb reverse tcp:54321 tcp:54321` so the
# emulator's 127.0.0.1:54321 reaches your Mac.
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
EOF
trap 'rm -f "$OVERRIDE"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Using local Supabase at $API_URL"
# Not `exec`: the script must stay alive to delete the override file.
npx expo start --clear "$@"
