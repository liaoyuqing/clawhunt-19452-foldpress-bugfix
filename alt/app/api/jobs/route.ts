import { NextResponse } from "next/server";
import { createJob, listJobs } from "@/lib/repo";
import { revalidateJobPaths } from "@/lib/revalidate";
import { getCurrentStaff } from "@/lib/session";
import type { CreateJobErrorCode } from "@/lib/types";

export const dynamic = "force-dynamic";

function statusFor(code: CreateJobErrorCode): number {
  if (code === "FORBIDDEN") return 403;
  if (code === "NOT_FOUND") return 404;
  if (code === "OUT_OF_STOCK") return 409;
  return 400;
}

export async function GET() {
  const staff = await getCurrentStaff();
  if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  return NextResponse.json({ jobs: listJobs() });
}

export async function POST(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, code: "VALIDATION", message: "请求内容不是 JSON" }, { status: 400 });
  }
  const result = createJob({
    actorId: staff.id,
    customerId: Number(body.customerId),
    title: typeof body.title === "string" ? body.title : "",
    pickupSlot: typeof body.pickupSlot === "string" ? body.pickupSlot : "",
    paper: typeof body.paper === "string" ? body.paper : "",
    ink: typeof body.ink === "string" ? body.ink : "",
    quantity: Number(body.quantity),
    rush: body.rush === true,
  });
  if (!result.ok) return NextResponse.json(result, { status: statusFor(result.code) });
  revalidateJobPaths(result.job.id);
  return NextResponse.json(result, { status: 201 });
}
