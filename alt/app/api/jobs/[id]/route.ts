import { NextResponse } from "next/server";
import { getJob, saveJob } from "@/lib/repo";
import { revalidateJobPaths } from "@/lib/revalidate";
import { getCurrentStaff } from "@/lib/session";
import type { SaveJobErrorCode, SaveJobPatch } from "@/lib/types";

export const dynamic = "force-dynamic";

function statusFor(code: SaveJobErrorCode): number {
  if (code === "VERSION_CONFLICT") return 409;
  if (code === "FORBIDDEN") return 403;
  if (code === "NOT_FOUND") return 404;
  return 400;
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const staff = await getCurrentStaff();
  if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = await context.params;
  const job = getJob(Number(id));
  if (!job) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ job });
}

export async function PATCH(request: Request, context: RouteContext) {
  const staff = await getCurrentStaff();
  if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, code: "VALIDATION", message: "请求内容不是 JSON" }, { status: 400 });
  }
  const rawPatch = body.patch;
  if (!rawPatch || typeof rawPatch !== "object" || Array.isArray(rawPatch)) {
    return NextResponse.json({ ok: false, code: "VALIDATION", message: "缺少修改内容" }, { status: 400 });
  }
  const incoming = rawPatch as Record<string, unknown>;
  const patch: SaveJobPatch = {};
  if (incoming.pickupSlot !== undefined) patch.pickupSlot = incoming.pickupSlot as string;
  if (incoming.rush !== undefined) patch.rush = incoming.rush as boolean;
  if (incoming.internalNote !== undefined) patch.internalNote = incoming.internalNote as string;
  const result = saveJob({
    actorId: staff.id,
    jobId: Number(id),
    expectedVersion: Number(body.expectedVersion),
    patch,
  });
  if (!result.ok) return NextResponse.json(result, { status: statusFor(result.code) });
  revalidateJobPaths(result.job.id);
  return NextResponse.json(result);
}
