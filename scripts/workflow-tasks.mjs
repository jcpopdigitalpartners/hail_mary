import { readFileSync } from "node:fs";

const raw = readFileSync(0, "utf8");
const start = raw.indexOf("{");
if (start === -1) {
  console.error("No JSON in conductor output.");
  console.error("Conductor may have returned an error — re-run without hiding stderr.");
  process.exit(1);
}

const d = JSON.parse(raw.slice(start));
const tasks = d.tasks || [];

console.log(`Workflow : ${d.workflowName ?? d.workflowType} (v${d.workflowVersion ?? "?"})`);
console.log(`ID       : ${d.workflowId}`);
console.log(`Status   : ${d.status}`);
if (d.reasonForIncompletion) console.log(`Reason   : ${d.reasonForIncompletion}`);
if (d.failedReferenceTaskNames?.length) {
  console.log(`Failed   : ${d.failedReferenceTaskNames.join(", ")}`);
}
if (d.output?.["conductor.failure_workflow"]) {
  console.log(`Compensation workflow: ${d.output["conductor.failure_workflow"]}`);
}
console.log();

const widths = [28, 12, 22, 8, 40];
const pad = (s, w) => String(s ?? "").slice(0, w).padEnd(w);

console.log(["REF", "TYPE", "STATUS", "RETRIES", "REASON"].map((c, i) => pad(c, widths[i])).join(""));
console.log(widths.map((w) => "-".repeat(w)).join(""));

for (const t of tasks) {
  const reason = (t.reasonForIncompletion || "").replace(/\s+/g, " ").slice(0, widths[4]);
  console.log(
    [t.referenceTaskName, t.taskType, t.status, t.retryCount ?? 0, reason]
      .map((c, i) => pad(c, widths[i]))
      .join("")
  );
}
