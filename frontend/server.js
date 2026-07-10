import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkConductor,
  completeSacrificeChoice,
  ensureWorkflowsRegistered,
  getExecution,
  startMission,
} from "./conductor-cli.js";
import { buildMissionState } from "./mission-state.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3457;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", async (_req, res) => {
  try {
    const cmd = await checkConductor();
    res.json({ ok: true, conductorCmd: cmd });
  } catch (err) {
    res.status(503).json({ ok: false, error: err.message });
  }
});

app.post("/api/mission/start", async (req, res) => {
  try {
    await ensureWorkflowsRegistered();
    const inputFile = req.body?.inputFile || "sample_hail_mary_input.json";
    const workflowId = await startMission(inputFile);
    const execution = await getExecution(workflowId, { fresh: true });
    res.json(buildMissionState(execution));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/mission/:id", async (req, res) => {
  try {
    const execution = await getExecution(req.params.id);
    res.json(buildMissionState(execution));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/mission/:id/choose", async (req, res) => {
  try {
    const { choice, graceNotes = "" } = req.body ?? {};
    const valid = ["return_earth", "rescue_rocky"];
    if (!valid.includes(choice)) {
      res.status(400).json({ error: `choice must be one of: ${valid.join(", ")}` });
      return;
    }

    await completeSacrificeChoice(req.params.id, choice, graceNotes);

    let execution;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 300));
      execution = await getExecution(req.params.id, { fresh: true });
      if (execution.status !== "RUNNING") break;
      const finale = execution.tasks?.find((t) => t.referenceTaskName === "finale_switch_ref");
      if (finale?.status === "COMPLETED") break;
    }

    res.json(buildMissionState(execution));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  const cmd = process.env.CONDUCTOR_CMD || (process.platform === "win32" ? "wsl conductor" : "conductor");
  console.log(`Project Hail Mary → http://localhost:${PORT}`);
  console.log(`Using conductor: ${cmd}`);
});
