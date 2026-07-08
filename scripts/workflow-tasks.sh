#!/usr/bin/env bash
# Print a task table for debugging a workflow execution.
# Usage: workflow-tasks.sh <workflow-id>

set -euo pipefail

ID="${1:?Usage: workflow-tasks.sh <workflow-id>}"
DIR="$(cd "$(dirname "$0")" && pwd)"

if ! command -v conductor >/dev/null 2>&1; then
  echo "conductor CLI not found. Run this from WSL, or set CONDUCTOR_CMD." >&2
  exit 1
fi

OUTPUT="$(conductor workflow get-execution "$ID" -c 2>&1 || true)"

if ! grep -q '{' <<<"$OUTPUT"; then
  echo "Could not load workflow execution: $ID" >&2
  echo "$OUTPUT" >&2
  echo >&2
  echo "Tips:" >&2
  echo "  • Run from WSL: wsl bash -lc 'bash scripts/workflow-tasks.sh <id>'" >&2
  echo "  • List IDs: conductor workflow search -w project_hail_mary_pipeline -s FAILED" >&2
  echo "  • Start server: cd ~ && conductor server start" >&2
  exit 1
fi

printf '%s\n' "$OUTPUT" | node "$DIR/workflow-tasks.mjs"
