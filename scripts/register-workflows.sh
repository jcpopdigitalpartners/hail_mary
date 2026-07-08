#!/usr/bin/env bash
# Register or refresh Hail Mary workflow definitions (order matters).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

register() {
  local file="$1"
  if conductor workflow create "$file" --force 2>/dev/null; then
    echo "registered: $file"
  else
    conductor workflow update "$file"
    echo "updated: $file"
  fi
}

register hail_mary_emergency_probes.json
register project_hail_mary_pipeline.json

echo ""
conductor workflow list
