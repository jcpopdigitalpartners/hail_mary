const $ = (sel) => document.querySelector(sel);

let workflowId = null;
let pollTimer = null;

async function api(path, options) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

function showError(msg) {
  const el = $("#error");
  el.textContent = msg;
  el.classList.toggle("hidden", !msg);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatEpilogue(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object" && typeof value.epilogue === "string") {
    return value.epilogue;
  }
  return null;
}

function phaseLabel(phase) {
  const map = {
    running: "Mission in progress",
    sacrifice_choice: "Awaiting Grace",
    complete: "Mission complete",
    failed: "Mission failed",
    ended: "Ended",
  };
  return map[phase] || phase;
}

function renderMissionFacts(state) {
  const facts = [
    ["Astronaut", state.astronautName],
    ["Ship", state.shipName],
    ["Target", state.targetStar],
    ["Commander", state.missionCommander],
  ];
  $("#mission-facts").innerHTML = facts
    .filter(([, v]) => v)
    .map(
      ([k, v]) => `
      <div class="fact">
        <dt>${escapeHtml(k)}</dt>
        <dd>${escapeHtml(v)}</dd>
      </div>`
    )
    .join("");
}

function renderCrew(state) {
  const list = $("#crew-list");
  list.innerHTML = (state.crew || [])
    .map((m) => {
      const statusClass = m.status === "alive" ? "alive" : "deceased";
      return `<li class="${statusClass}"><strong>${escapeHtml(m.name)}</strong> · ${escapeHtml(m.role)}</li>`;
    })
    .join("");

  const stats = [];
  if (state.missionBrief?.objective) stats.push(state.missionBrief.objective);
  if (state.cure?.dualCureReady) stats.push("Dual cure: ready");
  else if (state.cure) stats.push("Dual cure: incomplete");
  $("#mission-stats").textContent = stats.join(" · ");
}

function renderLog(log) {
  const container = $("#log");
  container.innerHTML = (log || [])
    .map((entry) => {
      if (entry.kind === "act") {
        const actClass = entry.act ? `act-${entry.act}` : "";
        return `
      <article class="log-act ${actClass}">
        <div class="log-act-header">
          <span class="log-act-number">${escapeHtml(entry.label)}</span>
          ${entry.title ? `<span class="log-act-title">${escapeHtml(entry.title)}</span>` : ""}
        </div>
        ${entry.feature ? `<span class="log-act-feature">${escapeHtml(entry.feature)}</span>` : ""}
        <p class="log-act-narration">${escapeHtml(entry.text)}</p>
      </article>`;
      }
      return `
      <article class="log-entry">
        <h3>${escapeHtml(entry.label)}</h3>
        <p>${escapeHtml(entry.text)}</p>
      </article>`;
    })
    .join("");
  container.scrollTop = container.scrollHeight;
}

function renderState(state) {
  workflowId = state.workflowId;
  showError("");

  $("#status-bar").classList.remove("hidden");
  $("#ship-label").textContent = state.shipName || "Hail Mary";
  $("#workflow-label").textContent = state.workflowId?.slice(0, 8) + "…";
  $("#phase-label").textContent = phaseLabel(state.phase);

  renderMissionFacts(state);
  renderCrew(state);
  renderLog(state.log);

  const choicePanel = $("#choice-panel");
  const ending = $("#ending");

  if (state.phase === "sacrifice_choice") {
    choicePanel.classList.remove("hidden");
    ending.classList.add("hidden");
    $("#breach-brief").textContent =
      state.breach?.narration ||
      "Taumoeba has evolved past xenonite. Rocky's ship will be consumed.";
    document.querySelectorAll(".choices button").forEach((b) => (b.disabled = false));
  } else {
    choicePanel.classList.add("hidden");
  }

  if (state.phase === "complete" || state.phase === "failed") {
    ending.classList.remove("hidden");
    const isCanon = state.finale === "rescue_rocky";
    ending.classList.toggle("victory", state.phase === "complete");
    ending.classList.toggle("defeat", state.phase === "failed");
    ending.classList.toggle("canon", isCanon);

    $("#ending-title").textContent =
      state.phase === "complete"
        ? isCanon
          ? "Both worlds saved"
          : "Mission complete"
        : "Mission failed";

    $("#ending-text").textContent =
      formatEpilogue(state.epilogue) || state.reason || "The mission has concluded.";

    const stats = [];
    if (state.earthSaved != null) stats.push(`Earth: ${state.earthSaved ? "saved" : "unknown"}`);
    if (state.rockySaved != null) stats.push(`Rocky: ${state.rockySaved ? "saved" : "lost"}`);
    if (state.finale) stats.push(`Path: ${state.finale.replace("_", " ")}`);
    $("#ending-stats").textContent = stats.join(" · ");

    stopPoll();
  }

  $("#btn-start").classList.toggle("hidden", !!workflowId);
  $("#btn-refresh").classList.toggle("hidden", !workflowId || state.phase !== "running");
  $("#btn-new").classList.toggle("hidden", !workflowId);
}

function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function startPoll() {
  stopPoll();
  pollTimer = setInterval(async () => {
    if (!workflowId) return;
    try {
      const state = await api(`/api/mission/${workflowId}`);
      renderState(state);
      if (state.phase !== "running") stopPoll();
    } catch (err) {
      showError(err.message);
      stopPoll();
    }
  }, 1500);
}

async function checkHealth() {
  const footer = $("#conductor-status");
  try {
    const h = await api("/api/health");
    footer.textContent = `Conductor CLI ready (${h.conductorCmd})`;
    footer.className = "ok";
  } catch (err) {
    footer.textContent = `Conductor CLI unavailable: ${err.message}`;
    footer.className = "err";
  }
}

$("#btn-start").addEventListener("click", async () => {
  $("#btn-start").disabled = true;
  showError("");
  try {
    const state = await api("/api/mission/start", { method: "POST", body: "{}" });
    renderState(state);
    if (state.phase === "running") startPoll();
  } catch (err) {
    showError(err.message);
  } finally {
    $("#btn-start").disabled = false;
  }
});

$("#btn-refresh").addEventListener("click", async () => {
  if (!workflowId) return;
  try {
    renderState(await api(`/api/mission/${workflowId}`));
  } catch (err) {
    showError(err.message);
  }
});

$("#btn-new").addEventListener("click", () => {
  workflowId = null;
  stopPoll();
  $("#log").innerHTML = "";
  $("#choice-panel").classList.add("hidden");
  $("#ending").classList.add("hidden");
  $("#status-bar").classList.add("hidden");
  $("#btn-start").classList.remove("hidden");
  $("#btn-refresh").classList.add("hidden");
  $("#btn-new").classList.add("hidden");
  showError("");
});

document.querySelectorAll(".choices button").forEach((btn) => {
  btn.addEventListener("click", async () => {
    if (!workflowId) return;
    const choice = btn.dataset.choice;
    const graceNotes = $("#grace-notes").value.trim();
    document.querySelectorAll(".choices button").forEach((b) => (b.disabled = true));
    showError("");
    try {
      const state = await api(`/api/mission/${workflowId}/choose`, {
        method: "POST",
        body: JSON.stringify({ choice, graceNotes }),
      });
      renderState(state);
    } catch (err) {
      showError(err.message);
      document.querySelectorAll(".choices button").forEach((b) => (b.disabled = false));
    }
  });
});

checkHealth();
