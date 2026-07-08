#!/usr/bin/env bash
# Start Conductor (if needed) and the Hail Mary mission UI inside WSL.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
FRONTEND="$ROOT/frontend"

if ! conductor server status 2>/dev/null | grep -q "running"; then
  echo "Starting Conductor server in WSL..."
  cd ~
  setsid conductor server start </dev/null >/tmp/conductor-server.log 2>&1 &
  sleep 12
fi

conductor server status || true

cd "$FRONTEND"
npm install --silent 2>/dev/null || npm install
echo ""
echo "Project Hail Mary UI → http://localhost:3457"
echo "Conductor UI       → http://localhost:8080"
npm start
