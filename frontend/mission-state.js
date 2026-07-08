const STORY_TASKS = [
  { ref: "act1_title_ref", label: "Act I", field: "narration", kind: "act" },
  { ref: "coma_wake_ref", label: "Med bay", field: "narration" },
  { ref: "memory_recovery_ref", label: "Memory recovery", field: "narration" },
  { ref: "crew_audit_ref", label: "Crew manifest", field: "narration" },
  { ref: "mission_brief_ref", label: "Mission brief", field: "narration" },
  { ref: "act2_title_ref", label: "Act II", field: "narration", kind: "act" },
  { ref: "first_contact_ref", label: "First contact", field: "narration" },
  { ref: "grace_science_ref", label: "Grace — Adrian atmosphere", field: "narration" },
  { ref: "grace_breed_ref", label: "Grace — breed taumoeba", field: "narration" },
  { ref: "rocky_engineering_ref", label: "Rocky — xenonite systems", field: "narration" },
  { ref: "rocky_rescue_ref", label: "Rocky — specimen crisis", field: "narration" },
  { ref: "cure_synthesis_ref", label: "Dual-world cure", field: "narration" },
  { ref: "act3_title_ref", label: "Act III", field: "narration", kind: "act" },
  { ref: "breach_detect_ref", label: "Taumoeba breach", field: "narration" },
  { ref: "solo_return_ref", label: "Solo return", field: "narration", optional: true },
  { ref: "hail_mary_ref", label: "Hail Mary turn", field: "narration", optional: true },
  { ref: "dual_victory_ref", label: "Finale", field: "epilogue", optional: true },
  { ref: "canon_default_ref", label: "Canon path", field: "narration", optional: true },
];

function taskByRef(tasks, ref) {
  return tasks?.find((t) => t.referenceTaskName === ref);
}

function taskResult(task) {
  return task?.outputData?.result ?? task?.outputData ?? null;
}

function formatEpilogue(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object" && typeof value.epilogue === "string") {
    return value.epilogue;
  }
  return null;
}

function lineFromTask(task, spec) {
  if (!task || task.status !== "COMPLETED") return null;
  const result = taskResult(task);
  if (!result) return null;

  if (spec.kind === "act") {
    const text = result[spec.field] ?? result.narration;
    if (!text) return null;
    return {
      kind: "act",
      act: result.act,
      title: result.title,
      feature: result.conductorFeature,
      label: spec.label,
      text,
    };
  }

  let text = result[spec.field] ?? result.narration ?? null;
  text = formatEpilogue(text) ?? (typeof text === "string" ? text : null);
  if (!text) return null;
  return { kind: "scene", label: spec.label, text };
}

export function buildMissionState(execution) {
  const tasks = execution.tasks ?? [];
  const choiceTask = taskByRef(tasks, "sacrifice_choice_ref");
  const waitingForChoice =
    choiceTask?.status === "IN_PROGRESS" || choiceTask?.status === "SCHEDULED";

  const log = [];
  for (const spec of STORY_TASKS) {
    const entry = lineFromTask(taskByRef(tasks, spec.ref), spec);
    if (entry) log.push(entry);
  }

  const missionBrief = taskResult(taskByRef(tasks, "mission_brief_ref"));
  const cure = taskResult(taskByRef(tasks, "cure_synthesis_ref"));
  const breach = choiceTask?.inputData?.breach ?? taskResult(taskByRef(tasks, "breach_detect_ref"));

  let phase = "running";
  if (waitingForChoice) phase = "sacrifice_choice";
  else if (execution.status === "COMPLETED") phase = "complete";
  else if (execution.status === "FAILED") phase = "failed";
  else if (execution.status === "TERMINATED") phase = "ended";

  const output = execution.output ?? {};
  const dualVictory = taskResult(taskByRef(tasks, "dual_victory_ref"));
  const soloReturn = taskResult(taskByRef(tasks, "solo_return_ref"));

  const finale =
    output.finale ??
    (dualVictory ? "rescue_rocky" : soloReturn ? "return_earth" : undefined);

  const epilogue =
    formatEpilogue(output.epilogue) ??
    formatEpilogue(dualVictory) ??
    formatEpilogue(soloReturn);

  return {
    workflowId: execution.workflowId,
    status: execution.status,
    phase,
    astronautName: execution.input?.astronautName,
    shipName: execution.input?.shipName,
    targetStar: execution.input?.targetStar,
    missionCommander: execution.input?.missionCommander,
    crew: execution.input?.crewManifest ?? [],
    missionBrief,
    cure,
    breach,
    log,
    waitingForChoice,
    choiceInstructions: choiceTask?.inputData?.instructions,
    finale,
    epilogue,
    earthSaved: output.earthSaved ?? dualVictory?.earthSaved ?? soloReturn?.earthSaved,
    rockySaved: output.rockySaved ?? dualVictory?.eridSaved,
    reason: execution.reasonForIncompletion,
  };
}
