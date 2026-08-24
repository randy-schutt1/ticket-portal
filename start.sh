#!/usr/bin/env bash
# Frontdesk — local launcher (used by the Forge Portal card).
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-3021}"

if [ ! -d node_modules ]; then
  echo "Installing dependencies…"
  npm install
fi

if [ ! -f src/data/tickets.json ]; then
  echo "Generating fixtures…"
  npm run generate
fi

echo "Frontdesk on http://localhost:${PORT}"
exec npx next dev -p "$PORT"
