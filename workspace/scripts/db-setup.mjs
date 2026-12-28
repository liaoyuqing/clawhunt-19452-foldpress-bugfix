import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = process.env.FOLDPRESS_DB_PATH
  ? path.resolve(process.env.FOLDPRESS_DB_PATH)
  : path.join(root, "data", "foldpress.db");
const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
const seed = JSON.parse(fs.readFileSync(path.join(root, "data", "seed.json"), "utf8"));

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
for (const suffix of ["", "-wal", "-shm"]) {
  const file = dbPath + suffix;
  if (fs.existsSync(file)) fs.rmSync(file);
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(schema);

const insertEmployee = db.prepare("INSERT INTO employees (id, name, role) VALUES (?, ?, ?)");
const insertCustomer = db.prepare("INSERT INTO customers (id, name, email, phone) VALUES (?, ?, ?, ?)");
const insertJob = db.prepare(`
  INSERT INTO jobs (id, public_ref, customer_id, title, status, pickup_slot, rush, paper, ink,
    quantity, price_cents, internal_note, version, created_at, updated_at)
  VALUES (@id, @public_ref, @customer_id, @title, @status, @pickup_slot, @rush, @paper, @ink,
    @quantity, @price_cents, @internal_note, @version, @created_at, @updated_at)
`);
const insertNote = db.prepare(`
  INSERT INTO job_notes (id, job_id, body, is_public, author_id, created_at)
  VALUES (@id, @job_id, @body, @is_public, @author_id, @created_at)
`);
const insertToken = db.prepare(`
  INSERT INTO tracking_tokens (id, job_id, token, revoked, created_at)
  VALUES (@id, @job_id, @token, @revoked, @created_at)
`);
const insertInventory = db.prepare("INSERT INTO inventory (kind, sku, name, units) VALUES (?, ?, ?, ?)");
const insertAudit = db.prepare(`
  INSERT INTO audit_log (id, job_id, actor_id, action, detail, version, created_at)
  VALUES (@id, @job_id, @actor_id, @action, @detail, @version, @created_at)
`);

const seedAll = db.transaction(() => {
  for (const row of seed.employees) insertEmployee.run(row.id, row.name, row.role);
  for (const row of seed.customers) insertCustomer.run(row.id, row.name, row.email, row.phone);
  for (const row of seed.jobs) insertJob.run(row);
  for (const row of seed.job_notes) insertNote.run(row);
  for (const row of seed.tracking_tokens) insertToken.run(row);
  for (const row of seed.inventory) insertInventory.run(row.kind, row.sku, row.name, row.units);
  for (const row of seed.audit_log) insertAudit.run(row);
});
seedAll();

const counts = {};
for (const table of ["employees", "customers", "jobs", "job_notes", "tracking_tokens", "inventory", "audit_log"]) {
  counts[table] = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
}
console.log(`FOLDPRESS database ready: ${dbPath}`);
console.log(JSON.stringify(counts));
db.close();
