import type { JobStatus, StaffRole } from "@/lib/types";

export const STATUS_ORDER: JobStatus[] = [
  "received",
  "proofing",
  "printing",
  "ready",
  "picked_up",
];

export const STATUS_LABELS: Record<JobStatus, string> = {
  received: "已收件",
  proofing: "打样确认",
  printing: "印刷中",
  ready: "可取件",
  picked_up: "已取件",
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: "店主",
  printer: "印工",
  frontdesk: "前台",
};

export function nextJobStatus(status: JobStatus): JobStatus | null {
  const index = STATUS_ORDER.indexOf(status);
  if (index < 0 || index === STATUS_ORDER.length - 1) return null;
  return STATUS_ORDER[index + 1];
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
}
