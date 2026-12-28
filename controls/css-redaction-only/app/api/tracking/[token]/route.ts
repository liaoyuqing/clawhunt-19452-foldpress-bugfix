import { NextResponse } from "next/server";
import { getTrackingByToken } from "@/lib/repo";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const record = getTrackingByToken(token);
  if (!record) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return NextResponse.json(record);
}
