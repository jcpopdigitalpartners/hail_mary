import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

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

function runConductor(args, { cwd = cliCwd() } = {}) {
  const parts = parseConductorCmd();
  let cmd = parts[0];
  if (process.platform === "win32" && cmd === "wsl") cmd = resolveWslExe();
  const prefixArgs = parts.slice(1);
  const cliArgs = args.map((arg) => (typeof arg === "string" && (arg.includes("\\") || /^[A-Za-z]:/.test(arg)) ? toCliPath(arg) : arg));

  return new Promise((resolve, reject) => {
    const child = spawn(cmd, [...prefixArgs, ...cliArgs], {
      cwd,
      env: process.env,
      shell: false,
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        const message = (stderr || stdout || `conductor exited with code ${code}`).trim();
        reject(new Error(message));
        return;
      }
      resolve(stdout);
    });
  });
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
  const files = ["hail_mary_emergency_probes.json", "project_hail_mary_pipeline.json"];
  for (const file of files) {
    const filePath = path.join(PROJECT_ROOT, file);
    await runConductor(["workflow", "create", filePath, "--force"]).catch(async () => {
      await runConductor(["workflow", "update", filePath]);
    });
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

export async function getExecution(workflowId) {
  const output = await runConductor(["workflow", "get-execution", workflowId, "-c"]);
  return parseJsonOutput(output);
}

export async function completeSacrificeChoice(workflowId, choice, graceNotes = "") {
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
