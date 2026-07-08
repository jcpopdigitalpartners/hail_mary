# Hail Mary CLI Commands

A project-specific reference for running, debugging, replaying, and completing the Project Hail Mary workflow from WSL.

Project names to remember:

- Main workflow: `project_hail_mary_pipeline`
- Compensation workflow: `hail_mary_emergency_probes`
- HUMAN task ref: `sacrifice_choice_ref`

## Start and register

| Goal | Command | Notes |
|---|---|---|
| Go to project | `cd /mnt/c/Users/jobec/projects/hail_mary` | Use this as the base directory. |
| Start Conductor | `cd ~ && conductor server start` | Runs UI on port 8080. |
| Start both UIs | `bash start-wsl.sh` | Starts Conductor if needed, then frontend. |
| Register workflows | `bash scripts/register-workflows.sh` | Registers `hail_mary_emergency_probes` before the main workflow. |
| Start mission | `conductor workflow start -w project_hail_mary_pipeline -f sample_hail_mary_input.json` | Returns a new workflow ID. |

## Find IDs and inspect runs

| Goal | Command | What you get |
|---|---|---|
| Find all runs | `conductor workflow search -w project_hail_mary_pipeline` | Workflow IDs and statuses. |
| Only failed runs | `conductor workflow search -w project_hail_mary_pipeline -s FAILED` | Best source for retry targets. |
| Only running runs | `conductor workflow search -w project_hail_mary_pipeline -s RUNNING` | Best source for pause or HUMAN completion. |
| Full execution | `conductor workflow get-execution <workflow-id> -c` | All tasks, outputs, reasons, task IDs. |
| Readable task table | `bash scripts/workflow-tasks.sh <workflow-id>` | Compact list of task refs, IDs, and failure reasons. |
| Latest failed table | `bash scripts/list-failed-tasks.sh` | Quickest path to the newest failed run. |

## Recovery commands

| Scenario | Command | Use when |
|---|---|---|
| Retry failed task | `conductor workflow retry <workflow-id>` | Continue the same failed execution. |
| Restart whole run | `conductor workflow restart <workflow-id>` | Replay the pipeline from the top. |
| Restart with latest JSON | `conductor workflow restart <workflow-id> --use-latest` | Use the newest registered definition. |
| Rerun from one task | `conductor workflow rerun <workflow-id> --task-id <task-id>` | Re-open a specific checkpoint or HUMAN task. |
| Pause run | `conductor workflow pause <workflow-id>` | Freeze a running execution. |
| Resume run | `conductor workflow resume <workflow-id>` | Continue a paused execution. |

## HUMAN task commands

| Goal | Command | Typical payload |
|---|---|---|
| Complete the choice | `conductor task update-execution --workflow-id <id> --task-ref-name sacrifice_choice_ref --status COMPLETED --output '{...}'` | `{"choice":"rescue_rocky","graceNotes":"You do not need a bravery gene."}` |
| Check the chosen path | `conductor workflow get-execution <id> -c 2>/dev/null \| node scripts/hitl-choice.mjs` | Shows HUMAN output and selected switch case. |
| Re-open the HUMAN task | `conductor workflow rerun <workflow-id> --task-id <human-task-id>` | Use after a completed or incorrect choice. |

## Quick Hail Mary snippets

- Complete film canon path: `rescue_rocky`
- Alternate ending: `return_earth`
- To inspect a failure, look first for `memory_recovery_ref` and `reasonForIncompletion`.
- If the main workflow fails, look for `conductor.failure_workflow` in the execution output to find the spawned compensation run.

