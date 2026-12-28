export type StaffRole = "owner" | "printer" | "frontdesk";

export type JobStatus =
  | "received"
  | "proofing"
  | "printing"
  | "ready"
  | "picked_up";

export interface StaffEmployee {
  id: number;
  name: string;
  role: StaffRole;
}

export interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string;
}

export interface JobNote {
  id: number;
  jobId: number;
  body: string;
  isPublic: boolean;
  authorId: number | null;
  createdAt: string;
}

export interface TrackingToken {
  token: string;
  revoked: boolean;
}

export interface StaffJob {
  id: number;
  publicRef: string;
  customerId: number;
  customerName: string;
  title: string;
  status: JobStatus;
  pickupSlot: string;
  rush: boolean;
  paper: string;
  ink: string;
  quantity: number;
  priceCents: number;
  internalNote: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  notes: JobNote[];
  trackingTokens: TrackingToken[];
}

export interface PublicTrackingNote {
  body: string;
  createdAt: string;
}

export interface PublicTracking {
  publicRef: string;
  title: string;
  status: JobStatus;
  pickupSlot: string;
  notes: PublicTrackingNote[];
  updatedAt: string;
}

export interface TrackingRecord {
  job: {
    id: number;
    publicRef: string;
    title: string;
    status: JobStatus;
    pickupSlot: string;
    internalNote: string;
    customerName: string;
    contactEmail: string;
    contactPhone: string;
    updatedAt: string;
    version: number;
  };
  notes: JobNote[];
  token: string;
}

export type SaveJobPatch = {
  pickupSlot?: string;
  rush?: boolean;
  internalNote?: string;
};

export interface SaveJobRequest {
  actorId: number;
  jobId: number;
  expectedVersion: number;
  patch: SaveJobPatch;
}

export type SaveJobErrorCode =
  | "VERSION_CONFLICT"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION";

export type SaveJobResult =
  | { ok: true; job: StaffJob }
  | { ok: false; code: SaveJobErrorCode; message: string; current?: StaffJob };

export interface AdvanceStatusRequest {
  actorId: number;
  jobId: number;
  expectedVersion: number;
}

export type AdvanceStatusErrorCode =
  | "VERSION_CONFLICT"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "ALREADY_DONE";

export type AdvanceStatusResult =
  | { ok: true; job: StaffJob }
  | { ok: false; code: AdvanceStatusErrorCode; message: string; current?: StaffJob };

export interface CreateJobRequest {
  actorId: number;
  customerId: number;
  title: string;
  pickupSlot: string;
  paper: string;
  ink: string;
  quantity: number;
  rush: boolean;
}

export type CreateJobErrorCode =
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "OUT_OF_STOCK";

export type CreateJobResult =
  | { ok: true; job: StaffJob }
  | { ok: false; code: CreateJobErrorCode; message: string };

export interface InventoryItem {
  sku: string;
  name: string;
  units: number;
}

export interface InventorySnapshot {
  paper: InventoryItem[];
  ink: InventoryItem[];
}
