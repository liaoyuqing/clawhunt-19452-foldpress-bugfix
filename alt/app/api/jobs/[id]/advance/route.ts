import { NextResponse } from "next/server";
import { advanceStatus } from "@/lib/repo";
import { revalidateJobPaths } from "@/lib/revalidate";
import { getCurrentStaff } from "@/lib/session";
import type { AdvanceStatusErrorCode } from "@/lib/types";

export const dynamic = "force-dynamic";

function statusFor(code: AdvanceStatusErrorCode): number {
  if (code === "VERSION_CONFLICT" || code === "ALREADY_DONE") return 409;
  if (code === "FORBIDDEN") return 403;
  if (code === "NOT_FOUND") return 404;
  return 400;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const staff = await getCurrentStaff();
  if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, code: "VALIDATION", message: "请求内容不是 JSON" }, { status: 400 });
  }
  const result = advanceStatus({
    actorId: staff.id,
    jobId: Number(id),
    expectedVersion: Number(body.expectedVersion),
  });
  if (!result.ok) return NextResponse.json(result, { status: statusFor(result.code) });
  revalidateJobPaths(result.job.id);
  return NextResponse.json(result);
}
