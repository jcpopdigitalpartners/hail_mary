# Hail Mary Debug Flow

A simple decision flow for what to run next when the Project Hail Mary pipeline fails, pauses, or looks stuck.

## Start here

First identify the workflow state:

```bash
conductor workflow search -w project_hail_mary_pipeline
```

Once you have the workflow ID, follow the branch below that matches its status.

## 1. Find the workflow

```bash
conductor workflow search -w project_hail_mary_pipeline
```

Use `-s FAILED`, `-s RUNNING`, or `-s COMPLETED` to narrow the list.

## 2. Inspect tasks

```bash
bash scripts/workflow-tasks.sh <workflow-id>
```

This shows:

- failed refs
- retries
- task IDs
- spawned compensation workflow ID, if any

## 3. Get full JSON

```bash
conductor workflow get-execution <workflow-id> -c
```

Use this when you need raw task output, task IDs, or `reasonForIncompletion`.

## Branch by status

### FAILED

1. Find the failed task:

   ```bash
   bash scripts/workflow-tasks.sh <workflow-id>
   ```

2. Retry the failed run:

   ```bash
   conductor workflow retry <workflow-id>
   ```

3. If you want a clean replay instead:

   ```bash
   conductor workflow restart <workflow-id>
   ```

Most common Hail Mary failure: `memory_recovery_ref` in Act I.

### RUNNING but looks stuck

1. Check whether the workflow is waiting at the HUMAN task `sacrifice_choice_ref`
2. If yes, complete it:

   ```bash
   conductor task update-execution \
     --workflow-id <id> \
     --task-ref-name sacrifice_choice_ref \
     --status COMPLETED \
     --output '{"choice":"rescue_rocky"}'
   ```

3. If not, pause and inspect:

   ```bash
   conductor workflow pause <workflow-id>
   ```

4. Resume:

   ```bash
   conductor workflow resume <workflow-id>
   ```

### COMPLETED but wrong outcome

1. Inspect the HUMAN choice:

   ```bash
   conductor workflow get-execution <id> -c | node scripts/hitl-choice.mjs
   ```

2. If you need to replay the decision, rerun from the HUMAN task ID:

   ```bash
   conductor workflow rerun <workflow-id> --task-id <human-task-id>
   ```

3. Complete the HUMAN task again with the corrected choice.

### No execution in UI

1. Confirm the workflow is registered:

   ```bash
   conductor workflow list
   ```

2. Register or refresh definitions:

   ```bash
   bash scripts/register-workflows.sh
   ```

3. Start a run:

   ```bash
   conductor workflow start -w project_hail_mary_pipeline -f sample_hail_mary_input.json
   ```

4. Hard refresh the browser or restart the server if needed.

## Common quick commands

```bash
conductor workflow search -w project_hail_mary_pipeline -s FAILED
bash scripts/list-failed-tasks.sh
conductor workflow retry <workflow-id>
conductor workflow get-execution <workflow-id> -c
conductor task update-execution --workflow-id <id> --task-ref-name sacrifice_choice_ref --status COMPLETED --output '{"choice":"rescue_rocky"}'
```

