# Project Hail Mary

Conductor OSS orchestration of the *Project Hail Mary* mission — three theatrical acts mapped to three Conductor features.

**Requires:** [Conductor CLI](https://github.com/conductor-oss/conductor-cli) (see [../conductor_oss/README.md](../conductor_oss/README.md) for install).

## Layout

```text
hail_mary/
├── project_hail_mary_pipeline.json   # Main 3-act workflow
├── hail_mary_emergency_probes.json   # failureWorkflow compensation
├── sample_hail_mary_input.json
├── docs/                             # GitHub-friendly command and debug guides
├── frontend/                         # Mission UI (port 3457)
├── scripts/                          # CLI debug helpers
├── start-wsl.sh / start-wsl.ps1      # One-command WSL launcher
└── README.md
```

## Docs

- [`docs/CONDUCTOR_CLI_COMMANDS.md`](docs/CONDUCTOR_CLI_COMMANDS.md) - generic Conductor CLI reference
- [`docs/HAIL_MARY_CLI_COMMANDS.md`](docs/HAIL_MARY_CLI_COMMANDS.md) - Hail Mary-specific commands
- [`docs/HAIL_MARY_DEBUG_FLOW.md`](docs/HAIL_MARY_DEBUG_FLOW.md) - what to run next when something fails
- [`docs/HAIL_MARY_OPERATOR_MANUAL.md`](docs/HAIL_MARY_OPERATOR_MANUAL.md) - combined one-page operator guide

## Act mapping

| Act | Movie beat | Conductor feature | Workflow tasks |
| --- | --- | --- | --- |
| **I — Awakening** | Grace wakes alone, recovers memory | **Durable Execution** | `memory_recovery_ref` (3 retries) → mission brief |
| **II — Rocky** | Grace & Rocky solve science in parallel | **Fork/Join** | `science_fork_ref` → `science_join_ref` |
| **III — The Hail Mary** | Grace chooses Earth vs Rocky | **Human-in-the-loop + SWITCH** | `sacrifice_choice_ref` → `finale_switch_ref` |

## Quick start (WSL)

```bash
# Terminal 1 — Conductor server (from ~, not /mnt/c/)
cd ~ && setsid conductor server start </dev/null >/tmp/conductor-server.log 2>&1 &

# Terminal 2 — register workflows
cd /mnt/c/Users/jobec/projects/hail_mary
conductor workflow create hail_mary_emergency_probes.json
conductor workflow create project_hail_mary_pipeline.json
conductor workflow start -w project_hail_mary_pipeline -f sample_hail_mary_input.json
```

**Or** from PowerShell:

```powershell
cd c:\Users\jobec\projects\hail_mary
.\start-wsl.ps1
```

Open <http://localhost:3457>

## HITL choice (CLI)

```bash
conductor task update-execution \
  --workflow-id <workflow-id> \
  --task-ref-name sacrifice_choice_ref \
  --status COMPLETED \
  --output '{"choice":"rescue_rocky","graceNotes":"You do not need a bravery gene."}'
```

## Debug scripts

```bash
# Task table for an execution
bash scripts/workflow-tasks.sh <workflow-id>

# HITL choice lookup
conductor workflow get-execution <workflow-id> -c 2>/dev/null | node scripts/hitl-choice.mjs

# List executions
conductor workflow search -w project_hail_mary_pipeline
conductor workflow search -w project_hail_mary_pipeline -s FAILED
```

## Recovery

| Goal | Command |
| --- | --- |
| Retry failed task | `conductor workflow retry <workflow-id>` |
| Rerun from HITL | `conductor workflow rerun <workflow-id> --task-id <hitl-task-id>` |
| New mission | `conductor workflow start -w project_hail_mary_pipeline -f sample_hail_mary_input.json` |

If the main workflow fails, Conductor triggers `hail_mary_emergency_probes` automatically (`failureWorkflow`).

## Conductor UI

<http://localhost:8080>
