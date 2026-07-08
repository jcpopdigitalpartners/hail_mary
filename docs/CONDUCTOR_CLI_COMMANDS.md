# Conductor CLI Commands

A compact reference for the commands used most often while running, debugging, and replaying Conductor workflows from WSL.

## Server and workflow basics

| Purpose | Command | When to use |
|---|---|---|
| Start server | `conductor server start` | Bring up local Conductor in WSL. |
| Check server | `conductor server status` | Confirm API, UI, and health. |
| Stop server | `conductor server stop` | Reboot or reset local state. |
| List workflows | `conductor workflow list` | See registered pipeline names and versions. |
| Create workflow | `conductor workflow create file.json` | Register a new definition. |
| Update workflow | `conductor workflow update file.json` | Refresh an existing definition. |
| Force overwrite | `conductor workflow create file.json --force` | Replace an existing definition explicitly. |
| Start execution | `conductor workflow start -w <name> -f <input.json>` | Launch a fresh workflow run. |

## Inspect and debug executions

| Purpose | Command | Output to look for |
|---|---|---|
| Search executions | `conductor workflow search -w <name>` | Workflow IDs, statuses, start times. |
| Only failed runs | `conductor workflow search -w <name> -s FAILED` | Most recent failed execution IDs. |
| Execution status | `conductor workflow status <workflow-id>` | High-level state only. |
| Full execution JSON | `conductor workflow get-execution <workflow-id> -c` | `tasks`, `reasonForIncompletion`, failed refs. |
| Task table helper | `bash scripts/workflow-tasks.sh <workflow-id>` | Readable task list with failed row highlighted. |
| Latest failed helper | `bash scripts/list-failed-tasks.sh` | Fast path to the newest failed run. |
| HITL choice helper | `conductor workflow get-execution <id> -c \| node scripts/hitl-choice.mjs` | Completed HUMAN choice and selected switch case. |

## Recover or replay a pipeline

| Action | Command | Best for |
|---|---|---|
| Retry last failed task | `conductor workflow retry <workflow-id>` | Continue the same failed execution. |
| Restart workflow | `conductor workflow restart <workflow-id>` | Replay the whole run from the top. |
| Restart with latest definition | `conductor workflow restart <workflow-id> --use-latest` | Replay using the newest workflow JSON. |
| Rerun from task | `conductor workflow rerun <workflow-id> --task-id <task-id>` | Redo work starting from one task. |
| Jump to task | `conductor workflow jump <workflow-id> <task-ref-name>` | Move a live execution to an existing task. |
| Pause workflow | `conductor workflow pause <workflow-id>` | Freeze the whole run mid-flight. |
| Resume workflow | `conductor workflow resume <workflow-id>` | Continue a paused run. |

## Human-in-the-loop tasks

| Action | Command | Typical use |
|---|---|---|
| Complete HUMAN task | `conductor task update-execution --workflow-id <id> --task-ref-name <ref> --status COMPLETED --output '{...}'` | Submit a decision such as `rescue_rocky`. |
| Signal task async | `conductor task signal --workflow-id <id> --status COMPLETED --output '{...}'` | Resume a waiting task without fetching workflow state back. |
| Signal task sync | `conductor task signal-sync --workflow-id <id> --status COMPLETED --output '{...}'` | Resume and immediately get updated workflow state. |
| Rerun HUMAN task | `conductor workflow rerun <workflow-id> --task-id <human-task-id>` | Re-open a completed HUMAN decision point. |

