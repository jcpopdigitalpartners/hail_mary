# Hail Mary Operator Manual

One-page reference for running the Project Hail Mary workflow, inspecting executions, handling HUMAN tasks, and recovering from failures in Conductor.

## Core workflow

Register workflows, start a run, get the workflow ID, inspect tasks, then choose one recovery path: `retry`, `restart`, or `rerun`.

For Act III, complete the HUMAN task `sacrifice_choice_ref`.

## Quick reference

- Main workflow: `project_hail_mary_pipeline`
- Compensation flow: `hail_mary_emergency_probes`
- Main HUMAN task: `sacrifice_choice_ref`
- Conductor UI: `http://localhost:8080`
- Mission UI: `http://localhost:3457`

## Start and register

| Goal | Command |
|---|---|
| Go to project | `cd /mnt/c/Users/jobec/projects/hail_mary` |
| Start Conductor server | `cd ~ && conductor server start` |
| Start server + mission UI | `bash start-wsl.sh` |
| Register or refresh workflows | `bash scripts/register-workflows.sh` |
| Start a mission | `conductor workflow start -w project_hail_mary_pipeline -f sample_hail_mary_input.json` |

## Inspect and debug

| Goal | Command |
|---|---|
| List runs | `conductor workflow search -w project_hail_mary_pipeline` |
| Only failed runs | `conductor workflow search -w project_hail_mary_pipeline -s FAILED` |
| Only running runs | `conductor workflow search -w project_hail_mary_pipeline -s RUNNING` |
| Full execution JSON | `conductor workflow get-execution <workflow-id> -c` |
| Readable task table | `bash scripts/workflow-tasks.sh <workflow-id>` |
| Latest failed table | `bash scripts/list-failed-tasks.sh` |
| Show HUMAN choice | `conductor workflow get-execution <id> -c \| node scripts/hitl-choice.mjs` |

## Recover and replay

| Action | Command | When to use |
|---|---|---|
| Retry failed task | `conductor workflow retry <workflow-id>` | Same execution, continue from failure. |
| Restart whole workflow | `conductor workflow restart <workflow-id>` | Replay from the start. |
| Restart with latest definition | `conductor workflow restart <workflow-id> --use-latest` | Replay using newest JSON. |
| Rerun from task | `conductor workflow rerun <workflow-id> --task-id <task-id>` | Redo work from one task onward. |
| Jump to task | `conductor workflow jump <workflow-id> <task-ref-name>` | Move a live workflow to an existing task. |
| Pause / resume | `conductor workflow pause <id>` / `conductor workflow resume <id>` | Freeze and continue a running execution. |

## Act III HUMAN task

### Complete the decision

```bash
conductor task update-execution \
  --workflow-id <id> \
  --task-ref-name sacrifice_choice_ref \
  --status COMPLETED \
  --output '{"choice":"rescue_rocky","graceNotes":"You do not need a bravery gene."}'
```

### Re-open the decision

```bash
conductor workflow rerun <workflow-id> --task-id <human-task-id>
```

Common choices:

- `rescue_rocky`
- `return_earth`

## Decision flow

- **FAILED**: run `workflow-tasks.sh`, then `retry` or `restart`
- **RUNNING but waiting**: check whether `sacrifice_choice_ref` is `IN_PROGRESS`, then complete it
- **COMPLETED but wrong result**: inspect the choice with `hitl-choice.mjs`, then `rerun` from the HUMAN task
- **No pipeline in UI**: run `register-workflows.sh`, then start a new mission

## Quick copy/paste

```bash
conductor workflow search -w project_hail_mary_pipeline -s FAILED
bash scripts/list-failed-tasks.sh
conductor workflow retry <workflow-id>
conductor workflow get-execution <workflow-id> -c
conductor workflow get-execution <id> -c | node scripts/hitl-choice.mjs
conductor task update-execution --workflow-id <id> --task-ref-name sacrifice_choice_ref --status COMPLETED --output '{"choice":"rescue_rocky"}'
```

