import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

type Db = Database.Database;

const holder = globalThis as unknown as { __foldpressDbs?: Map<string, Db> };

export function resolveDbPath(): string {
  const configured = process.env.FOLDPRESS_DB_PATH;
  return configured ? path.resolve(configured) : path.join(process.cwd(), "data", "foldpress.db");
}

export function getDb(): Db {
  const dbPath = resolveDbPath();
  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLite database not found at ${dbPath}. Run npm run db:setup first.`);
  }
  holder.__foldpressDbs ??= new Map<string, Db>();
  const cached = holder.__foldpressDbs.get(dbPath);
  if (cached && cached.open) return cached;
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  holder.__foldpressDbs.set(dbPath, db);
  return db;
}
