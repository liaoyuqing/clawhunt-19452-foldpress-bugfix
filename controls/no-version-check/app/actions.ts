"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { advanceStatus, createJob, getActiveTrackingTokens, getEmployee, saveJob } from "@/lib/repo";
import { getCurrentStaff, STAFF_COOKIE } from "@/lib/session";
import type {
  AdvanceStatusResult,
  CreateJobResult,
  SaveJobPatch,
  SaveJobResult,
} from "@/lib/types";

function revalidateJobPaths(jobId: number): void {
  revalidatePath("/staff/board");
  revalidatePath("/staff/jobs");
  revalidatePath(`/staff/jobs/${jobId}`);
  for (const token of getActiveTrackingTokens(jobId)) {
    revalidatePath(`/track/${token}`);
  }
}

export async function loginAction(formData: FormData): Promise<void> {
  const employeeId = Number(formData.get("employeeId"));
  const employee = getEmployee(employeeId);
  if (!employee) redirect("/staff/login");
  const store = await cookies();
  store.set(STAFF_COOKIE, String(employee.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  redirect("/staff/board");
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.delete(STAFF_COOKIE);
  redirect("/");
}

export async function saveJobAction(input: {
  jobId: number;
  expectedVersion: number;
  patch: SaveJobPatch;
}): Promise<SaveJobResult> {
  const staff = await getCurrentStaff();
  if (!staff) return { ok: false, code: "FORBIDDEN", message: "请先登录员工工作台" };
  const result = saveJob({
    actorId: staff.id,
    jobId: Number(input.jobId),
    expectedVersion: Number(input.expectedVersion),
    patch: input.patch ?? {},
  });
  if (result.ok) revalidateJobPaths(result.job.id);
  return result;
}

export async function advanceStatusAction(input: {
  jobId: number;
  expectedVersion: number;
}): Promise<AdvanceStatusResult> {
  const staff = await getCurrentStaff();
  if (!staff) return { ok: false, code: "FORBIDDEN", message: "请先登录员工工作台" };
  const result = advanceStatus({
    actorId: staff.id,
    jobId: Number(input.jobId),
    expectedVersion: Number(input.expectedVersion),
  });
  if (result.ok) revalidateJobPaths(result.job.id);
  return result;
}

export async function createJobAction(input: {
  customerId: number;
  title: string;
  pickupSlot: string;
  paper: string;
  ink: string;
  quantity: number;
  rush: boolean;
}): Promise<CreateJobResult> {
  const staff = await getCurrentStaff();
  if (!staff) return { ok: false, code: "FORBIDDEN", message: "请先登录员工工作台" };
  const result = createJob({ actorId: staff.id, ...input });
  if (result.ok) revalidateJobPaths(result.job.id);
  return result;
}
