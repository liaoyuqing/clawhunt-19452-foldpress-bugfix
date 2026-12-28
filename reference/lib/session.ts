import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEmployee } from "@/lib/repo";
import type { StaffEmployee } from "@/lib/types";

export const STAFF_COOKIE = "foldpress_staff";

export async function getCurrentStaff(): Promise<StaffEmployee | null> {
  const store = await cookies();
  const raw = store.get(STAFF_COOKIE)?.value;
  if (!raw) return null;
  const id = Number(raw);
  if (!Number.isInteger(id)) return null;
  return getEmployee(id);
}

export async function requireStaff(): Promise<StaffEmployee> {
  const staff = await getCurrentStaff();
  if (!staff) redirect("/staff/login");
  return staff;
}
