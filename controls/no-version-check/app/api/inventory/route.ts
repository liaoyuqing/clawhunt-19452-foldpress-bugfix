import { NextResponse } from "next/server";
import { getInventory } from "@/lib/repo";
import { getCurrentStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const staff = await getCurrentStaff();
  if (!staff) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  return NextResponse.json(getInventory());
}
