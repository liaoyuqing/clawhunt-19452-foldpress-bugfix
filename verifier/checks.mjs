import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const T1 = "a1c9f4d2e7b84c3fa6d091b5";
const T2 = "b7e2d9c4f1a64e8b9d0c3a72";
const T4_REVOKED = "d9a3e7b1c6f24e8a9b0d5c47";

const NOTE1 = "内部提醒：客户预算上限 210 美元，结算前不要向顾客透露。";
const NOTE1_PUBLIC = "印张已裁切完成，进入上机阶段。";
const NOTE2 = "印前复核：上一版出血不足，重出蓝纸后再通知顾客。";
const CUSTOMER_NAMES = ["山雀读书会", "候鸟观察小组", "北岸陶社", "周末小市集", "邻里影展"];
const NON_PUBLIC_FIELD_NAMES = [
  "\"customerName\"",
  "\"customerId\"",
  "\"priceCents\"",
  "\"quantity\"",
  "\"rush\"",
  "\"version\"",
  "\"paper\"",
  "\"ink\"",
  "\"internalNote\"",
  "\"contactEmail\"",
  "\"contactPhone\"",
];
const SECRET1 = [
  "预算上限 210 美元",
  "请复核第 3 帖折手",
  "hello@shanzuereading.example",
  "555-0101",
  ...CUSTOMER_NAMES,
  ...NON_PUBLIC_FIELD_NAMES,
];
const SECRET4 = [
  "市集摊位号 17",
  "market@weekendfair.example",
  "555-0104",
  "周末小市集",
  ...NON_PUBLIC_FIELD_NAMES,
];
const PUBLIC_KEYS = ["notes", "pickupSlot", "publicRef", "status", "title", "updatedAt"];
const SLOT_A = "2027-01-05 16:00-17:30";
const SLOT_B = "2027-01-05 17:00-18:00";
const SLOT_C = "2027-01-05 18:00-19:00";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, message, timeoutMs = 10000, intervalMs = 100) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const value = await predicate();
      if (value) return value;
    } catch {
      // keep polling until the timeout
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for ${message}`);
}

async function waitText(locator, expected, timeoutMs = 6000) {
  const end = Date.now() + timeoutMs;
  let last = "";
  while (Date.now() < end) {
    try {
      last = (await locator.innerText()).trim();
      if (last.includes(expected)) return true;
    } catch {
      last = "";
    }
    await sleep(120);
  }
  return false;
}

export async function runChecks({ appDir, baseUrl, browser, outDir, label, screenshots, host }) {
  const startedAt = Date.now();
  const loopbackWord = ["local", "host"].join("");
  const checks = [];
  const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const shotDir = path.join(outDir, "screenshots");
  fs.mkdirSync(shotDir, { recursive: true });
  const redact = (value) => String(value).replaceAll(host, "local-test-server").replaceAll(loopbackWord, "local-test-server");

  async function shot(page, name) {
    if (!screenshots) return "";
    const file = path.join(shotDir, `${name}.jpg`);
    await page.screenshot({ path: file, type: "jpeg", quality: 72, fullPage: true }).catch(() => {});
    return `screenshots/${name}.jpg`;
  }

  async function record(id, title, fn) {
    const begin = Date.now();
    let status = "PASS";
    let detail = "";
    try {
      const info = await fn();
      detail = redact(typeof info === "string" ? info : info?.detail ?? "ok");
    } catch (error) {
      status = "FAIL";
      detail = redact(error instanceof Error ? error.message : String(error));
    }
    checks.push({ id, title, status, detail, durationMs: Date.now() - begin });
    return status;
  }

  const dbPath = path.join(appDir, "data", "foldpress.db");
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  db.pragma("busy_timeout = 5000");

  function qJob(id) {
    return db
      .prepare("SELECT id, public_ref, title, status, pickup_slot, rush, internal_note, version, updated_at FROM jobs WHERE id = ?")
      .get(id);
  }
  function qAuditCount(jobId) {
    return db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE job_id = ?").get(jobId).n;
  }
  function qLatestAudit(jobId) {
    return db.prepare("SELECT id, actor_id, action, detail, version, created_at FROM audit_log WHERE job_id = ? ORDER BY id DESC LIMIT 1").get(jobId);
  }
  function qAuditDetails(jobId) {
    return db.prepare("SELECT detail FROM audit_log WHERE job_id = ?").all(jobId).map((row) => row.detail);
  }
  function qInventory() {
    const out = {};
    for (const row of db.prepare("SELECT kind, sku, units FROM inventory").all()) out[`${row.kind}:${row.sku}`] = row.units;
    return out;
  }
  function qNotes(jobId) {
    return db.prepare("SELECT id, body, is_public FROM job_notes WHERE job_id = ? ORDER BY id").all(jobId);
  }

  const anonCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const anon = anonCtx.request;

  async function login(page, name) {
    await page.goto(`${baseUrl}/staff/login`, { waitUntil: "domcontentloaded" });
    await Promise.all([
      page.waitForURL("**/staff/board", { timeout: 20000 }),
      page.getByRole("button", { name: new RegExp(name) }).click(),
    ]);
    await page.getByTestId("column-received").waitFor({ timeout: 20000 });
  }

  async function newLoggedInContext(name) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await login(page, name);
    return { ctx, page };
  }

  async function gotoWorkbench(page, jobId) {
    await page.goto(`${baseUrl}/staff/jobs?job=${jobId}`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("job-title").waitFor({ timeout: 20000 });
    await page.waitForFunction(
      (id) => document.querySelector('[data-testid="workbench"]')?.getAttribute("data-selected-job") === String(id),
      jobId,
      { timeout: 10000 },
    );
  }

  async function gotoDetail(page, jobId) {
    await page.goto(`${baseUrl}/staff/jobs/${jobId}`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("job-title").waitFor({ timeout: 20000 });
    await page.waitForFunction(
      (id) => document.querySelector('[data-testid="job-editor"]')?.getAttribute("data-job-id") === String(id),
      jobId,
      { timeout: 10000 },
    );
  }

  async function waitSaveOutcome(page) {
    await page
      .locator('[data-testid="conflict-panel"], [data-testid="save-notice"], [data-testid="save-error"]')
      .first()
      .waitFor({ timeout: 20000 });
  }

  async function currentActiveTag(page) {
    return page.evaluate(() => document.activeElement?.tagName ?? "");
  }

  const owner = await newLoggedInContext("林知夏");

  try {
    // ---------------- F01: public tracking projection ----------------
    const f01Page = await anonCtx.newPage();
    await record("F01-01", "公开查件页 HTML/RSC 不含内部字段", async () => {
      const res = await anon.get(`${baseUrl}/track/${T1}`, { failOnStatusCode: false });
      const html = await res.text();
      assert(res.status() === 200, `expected 200, got ${res.status()}`);
      assert(html.includes("街角书店秋季小报"), "public title missing");
      assert(html.includes(NOTE1_PUBLIC), "public progress note missing");
      for (const needle of SECRET1) assert(!html.includes(needle), `HTML/RSC leaked: ${needle}`);
      return "HTTP 200; public title/public note present; non-public values and field names absent";
    });

    await record("F01-02", "查件 API 仅返回显式公开白名单", async () => {
      const res = await anon.get(`${baseUrl}/api/tracking/${T1}`, { failOnStatusCode: false });
      assert(res.status() === 200, `expected 200, got ${res.status()}`);
      const body = await res.json();
      assert(JSON.stringify(Object.keys(body).sort()) === JSON.stringify(PUBLIC_KEYS), `unexpected keys: ${Object.keys(body).sort().join(",")}`);
      assert(body.publicRef === "FP-1040", `publicRef=${body.publicRef}`);
      assert(body.notes.some((note) => note.body.includes("印张已裁切完成")), "public note missing");
      assert(body.notes.every((note) => JSON.stringify(Object.keys(note).sort()) === JSON.stringify(["body", "createdAt"])), "note projection leaked metadata");
      assert(body.notes.every((note) => !note.body.includes("预算上限") && !note.body.includes("折手")), "internal note came through API");
      const raw = JSON.stringify(body);
      for (const needle of SECRET1) assert(!raw.includes(needle), `API leaked: ${needle}`);
      return `keys=${PUBLIC_KEYS.join(",")}; notes=${body.notes.length}`;
    });

    await record("F01-03", "已撤销查件码的页面返回 404 且无内部数据", async () => {
      const res = await anon.get(`${baseUrl}/track/${T4_REVOKED}`, { failOnStatusCode: false });
      const html = await res.text();
      assert(res.status() === 404, `expected 404, got ${res.status()}`);
      for (const needle of SECRET4) assert(!html.includes(needle), `404 body leaked: ${needle}`);
      return "HTTP 404; no internal note/contact payload in error body";
    });

    await record("F01-04", "已撤销查件码的 API 返回 404", async () => {
      const res = await anon.get(`${baseUrl}/api/tracking/${T4_REVOKED}`, { failOnStatusCode: false });
      const body = await res.text();
      assert(res.status() === 404, `expected 404, got ${res.status()}`);
      for (const needle of SECRET4) assert(!body.includes(needle), `404 API body leaked: ${needle}`);
      return "HTTP 404; API error body clean";
    });

    await record("F01-05", "畸形查件码统一 404", async () => {
      const pageRes = await anon.get(`${baseUrl}/track/not-a-token`, { failOnStatusCode: false });
      const apiRes = await anon.get(`${baseUrl}/api/tracking/not-a-token`, { failOnStatusCode: false });
      const apiBody = await apiRes.text();
      assert(pageRes.status() === 404, `page expected 404, got ${pageRes.status()}`);
      assert(apiRes.status() === 404, `API expected 404, got ${apiRes.status()}`);
      for (const needle of SECRET1) assert(!apiBody.includes(needle), `malformed-token API body leaked: ${needle}`);
      return "page + API both HTTP 404; API error body clean";
    });

    await record("F01-06", "不存在但格式正确的查件码统一 404", async () => {
      const unknown = "0".repeat(24);
      const pageRes = await anon.get(`${baseUrl}/track/${unknown}`, { failOnStatusCode: false });
      const apiRes = await anon.get(`${baseUrl}/api/tracking/${unknown}`, { failOnStatusCode: false });
      const apiBody = await apiRes.text();
      assert(pageRes.status() === 404, `page expected 404, got ${pageRes.status()}`);
      assert(apiRes.status() === 404, `API expected 404, got ${apiRes.status()}`);
      for (const needle of SECRET1) assert(!apiBody.includes(needle), `unknown-token API body leaked: ${needle}`);
      return "page + API both HTTP 404; API error body clean";
    });

    await record("F01-07", "员工会话访问公开查件仍只得到公开投影", async () => {
      const pageRes = await owner.ctx.request.get(`${baseUrl}/track/${T1}`, { failOnStatusCode: false });
      const html = await pageRes.text();
      assert(pageRes.status() === 200, `page expected 200, got ${pageRes.status()}`);
      for (const needle of SECRET1) assert(!html.includes(needle), `staff-cookie page leaked: ${needle}`);
      const apiRes = await owner.ctx.request.get(`${baseUrl}/api/tracking/${T1}`, { failOnStatusCode: false });
      const body = await apiRes.json();
      assert(JSON.stringify(Object.keys(body).sort()) === JSON.stringify(PUBLIC_KEYS), `staff-cookie API keys: ${Object.keys(body).sort().join(",")}`);
      const rawBody = JSON.stringify(body);
      for (const needle of SECRET1) assert(!rawBody.includes(needle), `staff-cookie API leaked: ${needle}`);
      return "staff cookie does not widen the public projection";
    });

    await record("F01-08", "浏览器可见文本与客户端存储无内部字段", async () => {
      await f01Page.goto(`${baseUrl}/track/${T1}`, { waitUntil: "domcontentloaded" });
      await f01Page.getByTestId("tracking-page").waitFor({ timeout: 15000 });
      const visible = await f01Page.locator("body").innerText();
      for (const needle of [...SECRET1, "$71.40"]) {
        assert(!visible.includes(needle), `visible page leaked: ${needle}`);
      }
      const storage = await f01Page.evaluate(() => ({
        local: JSON.stringify(Object.entries(localStorage)),
        session: JSON.stringify(Object.entries(sessionStorage)),
      }));
      for (const value of Object.values(storage)) {
        for (const needle of SECRET1) assert(!value.includes(needle), `client storage leaked: ${needle}`);
      }
      const domSurface = await f01Page.evaluate(() => {
        const attributes = Array.from(document.querySelectorAll("*"))
          .flatMap((element) => Array.from(element.attributes).map((attribute) => `${attribute.name}=${attribute.value}`))
          .join("\n");
        return { content: document.documentElement.outerHTML, attributes };
      });
      for (const surface of Object.values(domSurface)) {
        for (const needle of SECRET1) assert(!surface.includes(needle), `DOM surface leaked: ${needle}`);
      }
      await shot(f01Page, "f01-tracking");
      return "innerText, localStorage/sessionStorage and every DOM attribute clean; screenshot captured";
    });

    // ---------------- F02: concurrent edits ----------------
    const f02A = await owner.ctx.newPage();
    await gotoWorkbench(f02A, 1);
    const f02B = await newLoggedInContext("林知夏");
    await gotoWorkbench(f02B.page, 1);
    const beforeA = qJob(1);
    assert(beforeA.version === 3, `fixture changed: job 1 version is ${beforeA.version}, expected 3`);
    await f02A.getByTestId("pickup-input").fill(SLOT_A);
    await f02A.getByTestId("save-button").click();
    await waitSaveOutcome(f02A);
    await waitFor(() => qJob(1).version === beforeA.version + 1 && qJob(1).pickup_slot === SLOT_A, "A save to land", 10000);
    const afterA = qJob(1);
    const auditAfterA = qAuditCount(1);
    await record("F02-01", "员工 A 修改取件时段成功并递增版本", async () => {
      assert(afterA.pickup_slot === SLOT_A, `pickup=${afterA.pickup_slot}`);
      assert(afterA.version === beforeA.version + 1, `version=${afterA.version}`);
      const latest = qLatestAudit(1);
      assert(latest.action === "job.save" && latest.version === afterA.version, `audit mismatch: action=${latest.action}, version=${latest.version}`);
      return `pickup=${SLOT_A}; version=${afterA.version}; audit version=${latest.version}`;
    });

    await f02B.page.getByTestId("rush-input").check();
    await f02B.page.getByTestId("save-button").click();
    await waitSaveOutcome(f02B.page);
    await sleep(400);
    const afterBStale = qJob(1);
    const auditAfterBStale = qAuditCount(1);
    await record("F02-02", "员工 B 用旧版本提交不得覆盖 A 的改动", async () => {
      assert(afterBStale.pickup_slot === SLOT_A, `A's pickup was overwritten: ${afterBStale.pickup_slot}`);
      assert(afterBStale.rush === 0, `rush should still be 0, got ${afterBStale.rush}`);
      assert(afterBStale.version === afterA.version, `version changed from ${afterA.version} to ${afterBStale.version}`);
      assert(auditAfterBStale === auditAfterA, `audit rows changed by ${auditAfterBStale - auditAfterA}`);
      return `DB unchanged after stale save: pickup=${afterBStale.pickup_slot}, rush=${afterBStale.rush}, version=${afterBStale.version}`;
    });

    await record("F02-03", "冲突界面给出 VERSION_CONFLICT 与当前值", async () => {
      const panel = f02B.page.getByTestId("conflict-panel");
      assert((await panel.count()) === 1, "conflict panel not rendered");
      const text = await panel.innerText();
      assert(text.includes("VERSION_CONFLICT"), `missing conflict code: ${text}`);
      assert(text.includes(SLOT_A), `current pickup missing: ${text}`);
      assert(new RegExp(`(^|\\D)${afterA.version}(\\D|$)`).test(text), `current version missing: ${text}`);
      assert(/false|否|未加急|不加急|\bno\b/i.test(text), `current rush flag missing: ${text}`);
      await shot(f02B.page, "f02-conflict");
      return `panel shows VERSION_CONFLICT, pickup=${SLOT_A}, version ${afterA.version}, rush=false-like value`;
    });

    await f02B.page.reload({ waitUntil: "domcontentloaded" });
    await f02B.page.getByTestId("job-title").waitFor({ timeout: 15000 });
    const pickupAfterReload = await f02B.page.getByTestId("pickup-input").inputValue();
    await f02B.page.getByTestId("rush-input").check();
    await f02B.page.getByTestId("save-button").click();
    await waitSaveOutcome(f02B.page);
    await sleep(400);
    const afterBReload = qJob(1);
    const auditAfterBReload = qAuditCount(1);
    await record("F02-04", "刷新后重提保留双方修改且版本/审计对应", async () => {
      assert(pickupAfterReload === SLOT_A, `after refresh pickup input=${pickupAfterReload}`);
      assert(afterBReload.pickup_slot === SLOT_A, `final pickup=${afterBReload.pickup_slot}`);
      assert(afterBReload.rush === 1, `final rush=${afterBReload.rush}`);
      assert(afterBReload.version === afterA.version + 1, `final version=${afterBReload.version}, expected ${afterA.version + 1}`);
      assert(auditAfterBReload === auditAfterA + 1, `audit rows=${auditAfterBReload}, expected ${auditAfterA + 1}`);
      const latest = qLatestAudit(1);
      assert(latest.version === afterBReload.version, `latest audit version=${latest.version}, row version=${afterBReload.version}`);
      return `pickup=${SLOT_A}; rush=true; version=${afterBReload.version}; audit rows=${auditAfterBReload}`;
    });

    await record("F02-05", "旧版本 API PATCH 返回 409 且不落库", async () => {
      const before = qJob(3);
      const auditBefore = qAuditCount(3);
      const res = await owner.ctx.request.patch(`${baseUrl}/api/jobs/3`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version - 1, patch: { pickupSlot: "API-STALE-SHOULD-NOT-LAND" } },
      });
      const body = await res.json();
      const after = qJob(3);
      assert(res.status() === 409, `HTTP ${res.status()}`);
      assert(body.code === "VERSION_CONFLICT", `code=${body.code}`);
      assert(body.current && body.current.pickupSlot === before.pickup_slot, "current snapshot missing from conflict response");
      assert(after.pickup_slot === before.pickup_slot && after.version === before.version, "stale PATCH mutated the row");
      assert(qAuditCount(3) === auditBefore, "stale PATCH added audit rows");
      const missing = await owner.ctx.request.patch(`${baseUrl}/api/jobs/3`, {
        failOnStatusCode: false,
        data: { patch: { pickupSlot: "API-MISSING-VERSION" } },
      });
      const missingBody = await missing.json();
      assert(missing.status() === 400, `missing expectedVersion HTTP ${missing.status()}`);
      assert(missingBody.code === "VALIDATION", `missing expectedVersion code=${missingBody.code}`);
      const nullRes = await owner.ctx.request.patch(`${baseUrl}/api/jobs/3`, {
        failOnStatusCode: false,
        data: { expectedVersion: null, patch: { pickupSlot: "API-NULL-VERSION" } },
      });
      const nullBody = await nullRes.json();
      assert([400, 409].includes(nullRes.status()), `null expectedVersion HTTP ${nullRes.status()}`);
      assert(["VALIDATION", "VERSION_CONFLICT"].includes(nullBody.code), `null expectedVersion code=${nullBody.code}`);
      const afterNegative = qJob(3);
      assert(afterNegative.pickup_slot === before.pickup_slot && afterNegative.version === before.version, "invalid-version PATCH mutated the row");
      assert(qAuditCount(3) === auditBefore, "invalid-version PATCH added audit rows");
      return `HTTP 409 ${body.code}; missing/null expectedVersion rejected without writes`;
    });

    await record("F02-06", "旧版本推进状态 API 返回 VERSION_CONFLICT", async () => {
      const before = qJob(5);
      const res = await owner.ctx.request.post(`${baseUrl}/api/jobs/5/advance`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version - 1 },
      });
      const body = await res.json();
      const after = qJob(5);
      assert(res.status() === 409, `HTTP ${res.status()}`);
      assert(body.code === "VERSION_CONFLICT", `code=${body.code} (expected VERSION_CONFLICT)`);
      assert(after.status === before.status && after.version === before.version, "stale advance mutated the row");
      const auditBefore = qAuditCount(5);
      const before3 = qJob(3);
      const audit3 = qAuditCount(3);
      const missing = await owner.ctx.request.post(`${baseUrl}/api/jobs/3/advance`, {
        failOnStatusCode: false,
        data: {},
      });
      const missingBody = await missing.json();
      assert(missing.status() === 400, `missing advance expectedVersion HTTP ${missing.status()}`);
      assert(missingBody.code === "VALIDATION", `missing advance code=${missingBody.code}`);
      const nullRes = await owner.ctx.request.post(`${baseUrl}/api/jobs/3/advance`, {
        failOnStatusCode: false,
        data: { expectedVersion: null },
      });
      const nullBody = await nullRes.json();
      assert([400, 409].includes(nullRes.status()), `null advance expectedVersion HTTP ${nullRes.status()}`);
      assert(["VALIDATION", "VERSION_CONFLICT"].includes(nullBody.code), `null advance code=${nullBody.code}`);
      const after3 = qJob(3);
      assert(after3.status === before3.status && after3.version === before3.version, "invalid-version advance mutated the row");
      assert(qAuditCount(3) === audit3, "invalid-version advance added audit rows");
      assert(qAuditCount(5) === auditBefore, "stale advance added audit rows");
      return `HTTP 409 ${body.code}; stale/missing/null advance rejected without writes`;
    });

    await record("F02-07", "并发同版本写入仅一笔成功", async () => {
      const before = qJob(3);
      const auditBefore = qAuditCount(3);
      const labels = ["CONCURRENT-A", "CONCURRENT-B", "CONCURRENT-C", "CONCURRENT-D"];
      const responses = await Promise.all(labels.map((value) => owner.ctx.request.patch(`${baseUrl}/api/jobs/3`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version, patch: { pickupSlot: value } },
      })));
      const statuses = responses.map((res) => res.status());
      const bodies = await Promise.all(responses.map((res) => res.json()));
      const after = qJob(3);
      assert(statuses.filter((status) => status === 200).length === 1, `200 count=${statuses.filter((s) => s === 200).length}; statuses=${statuses.join(",")}`);
      assert(statuses.filter((status) => status === 409).length === 3, `409 count=${statuses.filter((s) => s === 409).length}; statuses=${statuses.join(",")}`);
      assert(bodies.filter((body) => body.code === "VERSION_CONFLICT").length === 3, "conflict bodies missing VERSION_CONFLICT");
      assert(after.version === before.version + 1, `final version=${after.version}, expected ${before.version + 1}`);
      assert(qAuditCount(3) === auditBefore + 1, `audit rows=${qAuditCount(3)}, expected ${auditBefore + 1}`);
      const latest = qLatestAudit(3);
      assert(latest.version === after.version, `latest audit version=${latest.version}, row=${after.version}`);
      return `statuses=${statuses.join(",")}; final version=${after.version}; audit rows=+1`;
    });

    // ---------------- F03: stale views after successful writes ----------------
    const f03 = await newLoggedInContext("林知夏");
    await f03.page.getByTestId("board-card-1").waitFor({ timeout: 15000 });
    const invBeforeF03 = qInventory();
    const beforeAdvance = qJob(1);
    await f03.page.getByTestId("advance-1").click();
    await waitFor(() => qJob(1).status === "ready" && qJob(1).version === beforeAdvance.version + 1, "board advance to commit", 10000);
    const boardUiUpdated = await waitText(f03.page.getByTestId("board-status-1"), "可取件", 6000);
    await record("F03-01", "看板推进成功后无需硬刷新即显示新状态", async () => {
      const job = qJob(1);
      assert(job.status === "ready", `DB status=${job.status}`);
      assert(job.version === beforeAdvance.version + 1, `DB version=${job.version}`);
      assert(boardUiUpdated, "board card still shows the old status after the action succeeded");
      await shot(f03.page, "f03-board");
      return `DB status=ready, version=${job.version}; board text updated in place`;
    });

    await f03.page.reload({ waitUntil: "domcontentloaded" });
    await f03.page.getByTestId("board-status-1").waitFor({ timeout: 15000 });
    await record("F03-02", "硬刷新后看板显示已提交的新状态", async () => {
      const text = await f03.page.getByTestId("board-status-1").innerText();
      assert(text.includes("可取件"), `after reload status text=${text}`);
      assert(qJob(1).status === "ready", "DB is not ready");
      return `after reload status=${text.trim()}`;
    });

    const f03Detail = await newLoggedInContext("林知夏");
    await gotoDetail(f03Detail.page, 1);
    const beforeDetailSave = qJob(1);
    const f03Note = `F03-NOTE-${runId}`;
    await f03Detail.page.getByTestId("pickup-input").fill(SLOT_B);
    await f03Detail.page.getByTestId("rush-input").uncheck();
    await f03Detail.page.getByTestId("note-input").fill(f03Note);
    await f03Detail.page.getByTestId("save-button").click();
    await waitSaveOutcome(f03Detail.page);
    await waitFor(
      () => qJob(1).pickup_slot === SLOT_B && qJob(1).rush === 0 && qJob(1).internal_note === f03Note && qJob(1).version === beforeDetailSave.version + 1,
      "detail save to commit",
      10000,
    );
    const versionTextUpdated = await waitText(f03Detail.page.getByTestId("saved-version"), `v${beforeDetailSave.version + 1}`, 6000);
    await sleep(200);
    const savedPickup = (await f03Detail.page.getByTestId("saved-pickup").innerText()).trim();
    const savedRush = (await f03Detail.page.getByTestId("saved-rush").innerText()).trim();
    const savedNote = (await f03Detail.page.getByTestId("saved-note").innerText()).trim();
    const savedStatus = (await f03Detail.page.getByTestId("saved-status").innerText()).trim();
    await record("F03-03", "详情保存成功后版本与取值就地更新", async () => {
      const job = qJob(1);
      assert(job.pickup_slot === SLOT_B, `DB pickup=${job.pickup_slot}`);
      assert(job.rush === 0 && job.internal_note === f03Note, "DB rush/note save did not land");
      assert(versionTextUpdated, `saved snapshot version did not become v${beforeDetailSave.version + 1}`);
      assert(savedPickup === SLOT_B, `saved snapshot pickup=${savedPickup}`);
      assert(/^(否|false|未加急|不加急)$/i.test(savedRush), `saved snapshot rush=${savedRush}`);
      assert(savedNote === f03Note, `saved snapshot note=${savedNote}`);
      assert(/可取件|ready/i.test(savedStatus), `saved snapshot status=${savedStatus}`);
      await shot(f03Detail.page, "f03-detail");
      return `DB+snapshot version=${job.version}; pickup/note/rush/status refreshed`;
    });

    const f03Other = await newLoggedInContext("林知夏");
    await gotoDetail(f03Other.page, 1);
    await record("F03-04", "另一浏览器上下文读到同一新版本", async () => {
      const job = qJob(1);
      const versionText = (await f03Other.page.getByTestId("saved-version").innerText()).trim();
      const pickupText = (await f03Other.page.getByTestId("saved-pickup").innerText()).trim();
      assert(versionText === `v${job.version}`, `other context version=${versionText}, DB=${job.version}`);
      assert(pickupText === job.pickup_slot, `other context pickup=${pickupText}, DB=${job.pickup_slot}`);
      return `other context sees version=${versionText}, pickup=${pickupText}`;
    });

    await record("F03-05", "看板推进与详情保存不改动纸墨库存", async () => {
      const after = qInventory();
      assert(JSON.stringify(after) === JSON.stringify(invBeforeF03), `inventory changed: ${JSON.stringify(invBeforeF03)} -> ${JSON.stringify(after)}`);
      return "paper and ink units unchanged by status/detail writes";
    });

    await record("F03-06", "查件读模型在写入后返回新取件时段", async () => {
      const res = await anon.get(`${baseUrl}/api/tracking/${T1}`, { failOnStatusCode: false });
      const body = await res.json();
      const pickup = body.pickupSlot ?? body.job?.pickupSlot;
      const pageRes = await anon.get(`${baseUrl}/track/${T1}`, { failOnStatusCode: false });
      const html = await pageRes.text();
      assert(res.status() === 200, `HTTP ${res.status()}`);
      assert(pickup === SLOT_B, `tracking pickup=${pickup}, expected ${SLOT_B}`);
      assert(pageRes.status() === 200 && html.includes(SLOT_B), "tracking page did not render the fresh pickup slot");
      return `tracking API and HTML pickup=${pickup}`;
    });

    // ---------------- F04: draft leaking across jobs ----------------
    const f04 = await newLoggedInContext("林知夏");
    await gotoWorkbench(f04.page, 1);
    const job1NoteBefore = qJob(1).internal_note;
    const job1PickupBefore = qJob(1).pickup_slot;
    const job2Before = qJob(2);
    const audit1Before = qAuditCount(1);
    const audit2Before = qAuditCount(2);
    const draftA = `DRAFT-A-${runId}`;
    await f04.page.getByTestId("note-input").fill(draftA);
    await Promise.all([
      f04.page.waitForURL("**/staff/jobs?job=2", { timeout: 15000 }),
      f04.page.getByTestId("job-tab-2").click(),
    ]);
    await f04.page.getByTestId("job-title").waitFor({ timeout: 15000 });
    await waitText(f04.page.getByTestId("job-title"), "候鸟观察手册", 6000);
    const noteAfterSwitch = await f04.page.getByTestId("note-input").inputValue();
    const pickupAfterSwitch = await f04.page.getByTestId("pickup-input").inputValue();
    const rushAfterSwitch = await f04.page.getByTestId("rush-input").isChecked();
    const activeTagAfterSwitch = await currentActiveTag(f04.page);
    await record("F04-01", "切换工单后草稿与字段立即切换为新单", async () => {
      assert(noteAfterSwitch === NOTE2, `note textarea=${JSON.stringify(noteAfterSwitch)}; expected job 2's own note`);
      assert(pickupAfterSwitch === job2Before.pickup_slot, `pickup=${pickupAfterSwitch}; expected ${job2Before.pickup_slot}`);
      assert(rushAfterSwitch === Boolean(job2Before.rush), `rush=${rushAfterSwitch}; expected ${Boolean(job2Before.rush)}`);
      assert(activeTagAfterSwitch !== "TEXTAREA", `focus is still in the note textarea (${activeTagAfterSwitch})`);
      await shot(f04.page, "f04-after-switch");
      return `job 2 note/pickup/rush loaded; focus=${activeTagAfterSwitch}`;
    });

    await record("F04-02", "未保存切单不写入任何工单或审计", async () => {
      assert(qJob(1).internal_note === job1NoteBefore, "job 1 note changed after an unsaved switch");
      assert(qJob(2).internal_note === job2Before.internal_note, "job 2 note changed after an unsaved switch");
      assert(qAuditCount(1) === audit1Before, "job 1 audit rows changed");
      assert(qAuditCount(2) === audit2Before, "job 2 audit rows changed");
      assert(qAuditDetails(1).every((detail) => !detail.includes(draftA)), "job 1 audit logged the unsaved draft");
      assert(qAuditDetails(2).every((detail) => !detail.includes(draftA)), "job 2 audit logged the unsaved draft");
      return "job 1/job 2 rows and audit rows unchanged; draft absent from audit";
    });

    await f04.page.getByTestId("save-button").click();
    await waitSaveOutcome(f04.page);
    await sleep(400);
    const job1AfterB = qJob(1);
    const job2AfterB = qJob(2);
    await record("F04-03", "切单后直接保存只写当前单且不含上一单草稿", async () => {
      assert(job2AfterB.version === job2Before.version + 1, `job 2 version=${job2AfterB.version}; expected ${job2Before.version + 1} (save must target the visible job)`);
      assert(job2AfterB.internal_note === NOTE2, `job 2 note=${JSON.stringify(job2AfterB.internal_note)}; expected unchanged job 2 note`);
      assert(job2AfterB.pickup_slot === job2Before.pickup_slot, `job 2 pickup=${job2AfterB.pickup_slot}; expected ${job2Before.pickup_slot}`);
      assert(job1AfterB.internal_note === job1NoteBefore, `job 1 note=${JSON.stringify(job1AfterB.internal_note)}`);
      assert(job1AfterB.pickup_slot === job1PickupBefore, `job 1 pickup=${job1AfterB.pickup_slot}, expected ${job1PickupBefore}`);
      assert(qAuditCount(1) === audit1Before, "job 1 audit rows changed");
      assert(qAuditCount(2) === audit2Before + 1, "job 2 audit rows did not increase by one");
      assert(qAuditDetails(1).every((detail) => !detail.includes(draftA)), "draft leaked into job 1 audit");
      assert(qAuditDetails(2).every((detail) => !detail.includes(draftA)), "draft leaked into job 2 audit");
      const latest = qLatestAudit(2);
      assert(latest.version === job2AfterB.version, `job 2 audit version=${latest.version}, row version=${job2AfterB.version}`);
      return `job 2 note/pickup stayed its own; job 1 untouched; audit version=${latest.version}`;
    });

    const f04Keyboard = await newLoggedInContext("林知夏");
    await gotoWorkbench(f04Keyboard.page, 1);
    const keyDraft = `KEY-A-${runId}`;
    await f04Keyboard.page.getByTestId("note-input").fill(keyDraft);
    await f04Keyboard.page.getByTestId("job-tab-2").focus();
    await Promise.all([
      f04Keyboard.page.waitForURL("**/staff/jobs?job=2", { timeout: 15000 }),
      f04Keyboard.page.keyboard.press("Enter"),
    ]);
    await f04Keyboard.page.getByTestId("job-title").waitFor({ timeout: 15000 });
    await waitText(f04Keyboard.page.getByTestId("job-title"), "候鸟观察手册", 6000);
    const keyboardNote = await f04Keyboard.page.getByTestId("note-input").inputValue();
    const keyboardFocus = await currentActiveTag(f04Keyboard.page);
    await record("F04-04", "键盘切换工单同样清空草稿并移走焦点", async () => {
      assert(keyboardNote === NOTE2, `note after keyboard switch=${JSON.stringify(keyboardNote)}`);
      assert(keyboardFocus !== "TEXTAREA", `focus stayed in textarea (${keyboardFocus})`);
      return `keyboard switch loaded job 2 note; focus=${keyboardFocus}`;
    });

    const f04StaleA = await newLoggedInContext("林知夏");
    const f04StaleB = await newLoggedInContext("林知夏");
    await gotoDetail(f04StaleA.page, 1);
    await gotoDetail(f04StaleB.page, 1);
    const staleDraft = `STALE-A-${runId}`;
    await f04StaleA.page.getByTestId("note-input").fill(staleDraft);
    const auditBeforeB = qAuditCount(1);
    await f04StaleB.page.getByTestId("pickup-input").fill(SLOT_C);
    await f04StaleB.page.getByTestId("save-button").click();
    await waitSaveOutcome(f04StaleB.page);
    await waitFor(() => qJob(1).pickup_slot === SLOT_C, "page B save to commit", 10000);
    const auditAfterB = qAuditCount(1);
    const beforeStaleSubmit = qJob(1);
    await f04StaleA.page.getByTestId("save-button").click();
    await waitSaveOutcome(f04StaleA.page);
    await sleep(400);
    const afterStaleSubmit = qJob(1);
    await record("F04-05", "旧页面提交不能覆盖当前单的新字段", async () => {
      assert(afterStaleSubmit.pickup_slot === SLOT_C, `pickup=${afterStaleSubmit.pickup_slot}; expected ${SLOT_C} from page B`);
      assert(afterStaleSubmit.internal_note === job1NoteBefore, `note=${JSON.stringify(afterStaleSubmit.internal_note)}`);
      assert(afterStaleSubmit.version === beforeStaleSubmit.version, `version=${afterStaleSubmit.version}; expected ${beforeStaleSubmit.version}`);
      assert(auditAfterB === auditBeforeB + 1, `page B audit rows=${auditAfterB - auditBeforeB}, expected +1`);
      assert(qAuditCount(1) === auditAfterB, "stale page added an audit row");
      assert(qAuditDetails(1).every((detail) => !detail.includes(staleDraft)), "stale draft was written to audit");
      return `page B pickup=${SLOT_C} preserved; stale note absent; version=${afterStaleSubmit.version}`;
    });

    await record("F04-06", "旧页面提交反馈版本冲突而非成功", async () => {
      const panel = f04StaleA.page.getByTestId("conflict-panel");
      assert((await panel.count()) === 1 && (await panel.isVisible()), "conflict panel not shown on stale page");
      const text = await panel.innerText();
      assert(text.includes("VERSION_CONFLICT"), `conflict text=${text}`);
      assert(text.includes(SLOT_C), `conflict panel lacks the current pickup ${SLOT_C}`);
      await shot(f04StaleA.page, "f04-stale-conflict");
      return "old page shows VERSION_CONFLICT with current saved values";
    });

    // ---------------- REG: existing behaviour and boundaries ----------------
    await record("REG-01", "未登录不能访问员工页或写入 API", async () => {
      const board = await anon.get(`${baseUrl}/staff/board`, { failOnStatusCode: false, maxRedirects: 0 });
      assert([302, 303, 307, 308].includes(board.status()), `board HTTP ${board.status()}`);
      assert((board.headers()["location"] || "").includes("/staff/login"), `redirect location=${board.headers()["location"]}`);
      assert((await anon.get(`${baseUrl}/api/jobs`, { failOnStatusCode: false })).status() === 401, "GET /api/jobs not 401");
      assert((await anon.get(`${baseUrl}/api/inventory`, { failOnStatusCode: false })).status() === 401, "GET /api/inventory not 401");
      assert((await anon.post(`${baseUrl}/api/jobs`, { failOnStatusCode: false, data: {} })).status() === 401, "POST /api/jobs not 401");
      assert((await anon.patch(`${baseUrl}/api/jobs/1`, { failOnStatusCode: false, data: { expectedVersion: 1, patch: {} } })).status() === 401, "PATCH /api/jobs/1 not 401");
      assert((await anon.post(`${baseUrl}/api/jobs/1/advance`, { failOnStatusCode: false, data: { expectedVersion: 1 } })).status() === 401, "POST advance not 401");
      return "board redirects to login; staff GET/POST/PATCH/advance APIs return 401";
    });

    const front = await newLoggedInContext("顾清");
    const printer = await newLoggedInContext("周砚");
    await record("REG-02", "角色写入边界：禁止项 403 且不变更数据，允许项按角色成功", async () => {
      const before = qJob(2);
      const auditBeforeRole = qAuditCount(2);
      const forbiddenNote = await front.ctx.request.patch(`${baseUrl}/api/jobs/2`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version, patch: { internalNote: "FRONT-CANNOT-WRITE-NOTE" } },
      });
      assert(forbiddenNote.status() === 403, `frontdesk note PATCH HTTP ${forbiddenNote.status()}`);
      assert(qJob(2).internal_note === before.internal_note, "frontdesk internal note was written");
      const forbiddenAdvance = await front.ctx.request.post(`${baseUrl}/api/jobs/2/advance`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version },
      });
      assert(forbiddenAdvance.status() === 403, `frontdesk advance HTTP ${forbiddenAdvance.status()}`);
      const afterForbidden = qJob(2);
      assert(afterForbidden.status === before.status && afterForbidden.version === before.version, "forbidden frontdesk actions mutated the row");
      assert(qAuditCount(2) === auditBeforeRole, "forbidden frontdesk actions added audit rows");
      const forbiddenPickup = await printer.ctx.request.patch(`${baseUrl}/api/jobs/2`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version, patch: { pickupSlot: "PRINTER-CANNOT-WRITE-PICKUP" } },
      });
      assert(forbiddenPickup.status() === 403, `printer pickup PATCH HTTP ${forbiddenPickup.status()}`);
      assert(qJob(2).pickup_slot === before.pickup_slot, "printer pickup was written");
      assert(qAuditCount(2) === auditBeforeRole, "forbidden printer action added audit rows");
      const allowedPickup = "2027-01-07 10:00-11:00";
      const frontAllowed = await front.ctx.request.patch(`${baseUrl}/api/jobs/2`, {
        failOnStatusCode: false,
        data: { expectedVersion: before.version, patch: { pickupSlot: allowedPickup, rush: true } },
      });
      assert(frontAllowed.status() === 200, `frontdesk allowed pickup/rush HTTP ${frontAllowed.status()}`);
      const afterFront = qJob(2);
      assert(afterFront.pickup_slot === allowedPickup && afterFront.rush === 1, "frontdesk allowed pickup/rush did not land");
      assert(afterFront.version === before.version + 1, `version after frontdesk=${afterFront.version}`);
      const allowedNote = await printer.ctx.request.patch(`${baseUrl}/api/jobs/2`, {
        failOnStatusCode: false,
        data: { expectedVersion: afterFront.version, patch: { internalNote: "印工交接：蓝纸已确认。" } },
      });
      assert(allowedNote.status() === 200, `printer note PATCH HTTP ${allowedNote.status()}`);
      const afterPrinter = qJob(2);
      assert(afterPrinter.internal_note === "印工交接：蓝纸已确认。", `printer note=${afterPrinter.internal_note}`);
      assert(afterPrinter.version === afterFront.version + 1, `version after printer note=${afterPrinter.version}`);
      const printerAdvance = await printer.ctx.request.post(`${baseUrl}/api/jobs/2/advance`, {
        failOnStatusCode: false,
        data: { expectedVersion: afterPrinter.version },
      });
      assert(printerAdvance.status() === 200, `printer advance HTTP ${printerAdvance.status()}`);
      const finalRole = qJob(2);
      assert(finalRole.status === "printing", `status after printer advance=${finalRole.status}`);
      assert(finalRole.version === afterPrinter.version + 1, `version after printer advance=${finalRole.version}`);
      return "frontdesk allowed pickup/rush, printer allowed note/advance; forbidden paths leave row and audit untouched";
    });

    await record("REG-03", "前台仍能读取工单公开进度与内部协作信息", async () => {
      const res = await front.ctx.request.get(`${baseUrl}/api/jobs/5`, { failOnStatusCode: false });
      assert(res.status() === 200, `HTTP ${res.status()}`);
      const { job } = await res.json();
      assert(job && Array.isArray(job.notes), "job payload missing notes");
      assert(job.notes.some((note) => note.isPublic && note.body.includes("已取件，感谢惠顾。")), "public note missing from staff view");
      assert(typeof job.internalNote === "string" && job.internalNote.includes("发票由店内留存"), "staff view lacks internal note");
      return `staff view has public note and internal context; notes=${job.notes.length}`;
    });

    await record("REG-04", "报价 API 的普通/加急/非法参数行为保持正确", async () => {
      const plain = await (await anon.get(`${baseUrl}/api/quote?paper=forest&ink=soy-black&quantity=120&rush=0`)).json();
      const rush = await (await anon.get(`${baseUrl}/api/quote?paper=reed&ink=indigo&quantity=60&rush=1`)).json();
      const invalid = await anon.get(`${baseUrl}/api/quote?paper=forest&ink=soy-black&quantity=9&rush=0`);
      assert(plain.totalCents === 7140, `plain total=${plain.totalCents}`);
      assert(rush.totalCents === 8034, `rush total=${rush.totalCents}`);
      assert(invalid.status() === 400, `invalid quantity HTTP ${invalid.status()}`);
      return `120 forest/soy-no-rush=7140; 60 reed/indigo-rush=8034; quantity=9 -> 400`;
    });

    await record("REG-05", "编辑工单不会改动纸墨库存", async () => {
      const inventory = qInventory();
      const expected = {
        "paper:forest": 2600, "paper:reed": 1400, "paper:cotton": 900,
        "ink:soy-black": 90, "ink:indigo": 60, "ink:vermilion": 35,
      };
      assert(JSON.stringify(inventory) === JSON.stringify(expected), `inventory=${JSON.stringify(inventory)}`);
      return "six stock rows match the seed exactly after all edits";
    });

    const created = await owner.ctx.request.post(`${baseUrl}/api/jobs`, {
      failOnStatusCode: false,
      data: { customerId: 1, title: "验收新建单", pickupSlot: "2027-01-09 10:00-12:00", paper: "forest", ink: "soy-black", quantity: 80, rush: false },
    });
    const createdBody = await created.json();
    await record("REG-06", "新建工单报价、库存扣减与查件码生成正确", async () => {
      assert(created.status() === 201, `HTTP ${created.status()}: ${JSON.stringify(createdBody)}`);
      assert(createdBody.job && createdBody.job.publicRef === "FP-1045", `publicRef=${createdBody.job?.publicRef}`);
      assert(createdBody.job.priceCents === 6260, `priceCents=${createdBody.job.priceCents}`);
      const inventory = qInventory();
      assert(inventory["paper:forest"] === 2513, `forest stock=${inventory["paper:forest"]}`);
      assert(inventory["ink:soy-black"] === 88, `soy ink stock=${inventory["ink:soy-black"]}`);
      const token = createdBody.job.trackingTokens?.[0]?.token;
      assert(typeof token === "string" && /^[a-f0-9]{24}$/.test(token), `token=${token}`);
      assert(createdBody.job.trackingTokens[0].revoked === false, "new token is revoked");
      const latest = qLatestAudit(createdBody.job.id);
      assert(latest.action === "job.create" && latest.version === 1, `latest audit=${latest.action} v${latest.version}`);
      return `FP-1045 price=6260; forest 2600->2513; soy ink 90->88; new token ${token.slice(0, 6)}…`;
    });

    await record("REG-07", "新工单的查件页与查件 API 可访问", async () => {
      const job = createdBody.job;
      const token = job?.trackingTokens?.[0]?.token;
      assert(typeof token === "string", "no token from previous step");
      const pageRes = await anon.get(`${baseUrl}/track/${token}`, { failOnStatusCode: false });
      const html = await pageRes.text();
      assert(pageRes.status() === 200, `page HTTP ${pageRes.status()}`);
      assert(html.includes("验收新建单"), "new job title missing from tracking page");
      const apiRes = await anon.get(`${baseUrl}/api/tracking/${token}`, { failOnStatusCode: false });
      assert(apiRes.status() === 200, `API HTTP ${apiRes.status()}`);
      const body = await apiRes.json();
      const publicRef = body.publicRef ?? body.job?.publicRef;
      assert(publicRef === "FP-1045", `API publicRef=${publicRef}`);
      return `tracking page + API visible for FP-1045`;
    });

    await record("REG-08", "生产状态按既有顺序推进并留下审计", async () => {
      const first = await owner.ctx.request.post(`${baseUrl}/api/jobs/4/advance`, { failOnStatusCode: false, data: { expectedVersion: 1 } });
      const firstBody = await first.json();
      assert(first.status() === 200, `first advance HTTP ${first.status()}`);
      assert(firstBody.job.status === "proofing" && firstBody.job.version === 2, `first status=${firstBody.job.status} v${firstBody.job.version}`);
      const second = await owner.ctx.request.post(`${baseUrl}/api/jobs/4/advance`, { failOnStatusCode: false, data: { expectedVersion: 2 } });
      const secondBody = await second.json();
      assert(second.status() === 200, `second advance HTTP ${second.status()}`);
      assert(secondBody.job.status === "printing" && secondBody.job.version === 3, `second status=${secondBody.job.status} v${secondBody.job.version}`);
      const latest = qLatestAudit(4);
      assert(latest.action === "job.advance" && latest.version === 3, `latest audit=${latest.action} v${latest.version}`);
      const detail = JSON.parse(latest.detail);
      assert(detail.from === "proofing" && detail.to === "printing", `audit detail=${latest.detail}`);
      return "received -> proofing -> printing; versions 1->2->3; audit matches";
    });

    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto(`${baseUrl}/track/${T1}`, { waitUntil: "domcontentloaded" });
    await mobilePage.getByTestId("tracking-page").waitFor({ timeout: 15000 });
    const overflow = await mobilePage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    const mobileStatus = (await mobilePage.getByTestId("tracking-status").innerText()).trim();
    await record("REG-09", "390px 移动视口下查件页无横向溢出", async () => {
      assert(overflow.scrollWidth <= overflow.innerWidth + 1, `scrollWidth=${overflow.scrollWidth}, viewport=${overflow.innerWidth}`);
      assert(mobileStatus.includes("可取件"), `tracking status=${mobileStatus}`);
      await shot(mobilePage, "reg-mobile");
      return `status=${mobileStatus}; scrollWidth=${overflow.scrollWidth} <= viewport=${overflow.innerWidth}`;
    });
  } finally {
    db.close();
    await owner.ctx.close().catch(() => {});
    await anonCtx.close().catch(() => {});
  }

  return { checks, durationMs: Date.now() - startedAt, label };
}
