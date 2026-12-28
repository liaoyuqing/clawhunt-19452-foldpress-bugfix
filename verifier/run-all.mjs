#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, "..");
const install = process.argv.includes("--install");
const evidence = path.join(pkg, "evidence");
const runs = path.join(evidence, "runs");
const transcript = [];
fs.rmSync(runs, { recursive: true, force: true });
fs.mkdirSync(runs, { recursive: true });

function say(...parts) {
  const line = parts.map((part) => (typeof part === "string" ? part : JSON.stringify(part, null, 2))).join(" ");
  process.stdout.write(`${line}\n`);
  transcript.push(`${line}\n`);
}

const cases = [
  { label: "initial-run1", app: "workspace", port: 3440, build: true, screenshots: true, expect: "initial" },
  { label: "initial-run2", app: "workspace", port: 3441, build: false, screenshots: false, expect: "initial" },
  { label: "reference-run1", app: "reference", port: 3442, build: true, screenshots: true, expect: "pass" },
  { label: "reference-run2", app: "reference", port: 3443, build: false, screenshots: false, expect: "pass" },
  { label: "alt-run1", app: "alt", port: 3444, build: true, screenshots: true, expect: "pass" },
  { label: "control-css-redaction-only", app: "controls/css-redaction-only", port: 3445, build: true, screenshots: true, expect: "control", target: "F01" },
  { label: "control-no-version-check", app: "controls/no-version-check", port: 3446, build: true, screenshots: true, expect: "control", target: "F02" },
  { label: "control-board-only-refresh", app: "controls/board-only-refresh", port: 3447, build: true, screenshots: true, expect: "control", target: "F03-03" },
  { label: "control-clear-display-old-target", app: "controls/clear-display-old-target", port: 3448, build: true, screenshots: true, expect: "control", target: "F04" },
];

function run(label, args, cwd) {
  say(`\n=== ${label} ===`);
  const result = spawnSync(process.execPath, args, { cwd, encoding: "utf8", maxBuffer: 128 * 1024 * 1024 });
  if (result.stdout) {
    process.stdout.write(result.stdout);
    transcript.push(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
    transcript.push(result.stderr);
  }
  return result.status;
}

const summaries = [];
let ok = true;

if (install) {
  for (const rel of ["workspace", "verifier", "reference", "alt", "controls/css-redaction-only", "controls/no-version-check", "controls/board-only-refresh", "controls/clear-display-old-target"]) {
    say(`\n=== npm ci in ${rel} ===`);
    const res = spawnSync("npm", ["ci", "--no-audit", "--no-fund"], { cwd: path.join(pkg, rel), stdio: "inherit", shell: process.platform === "win32" });
    if (res.status !== 0) throw new Error(`npm ci failed in ${rel}`);
  }
}

for (const item of cases) {
  const appDir = path.join(pkg, item.app);
  const outDir = path.join(runs, item.label);
  const args = ["run.mjs", "--app", appDir, "--label", item.label, "--port", String(item.port), "--out", outDir];
  if (!item.build) args.push("--no-build");
  if (!item.screenshots) args.push("--no-screenshots");
  const status = run(item.label, args, here);
  let results = null;
  let checks = [];
  try {
    results = JSON.parse(fs.readFileSync(path.join(outDir, "results.json"), "utf8"));
    checks = results.checks;
  } catch (error) {
    say(`  could not read results: ${error.message}`);
  }
  let expectationMet = false;
  if (status === 0 && item.expect === "pass") expectationMet = results ? results.failed === 0 : false;
  if (status === 1 && item.expect === "initial") {
    const families = ["F01", "F02", "F03", "F04"];
    expectationMet = families.every((family) => checks.some((check) => check.status === "FAIL" && check.id.startsWith(family)));
  }
  if (status === 1 && item.expect === "control") {
    expectationMet = checks.some((check) => check.status === "FAIL" && check.id.startsWith(item.target));
  }
  const entry = {
    label: item.label,
    app: item.app,
    exitCode: status,
    expectation: item.expect,
    target: item.target ?? null,
    expectationMet,
    total: results?.total ?? 0,
    passed: results?.passed ?? 0,
    failed: results?.failed ?? 0,
    failedIds: checks.filter((check) => check.status === "FAIL").map((check) => check.id),
  };
  summaries.push(entry);
  if (!expectationMet) ok = false;
  say(`  exit=${status}; ${entry.passed}/${entry.total} passed; failed=[${entry.failedIds.join(", ")}]; expectation=${item.expect}${item.target ? `(${item.target})` : ""} -> ${expectationMet ? "OK" : "MISMATCH"}`);
}

function statusMap(label) {
  const file = path.join(runs, label, "results.json");
  if (!fs.existsSync(file)) return null;
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  return Object.fromEntries(data.checks.map((check) => [check.id, check.status]));
}

const stability = [
  { family: "initial", first: "initial-run1", second: "initial-run2" },
  { family: "reference", first: "reference-run1", second: "reference-run2" },
].map(({ family, first, second }) => {
  const a = statusMap(first);
  const b = statusMap(second);
  const stable = Boolean(a && b && JSON.stringify(a) === JSON.stringify(b));
  if (!stable) ok = false;
  return { family, first, second, stable };
});

const matrix = {
  generatedAt: new Date().toISOString(),
  packageRoot: path.basename(pkg),
  node: process.version,
  totalChecksPerRun: summaries[0]?.total ?? 0,
  runs: summaries,
  stability,
  allExpectationsMet: ok,
};
fs.writeFileSync(path.join(evidence, "verifier-matrix.json"), JSON.stringify(matrix, null, 2) + "\n");
say("\n=== MATRIX ===");
say(matrix);
fs.writeFileSync(path.join(evidence, "run-all.log"), transcript.join("").replaceAll(pkg, "<package>"), "utf8");
process.exit(ok ? 0 : 1);
