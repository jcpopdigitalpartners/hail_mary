#!/usr/bin/env bash
# List tasks for the most recent FAILED project_hail_mary_pipeline execution.
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
TABLE="$(conductor workflow search -w project_hail_mary_pipeline -s FAILED -c 1 2>&1 || true)"

ID="$(grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' <<<"$TABLE" | head -1)"

if [ -z "$ID" ]; then
  echo "No FAILED project_hail_mary_pipeline executions found." >&2
  echo "$TABLE" >&2
  exit 1
fi

echo "Using workflow ID: $ID"
echo
bash "$DIR/workflow-tasks.sh" "$ID"
