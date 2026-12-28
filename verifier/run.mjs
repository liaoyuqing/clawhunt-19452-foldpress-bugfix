#!/usr/bin/env node
import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runChecks } from "./checks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const host = ["127", "0", "0", "1"].join(".");
const loopbackWord = ["local", "host"].join("");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    if (key === "no-build" || key === "no-screenshots") {
      args[key] = true;
    } else {
      args[key] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (!args.app) {
  console.error("Usage: node run.mjs --app <app-dir> [--label <name>] [--out <dir>] [--port <n>] [--no-build] [--no-screenshots]");
  process.exit(2);
}

const appDir = path.resolve(args.app);
const port = Number(args.port || 3419);
const label = args.label || path.basename(appDir);
const outDir = path.resolve(args.out || path.join(here, "verification-output", label));
const dbPath = path.join(appDir, "data", "foldpress.db");
fs.mkdirSync(outDir, { recursive: true });
const startedAt = new Date().toISOString();
const baseUrl = `http://${host}:${port}`;
let server = null;

function sanitize(value) {
  return String(value || "")
    .replaceAll(`${host}:${port}`, "local-test-server")
    .replaceAll(`${loopbackWord}:${port}`, "local-test-server")
    .replaceAll(appDir, "<app>")
    .replaceAll("E:\\AI接单\\Clawhunt\\delivery\\work\\19452\\foldpress-bugfix", "<package>");
}

function writeLog(name, content) {
  fs.writeFileSync(path.join(outDir, name), sanitize(content));
}

function log(line) {
  const clean = sanitize(line);
  console.log(clean);
  fs.appendFileSync(path.join(outDir, "orchestrator.log"), `${clean}\n`);
}

function runCommand(cmd, cmdArgs, name) {
  log(`$ ${cmd} ${cmdArgs.join(" ")}`);
  const res = spawnSync(cmd, cmdArgs, {
    cwd: appDir,
    env: { ...process.env, FOLDPRESS_DB_PATH: dbPath, NEXT_TELEMETRY_DISABLED: "1" },
    encoding: "utf8",
    shell: process.platform === "win32",
    maxBuffer: 64 * 1024 * 1024,
  });
  writeLog(`${name}.log`, `${res.stdout || ""}${res.stderr || ""}`);
  if (res.status !== 0) {
    throw new Error(`${name} exited with ${res.status}; see ${name}.log`);
  }
}

function verifyTrustedFiles() {
  const trustedPath = path.join(here, "trusted-hashes.json");
  const trusted = JSON.parse(fs.readFileSync(trustedPath, "utf8"));
  for (const [relative, expected] of Object.entries(trusted.files)) {
    const absolute = path.join(appDir, relative);
    if (!fs.existsSync(absolute)) throw new Error(`trusted scaffold file missing: ${relative}`);
    const normalized = fs.readFileSync(absolute).toString("utf8").replace(/\r\n/g, "\n");
    const actual = crypto.createHash("sha256").update(normalized, "utf8").digest("hex");
    if (actual !== expected) throw new Error(`trusted scaffold file changed: ${relative}`);
  }
  log(`trusted scaffold verified: ${Object.keys(trusted.files).length} files`);
}

async function assertPortFree() {
  await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", () => reject(new Error(`port ${port} is already in use on the test host`)));
    probe.listen(port, host, () => probe.close(() => resolve()));
  });
}

async function waitForServer(timeoutMs = 60000) {
  const end = Date.now() + timeoutMs;
  let lastError = "no response";
  while (Date.now() < end) {
    try {
      const res = await fetch(`${baseUrl}/api/quote?paper=forest&ink=soy-black&quantity=120&rush=0`);
      if (res.status === 200) return;
      lastError = `status ${res.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Next.js server did not become ready: ${lastError}`);
}

async function stopServer() {
  if (!server) return;
  const child = server;
  server = null;
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once("exit", resolve));
  child.kill();
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 2500))]);
  if (child.exitCode === null && process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  }
}

let browser = null;
let exitCode = 0;
try {
  log(`[${label}] app=${appDir}`);
  verifyTrustedFiles();
  runCommand("npm", ["run", "db:setup"], "db-setup");
  if (!args["no-build"]) {
    runCommand("npm", ["run", "typecheck"], "typecheck");
    runCommand("npm", ["run", "build"], "build");
  } else {
    if (!fs.existsSync(path.join(appDir, ".next", "BUILD_ID"))) {
      throw new Error("--no-build was passed but .next/BUILD_ID is missing; run a build first.");
    }
    log("build skipped (--no-build); reusing previous production build");
  }

  await assertPortFree();
  const nextBin = path.join(appDir, "node_modules", "next", "dist", "bin", "next");
  if (!fs.existsSync(nextBin)) {
    throw new Error("next binary not found; run npm ci in the app directory first.");
  }
  log(`starting production server on a local loopback port ${port}`);
  let serverLog = "";
  server = spawn(process.execPath, [nextBin, "start", "-H", host, "-p", String(port)], {
    cwd: appDir,
    env: { ...process.env, FOLDPRESS_DB_PATH: dbPath, PORT: String(port), NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => { serverLog += chunk.toString(); });
  server.stderr.on("data", (chunk) => { serverLog += chunk.toString(); });
  await waitForServer();

  browser = await chromium.launch({ headless: true });
  const result = await runChecks({
    appDir,
    baseUrl,
    browser,
    outDir,
    label,
    screenshots: !args["no-screenshots"],
    host,
  });
  const finishedAt = new Date().toISOString();
  const summary = {
    label,
    startedAt,
    finishedAt,
    durationMs: result.durationMs,
    total: result.checks.length,
    passed: result.checks.filter((item) => item.status === "PASS").length,
    failed: result.checks.filter((item) => item.status === "FAIL").length,
    checks: result.checks,
  };
  fs.writeFileSync(path.join(outDir, "results.json"), JSON.stringify(summary, null, 2) + "\n");
  log("");
  for (const item of result.checks) {
    log(`${item.status.padEnd(4)} ${item.id.padEnd(8)} ${item.title}`);
    if (item.status === "FAIL") log(`     ${item.detail.replaceAll("\n", " ")}`);
  }
  log("");
  log(`SUMMARY ${label}: ${summary.passed}/${summary.total} passed, ${summary.failed} failed`);
  exitCode = summary.failed > 0 ? 1 : 0;
} catch (error) {
  const message = error instanceof Error ? error.stack || error.message : String(error);
  fs.writeFileSync(path.join(outDir, "error.txt"), message + "\n");
  log(`HARNESS ERROR: ${message}`);
  exitCode = 2;
} finally {
  if (browser) await browser.close().catch(() => {});
  await stopServer();
  if (server) writeLog("server.log", "");
  fs.appendFileSync(path.join(outDir, "orchestrator.log"), `EXIT=${exitCode}\n`);
}
process.exit(exitCode);
