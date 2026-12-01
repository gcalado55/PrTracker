#!/usr/bin/env bash
# Downloads the Switzer font from Fontshare into assets/fonts.
#
# The font files are NOT committed: the ITF Free Font License allows embedding
# them in our app, but not redistributing them through a repository.
# Every developer (and CI / EAS build) fetches its own copy from Fontshare.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/assets/fonts"
WEIGHTS=(Regular Medium Semibold Bold)

if [[ -f "$DEST/Switzer-Regular.otf" && "${1:-}" != "--force" ]]; then
  echo "Fonts already present in assets/fonts (use --force to re-download)."
  exit 0
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Downloading Switzer from Fontshare..."
curl -fsSL -o "$TMP/switzer.zip" "https://api.fontshare.com/v2/fonts/download/switzer"
unzip -q "$TMP/switzer.zip" -d "$TMP/x"

mkdir -p "$DEST"
for w in "${WEIGHTS[@]}"; do
  cp "$TMP/x/Switzer_Complete/Fonts/OTF/Switzer-$w.otf" "$DEST/"
done
echo "Installed: ${WEIGHTS[*]/#/Switzer-} into assets/fonts"
