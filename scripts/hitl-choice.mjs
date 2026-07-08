import { readFileSync } from "node:fs";

const raw = readFileSync(0, "utf8");
const start = raw.indexOf("{");
if (start === -1) {
  console.error("No JSON in conductor output.");
  console.error("Conductor may have returned an error — re-run without hiding stderr.");
  process.exit(1);
}

const d = JSON.parse(raw.slice(start));
const hitl = d.tasks?.find((t) => t.referenceTaskName === "sacrifice_choice_ref");
const switchTask = d.tasks?.find((t) => t.referenceTaskName === "finale_switch_ref");

console.log(`Workflow : ${d.workflowId}`);
console.log(`Status   : ${d.status}`);
console.log();

if (!hitl) {
  console.log("No HITL task (sacrifice_choice_ref) found in this execution.");
  process.exit(0);
}

console.log("HITL task: sacrifice_choice_ref");
console.log(`  Status : ${hitl.status}`);
console.log(`  Choice : ${hitl.outputData?.choice ?? "(not completed yet)"}`);
console.log(`  Notes  : ${hitl.outputData?.graceNotes ?? "(none)"}`);
console.log();

if (switchTask?.outputData) {
  console.log("SWITCH task: finale_switch_ref");
  console.log(`  Selected case : ${switchTask.outputData.selectedCase ?? switchTask.outputData.evaluationResult}`);
}

if (d.output?.finale) {
  console.log();
  console.log("Workflow output:");
  console.log(`  finale     : ${d.output.finale}`);
  console.log(`  earthSaved : ${d.output.earthSaved}`);
  console.log(`  rockySaved : ${d.output.rockySaved}`);
}
