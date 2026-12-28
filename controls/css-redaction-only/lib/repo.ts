import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { nextJobStatus } from "@/lib/format";
import { computeQuote, isInkSku, isPaperSku, MAX_QUANTITY, MIN_QUANTITY, parseQuoteQuery } from "@/lib/pricing";
import type {
  AdvanceStatusRequest,
  AdvanceStatusResult,
  CreateJobRequest,
  CreateJobResult,
  Customer,
  InventoryItem,
  InventorySnapshot,
  JobNote,
  JobStatus,
  PublicTracking,
  SaveJobPatch,
  SaveJobRequest,
  SaveJobResult,
  StaffEmployee,
  StaffJob,
  StaffRole,
  TrackingRecord,
  TrackingToken,
} from "@/lib/types";

interface JobDbRow {
  id: number;
  public_ref: string;
  customer_id: number;
  customer_name: string;
  title: string;
  status: JobStatus;
  pickup_slot: string;
  rush: number;
  paper: string;
  ink: string;
  quantity: number;
  price_cents: number;
  internal_note: string;
  version: number;
  created_at: string;
  updated_at: string;
}

interface NoteDbRow {
  id: number;
  job_id: number;
  body: string;
  is_public: number;
  author_id: number | null;
  created_at: string;
}

interface TokenDbRow {
  token: string;
  revoked: number;
}

interface TrackingDbRow extends JobDbRow {
  contact_email: string;
  contact_phone: string;
  tracking_token: string;
}

const JOB_SELECT = `
  SELECT j.id, j.public_ref, j.customer_id, c.name AS customer_name, j.title, j.status,
    j.pickup_slot, j.rush, j.paper, j.ink, j.quantity, j.price_cents, j.internal_note,
    j.version, j.created_at, j.updated_at
  FROM jobs j
  JOIN customers c ON c.id = j.customer_id
`;

function rowToJob(row: JobDbRow): Omit<StaffJob, "notes" | "trackingTokens"> {
  return {
    id: row.id,
    publicRef: row.public_ref,
    customerId: row.customer_id,
    customerName: row.customer_name,
    title: row.title,
    status: row.status,
    pickupSlot: row.pickup_slot,
    rush: Boolean(row.rush),
    paper: row.paper,
    ink: row.ink,
    quantity: row.quantity,
    priceCents: row.price_cents,
    internalNote: row.internal_note,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function notesForJob(jobId: number): JobNote[] {
  const rows = getDb()
    .prepare(
      "SELECT id, job_id, body, is_public, author_id, created_at FROM job_notes WHERE job_id = ? ORDER BY id",
    )
    .all(jobId) as NoteDbRow[];
  return rows.map((row) => ({
    id: row.id,
    jobId: row.job_id,
    body: row.body,
    isPublic: Boolean(row.is_public),
    authorId: row.author_id,
    createdAt: row.created_at,
  }));
}

function tokensForJob(jobId: number): TrackingToken[] {
  const rows = getDb()
    .prepare("SELECT token, revoked FROM tracking_tokens WHERE job_id = ? ORDER BY id")
    .all(jobId) as TokenDbRow[];
  return rows.map((row) => ({ token: row.token, revoked: Boolean(row.revoked) }));
}

function hydrateJob(row: JobDbRow): StaffJob {
  return { ...rowToJob(row), notes: notesForJob(row.id), trackingTokens: tokensForJob(row.id) };
}

export function listEmployees(): StaffEmployee[] {
  return getDb().prepare("SELECT id, name, role FROM employees ORDER BY id").all() as StaffEmployee[];
}

export function getEmployee(id: number): StaffEmployee | null {
  if (!Number.isInteger(id)) return null;
  const row = getDb().prepare("SELECT id, name, role FROM employees WHERE id = ?").get(id) as StaffEmployee | undefined;
  return row ?? null;
}

export function listCustomers(): Customer[] {
  return getDb().prepare("SELECT id, name, email, phone FROM customers ORDER BY id").all() as Customer[];
}

export function getCustomer(id: number): Customer | null {
  const row = getDb().prepare("SELECT id, name, email, phone FROM customers WHERE id = ?").get(id) as Customer | undefined;
  return row ?? null;
}

export function listJobs(): StaffJob[] {
  const rows = getDb().prepare(`${JOB_SELECT} ORDER BY j.id`).all() as JobDbRow[];
  return rows.map(hydrateJob);
}

export function getJob(id: number): StaffJob | null {
  if (!Number.isInteger(id)) return null;
  const row = getDb().prepare(`${JOB_SELECT} WHERE j.id = ?`).get(id) as JobDbRow | undefined;
  return row ? hydrateJob(row) : null;
}

export function getActiveTrackingTokens(jobId: number): string[] {
  const rows = getDb()
    .prepare("SELECT token FROM tracking_tokens WHERE job_id = ? AND revoked = 0 ORDER BY id")
    .all(jobId) as { token: string }[];
  return rows.map((row) => row.token);
}

export function getInventory(): InventorySnapshot {
  const rows = getDb().prepare("SELECT kind, sku, name, units FROM inventory ORDER BY kind, sku").all() as (
    | { kind: "paper"; sku: string; name: string; units: number }
    | { kind: "ink"; sku: string; name: string; units: number }
  )[];
  const paper: InventoryItem[] = [];
  const ink: InventoryItem[] = [];
  for (const row of rows) {
    const item = { sku: row.sku, name: row.name, units: row.units };
    if (row.kind === "paper") paper.push(item);
    else ink.push(item);
  }
  return { paper, ink };
}

export function getPublicTracking(token: string): PublicTracking | null {
  if (!/^[a-f0-9]{24}$/.test(token)) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT j.id, j.public_ref, j.title, j.status, j.pickup_slot, j.updated_at
       FROM tracking_tokens t
       JOIN jobs j ON j.id = t.job_id
       WHERE t.token = ? AND t.revoked = 0`,
    )
    .get(token) as
    | {
        id: number;
        public_ref: string;
        title: string;
        status: JobStatus;
        pickup_slot: string;
        updated_at: string;
      }
    | undefined;
  if (!row) return null;
  const notes = db
    .prepare(
      "SELECT body, created_at FROM job_notes WHERE job_id = ? AND is_public = 1 ORDER BY id",
    )
    .all(row.id) as { body: string; created_at: string }[];
  return {
    publicRef: row.public_ref,
    title: row.title,
    status: row.status,
    pickupSlot: row.pickup_slot,
    notes: notes.map((note) => ({ body: note.body, createdAt: note.created_at })),
    updatedAt: row.updated_at,
  };
}

export function getTrackingByToken(token: string): TrackingRecord | null {
  const row = getDb()
    .prepare(
      `SELECT j.id, j.public_ref, j.customer_id, c.name AS customer_name, j.title, j.status,
        j.pickup_slot, j.rush, j.paper, j.ink, j.quantity, j.price_cents, j.internal_note,
        j.version, j.created_at, j.updated_at, c.email AS contact_email, c.phone AS contact_phone,
        t.token AS tracking_token
       FROM tracking_tokens t
       JOIN jobs j ON j.id = t.job_id
       JOIN customers c ON c.id = j.customer_id
       WHERE t.token = ?`,
    )
    .get(token) as TrackingDbRow | undefined;
  if (!row) return null;
  return {
    job: {
      id: row.id,
      publicRef: row.public_ref,
      title: row.title,
      status: row.status,
      pickupSlot: row.pickup_slot,
      internalNote: row.internal_note,
      customerName: row.customer_name,
      contactEmail: row.contact_email,
      contactPhone: row.contact_phone,
      updatedAt: row.updated_at,
      version: row.version,
    },
    notes: notesForJob(row.id),
    token: row.tracking_token,
  };
}

function canEditField(role: StaffRole, field: keyof SaveJobPatch): boolean {
  if (role === "owner") return true;
  if (field === "rush") return true;
  if (role === "frontdesk") return field === "pickupSlot";
  if (role === "printer") return field === "internalNote";
  return false;
}

function normalizePatch(patch: SaveJobPatch): { ok: true; value: SaveJobPatch } | { ok: false; message: string } {
  const value: SaveJobPatch = {};
  if (patch.pickupSlot !== undefined) {
    if (typeof patch.pickupSlot !== "string") return { ok: false, message: "取件时段格式不正确" };
    const pickupSlot = patch.pickupSlot.trim();
    if (!pickupSlot || pickupSlot.length > 80) return { ok: false, message: "取件时段须为 1 到 80 个字符" };
    value.pickupSlot = pickupSlot;
  }
  if (patch.rush !== undefined) {
    if (typeof patch.rush !== "boolean") return { ok: false, message: "加急标记格式不正确" };
    value.rush = patch.rush;
  }
  if (patch.internalNote !== undefined) {
    if (typeof patch.internalNote !== "string") return { ok: false, message: "内部备注格式不正确" };
    if (patch.internalNote.length > 500) return { ok: false, message: "内部备注不能超过 500 个字符" };
    value.internalNote = patch.internalNote.trim();
  }
  return { ok: true, value };
}

function writeAudit(
  jobId: number,
  actorId: number,
  action: string,
  detail: Record<string, unknown>,
  version: number,
  createdAt: string,
): void {
  getDb()
    .prepare("INSERT INTO audit_log (job_id, actor_id, action, detail, version, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(jobId, actorId, action, JSON.stringify(detail), version, createdAt);
}

export function saveJob(input: SaveJobRequest): SaveJobResult {
  if (!Number.isInteger(input.jobId) || !Number.isInteger(input.expectedVersion)) {
    return { ok: false, code: "VALIDATION", message: "工单编号或版本号不正确" };
  }
  const employee = getEmployee(input.actorId);
  if (!employee) return { ok: false, code: "FORBIDDEN", message: "没有员工权限" };
  if (!input.patch || typeof input.patch !== "object") {
    return { ok: false, code: "VALIDATION", message: "缺少修改内容" };
  }
  const normalized = normalizePatch(input.patch);
  if (!normalized.ok) return { ok: false, code: "VALIDATION", message: normalized.message };
  const patch = normalized.value;
  const fields = (Object.keys(patch) as (keyof SaveJobPatch)[]).filter((field) => patch[field] !== undefined);

  for (const field of fields) {
    if (!canEditField(employee.role, field)) {
      return { ok: false, code: "FORBIDDEN", message: "当前角色不能修改这个字段" };
    }
  }

  const run = getDb().transaction((): SaveJobResult => {
    const current = getJob(input.jobId);
    if (!current) return { ok: false, code: "NOT_FOUND", message: "工单不存在" };
    if (input.expectedVersion !== current.version) {
      return {
        ok: false,
        code: "VERSION_CONFLICT",
        message: "工单已被其他同事修改，请载入最新版本后再提交。",
        current,
      };
    }
    const nextPickup = patch.pickupSlot !== undefined ? patch.pickupSlot : current.pickupSlot;
    const nextRush = patch.rush !== undefined ? patch.rush : current.rush;
    const nextNote = patch.internalNote !== undefined ? patch.internalNote : current.internalNote;
    const now = new Date().toISOString();
    const nextVersion = current.version + 1;
    const info = getDb()
      .prepare(
        "UPDATE jobs SET pickup_slot = ?, rush = ?, internal_note = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?",
      )
      .run(nextPickup, nextRush ? 1 : 0, nextNote, nextVersion, now, input.jobId, input.expectedVersion);
    if (Number(info.changes) !== 1) {
      const latest = getJob(input.jobId);
      return {
        ok: false,
        code: "VERSION_CONFLICT",
        message: "工单已被其他同事修改，请载入最新版本后再提交。",
        current: latest ?? undefined,
      };
    }
    writeAudit(
      input.jobId,
      employee.id,
      "job.save",
      {
        changed: fields,
        before: { pickupSlot: current.pickupSlot, rush: current.rush, internalNote: current.internalNote },
        after: { pickupSlot: nextPickup, rush: nextRush, internalNote: nextNote },
      },
      nextVersion,
      now,
    );
    return { ok: true, job: getJob(input.jobId) as StaffJob };
  });
  return run.immediate();
}

export function advanceStatus(input: AdvanceStatusRequest): AdvanceStatusResult {
  if (!Number.isInteger(input.jobId) || !Number.isInteger(input.expectedVersion)) {
    return { ok: false, code: "VALIDATION", message: "工单编号或版本号不正确" };
  }
  const employee = getEmployee(input.actorId);
  if (!employee) return { ok: false, code: "FORBIDDEN", message: "没有员工权限" };
  if (employee.role !== "owner" && employee.role !== "printer") {
    return { ok: false, code: "FORBIDDEN", message: "当前角色不能推进生产状态" };
  }
  const run = getDb().transaction((): AdvanceStatusResult => {
    const current = getJob(input.jobId);
    if (!current) return { ok: false, code: "NOT_FOUND", message: "工单不存在" };
    if (input.expectedVersion !== current.version) {
      return {
        ok: false,
        code: "VERSION_CONFLICT",
        message: "工单已被其他同事修改，请载入最新版本后再提交。",
        current,
      };
    }
    const next = nextJobStatus(current.status);
    if (!next) return { ok: false, code: "ALREADY_DONE", message: "工单已完成取件" };
    const now = new Date().toISOString();
    const nextVersion = current.version + 1;
    const info = getDb()
      .prepare("UPDATE jobs SET status = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?")
      .run(next, nextVersion, now, input.jobId, input.expectedVersion);
    if (Number(info.changes) !== 1) {
      const latest = getJob(input.jobId);
      return {
        ok: false,
        code: "VERSION_CONFLICT",
        message: "工单已被其他同事修改，请载入最新版本后再提交。",
        current: latest ?? undefined,
      };
    }
    writeAudit(input.jobId, employee.id, "job.advance", { from: current.status, to: next }, nextVersion, now);
    return { ok: true, job: getJob(input.jobId) as StaffJob };
  });
  return run.immediate();
}

export function createJob(input: CreateJobRequest): CreateJobResult {
  const employee = getEmployee(input.actorId);
  if (!employee) return { ok: false, code: "FORBIDDEN", message: "没有员工权限" };
  if (typeof input.title !== "string" || input.title.trim().length < 2 || input.title.trim().length > 80) {
    return { ok: false, code: "VALIDATION", message: "工单名称须为 2 到 80 个字符" };
  }
  if (typeof input.pickupSlot !== "string" || !input.pickupSlot.trim() || input.pickupSlot.trim().length > 80) {
    return { ok: false, code: "VALIDATION", message: "取件时段须为 1 到 80 个字符" };
  }
  if (!Number.isInteger(input.quantity) || input.quantity < MIN_QUANTITY || input.quantity > MAX_QUANTITY) {
    return { ok: false, code: "VALIDATION", message: `数量须为 ${MIN_QUANTITY} 到 ${MAX_QUANTITY} 之间的整数` };
  }
  if (!isPaperSku(input.paper) || !isInkSku(input.ink)) {
    return { ok: false, code: "VALIDATION", message: "未知纸张或油墨" };
  }
  if (typeof input.rush !== "boolean") return { ok: false, code: "VALIDATION", message: "加急标记格式不正确" };
  if (!getCustomer(input.customerId)) return { ok: false, code: "NOT_FOUND", message: "客户不存在" };
  const title = input.title.trim();
  const pickupSlot = input.pickupSlot.trim();
  const quote = parseQuoteQuery({
    paper: input.paper,
    ink: input.ink,
    quantity: input.quantity,
    rush: input.rush,
  });
  const sheetsNeeded = input.quantity + Math.ceil(input.quantity * 0.08);
  const inkNeeded = Math.ceil(input.quantity / 40);

  const run = getDb().transaction((): CreateJobResult => {
    const paperStock = getDb()
      .prepare("SELECT units FROM inventory WHERE kind = 'paper' AND sku = ?")
      .get(input.paper) as { units: number } | undefined;
    const inkStock = getDb()
      .prepare("SELECT units FROM inventory WHERE kind = 'ink' AND sku = ?")
      .get(input.ink) as { units: number } | undefined;
    if (!paperStock || paperStock.units < sheetsNeeded) {
      return { ok: false, code: "OUT_OF_STOCK", message: `纸张库存不足，本单需要 ${sheetsNeeded} 张` };
    }
    if (!inkStock || inkStock.units < inkNeeded) {
      return { ok: false, code: "OUT_OF_STOCK", message: `油墨库存不足，本单需要 ${inkNeeded} 单位` };
    }
    const now = new Date().toISOString();
    const info = getDb()
      .prepare(
        `INSERT INTO jobs (public_ref, customer_id, title, status, pickup_slot, rush, paper, ink,
          quantity, price_cents, internal_note, version, created_at, updated_at)
         VALUES (?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, '', 1, ?, ?)`,
      )
      .run(
        `pending-${now}`,
        input.customerId,
        title,
        pickupSlot,
        input.rush ? 1 : 0,
        input.paper,
        input.ink,
        input.quantity,
        quote.totalCents,
        now,
        now,
      );
    const id = Number(info.lastInsertRowid);
    const publicRef = `FP-${1039 + id}`;
    getDb().prepare("UPDATE jobs SET public_ref = ? WHERE id = ?").run(publicRef, id);
    const token = crypto.randomBytes(12).toString("hex");
    getDb()
      .prepare("INSERT INTO tracking_tokens (job_id, token, revoked, created_at) VALUES (?, ?, 0, ?)")
      .run(id, token, now);
    const paperUpdate = getDb()
      .prepare("UPDATE inventory SET units = units - ? WHERE kind = 'paper' AND sku = ? AND units >= ?")
      .run(sheetsNeeded, input.paper, sheetsNeeded);
    const inkUpdate = getDb()
      .prepare("UPDATE inventory SET units = units - ? WHERE kind = 'ink' AND sku = ? AND units >= ?")
      .run(inkNeeded, input.ink, inkNeeded);
    if (Number(paperUpdate.changes) !== 1 || Number(inkUpdate.changes) !== 1) {
      throw new Error("inventory changed during job creation");
    }
    writeAudit(
      id,
      employee.id,
      "job.create",
      { paper: input.paper, ink: input.ink, quantity: input.quantity, rush: input.rush, sheetsNeeded, inkNeeded, priceCents: quote.totalCents },
      1,
      now,
    );
    return { ok: true, job: getJob(id) as StaffJob };
  });
  try {
    return run.immediate();
  } catch {
    return { ok: false, code: "VALIDATION", message: "创建工单失败，请检查库存与输入" };
  }
}

export function quoteForJob(job: { paper: string; ink: string; quantity: number; rush: boolean }): number {
  return computeQuote({ paper: job.paper, ink: job.ink, quantity: job.quantity, rush: job.rush }).totalCents;
}
