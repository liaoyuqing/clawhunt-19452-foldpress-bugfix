PRAGMA foreign_keys = ON;

CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'printer', 'frontdesk'))
);

CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL
);

CREATE TABLE jobs (
  id INTEGER PRIMARY KEY,
  public_ref TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('received', 'proofing', 'printing', 'ready', 'picked_up')),
  pickup_slot TEXT NOT NULL,
  rush INTEGER NOT NULL DEFAULT 0 CHECK (rush IN (0, 1)),
  paper TEXT NOT NULL,
  ink TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  internal_note TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE job_notes (
  id INTEGER PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  author_id INTEGER REFERENCES employees(id),
  created_at TEXT NOT NULL
);

CREATE TABLE tracking_tokens (
  id INTEGER PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  revoked INTEGER NOT NULL DEFAULT 0 CHECK (revoked IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE inventory (
  kind TEXT NOT NULL CHECK (kind IN ('paper', 'ink')),
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  units INTEGER NOT NULL CHECK (units >= 0),
  PRIMARY KEY (kind, sku)
);

CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES employees(id),
  action TEXT NOT NULL,
  detail TEXT NOT NULL,
  version INTEGER,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_notes_job ON job_notes(job_id);
CREATE INDEX idx_tokens_job ON tracking_tokens(job_id);
CREATE INDEX idx_audit_job ON audit_log(job_id, id);
