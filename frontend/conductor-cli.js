import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const MAX_CONCURRENT_CLI = Number(process.env.CONDUCTOR_MAX_CONCURRENCY) || 4;
const CONDUCTOR_TIMEOUT_MS = Number(process.env.CONDUCTOR_TIMEOUT_MS) || 20000;
const WORKFLOW_REGISTRATION_TTL_MS =
  Number(process.env.WORKFLOW_REGISTRATION_TTL_MS) || 5 * 60 * 1000;
const EXECUTION_CACHE_TTL_MS = Number(process.env.EXECUTION_CACHE_TTL_MS) || 1000;
const cliWaiters = [];
const executionCache = new Map();

let activeCliRuns = 0;
let registrationPromise = null;
let workflowsRegisteredUntil = 0;

function defaultConductorCmd() {
  if (process.env.CONDUCTOR_CMD) return process.env.CONDUCTOR_CMD;
  return process.platform === "win32" ? "wsl conductor" : "conductor";
}

function usingWsl() {
  return parseConductorCmd()[0] === "wsl";
}

function toCliPath(filePath) {
  const resolved = path.resolve(filePath);
  if (!usingWsl() || process.platform !== "win32") return resolved;
  const normalized = resolved.replace(/\\/g, "/");
  const match = normalized.match(/^([A-Za-z]):\/(.*)$/);
  if (!match) return resolved;
  return `/mnt/${match[1].toLowerCase()}/${match[2]}`;
}

function cliCwd() {
  return usingWsl() && process.platform === "win32" ? toCliPath(PROJECT_ROOT) : PROJECT_ROOT;
}

function parseConductorCmd() {
  const raw = defaultConductorCmd();
  return raw.trim().split(/\s+/);
}

function resolveWslExe() {
  if (process.env.WSL_EXE && existsSync(process.env.WSL_EXE)) return process.env.WSL_EXE;
  const systemRoot = process.env.SystemRoot || "C:\\Windows";
  const candidate = path.join(systemRoot, "System32", "wsl.exe");
  if (existsSync(candidate)) return candidate;
  return "wsl.exe";
}

async function acquireCliSlot() {
  if (activeCliRuns < MAX_CONCURRENT_CLI) {
    activeCliRuns += 1;
    return;
  }

  await new Promise((resolve) => cliWaiters.push(resolve));
  activeCliRuns += 1;
}

function releaseCliSlot() {
  activeCliRuns = Math.max(0, activeCliRuns - 1);
  const next = cliWaiters.shift();
  if (next) next();
}

function invalidateExecution(workflowId) {
  executionCache.delete(workflowId);
}

function runConductor(args, { cwd = cliCwd() } = {}) {
  const parts = parseConductorCmd();
  let cmd = parts[0];
  if (process.platform === "win32" && cmd === "wsl") cmd = resolveWslExe();
  const prefixArgs = parts.slice(1);
  const cliArgs = args.map((arg) => (typeof arg === "string" && (arg.includes("\\") || /^[A-Za-z]:/.test(arg)) ? toCliPath(arg) : arg));

  return acquireCliSlot().then(
    () =>
      new Promise((resolve, reject) => {
        const child = spawn(cmd, [...prefixArgs, ...cliArgs], {
          cwd,
          env: process.env,
          shell: false,
        });

        let stdout = "";
        let stderr = "";
        let timedOut = false;
        const timer = setTimeout(() => {
          timedOut = true;
          child.kill();
        }, CONDUCTOR_TIMEOUT_MS);

        child.stdout.on("data", (chunk) => {
          stdout += chunk.toString();
        });
        child.stderr.on("data", (chunk) => {
          stderr += chunk.toString();
        });

        child.on("error", (error) => {
          clearTimeout(timer);
          releaseCliSlot();
          reject(error);
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          releaseCliSlot();

          if (timedOut) {
            reject(
              new Error(
                `conductor command timed out after ${CONDUCTOR_TIMEOUT_MS}ms: ${args.join(" ")}`
              )
            );
            return;
          }

          if (code !== 0) {
            const message = (stderr || stdout || `conductor exited with code ${code}`).trim();
            reject(new Error(message));
            return;
          }
          resolve(stdout);
        });
      })
  );
}

function updateExecutionCache(workflowId, execution) {
  executionCache.set(workflowId, {
    value: execution,
    promise: null,
    expiresAt: Date.now() + EXECUTION_CACHE_TTL_MS,
  });
  return execution;
}

function readCachedExecution(workflowId) {
  const entry = executionCache.get(workflowId);
  if (!entry) return null;
  if (entry.value && entry.expiresAt > Date.now()) return entry.value;
  return null;
}

function readInflightExecution(workflowId) {
  return executionCache.get(workflowId)?.promise ?? null;
}

function cacheExecutionPromise(workflowId, promise) {
  const previous = executionCache.get(workflowId);
  executionCache.set(workflowId, {
    value: previous?.value ?? null,
    expiresAt: previous?.expiresAt ?? 0,
    promise,
  });
}

function clearInflightExecution(workflowId, promise) {
  const current = executionCache.get(workflowId);
  if (current?.promise !== promise) return;
  if (current.value) {
    executionCache.set(workflowId, {
      value: current.value,
      expiresAt: current.expiresAt,
      promise: null,
    });
    return;
  }
  executionCache.delete(workflowId);
}

function stripCliNoise(output) {
  return output
    .split("\n")
    .filter((line) => !line.startsWith("Auto-detected Conductor"))
    .join("\n")
    .trim();
}

function extractWorkflowId(output) {
  const cleaned = stripCliNoise(output);
  const match = cleaned.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  );
  if (!match) {
    throw new Error(`Could not parse workflow id from:\n${cleaned}`);
  }
  return match[0];
}

function parseJsonOutput(output) {
  const cleaned = stripCliNoise(output);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error(`Expected JSON in conductor output:\n${cleaned}`);
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function ensureWorkflowsRegistered() {
  if (workflowsRegisteredUntil > Date.now()) return;
  if (registrationPromise) return registrationPromise;

  const files = ["hail_mary_emergency_probes.json", "project_hail_mary_pipeline.json"];
  registrationPromise = (async () => {
    for (const file of files) {
      const filePath = path.join(PROJECT_ROOT, file);
      await runConductor(["workflow", "create", filePath, "--force"]).catch(async () => {
        await runConductor(["workflow", "update", filePath]);
      });
    }
    workflowsRegisteredUntil = Date.now() + WORKFLOW_REGISTRATION_TTL_MS;
  })();

  try {
    await registrationPromise;
  } finally {
    registrationPromise = null;
  }
}

export async function startMission(inputFile = "sample_hail_mary_input.json") {
  const filePath = path.join(PROJECT_ROOT, inputFile);
  const output = await runConductor([
    "workflow",
    "start",
    "-w",
    "project_hail_mary_pipeline",
    "-f",
    filePath,
  ]);
  return extractWorkflowId(output);
}

export async function getExecution(workflowId, { fresh = false } = {}) {
  if (!fresh) {
    const cached = readCachedExecution(workflowId);
    if (cached) return cached;

    const inflight = readInflightExecution(workflowId);
    if (inflight) return inflight;
  }

  const promise = runConductor(["workflow", "get-execution", workflowId, "-c"])
    .then(parseJsonOutput)
    .then((execution) => updateExecutionCache(workflowId, execution))
    .finally(() => clearInflightExecution(workflowId, promise));

  cacheExecutionPromise(workflowId, promise);
  return promise;
}

export async function completeSacrificeChoice(workflowId, choice, graceNotes = "") {
  invalidateExecution(workflowId);
  const output = JSON.stringify({ choice, graceNotes });
  await runConductor([
    "task",
    "update-execution",
    "--workflow-id",
    workflowId,
    "--task-ref-name",
    "sacrifice_choice_ref",
    "--status",
    "COMPLETED",
    "--output",
    output,
  ]);
}

export async function checkConductor() {
  await runConductor(["--version"]);
  return parseConductorCmd().join(" ");
}
