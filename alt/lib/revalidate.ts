import { revalidatePath } from "next/cache";
import { getActiveTrackingTokens } from "@/lib/repo";

export function revalidateJobPaths(jobId: number): void {
  revalidatePath("/staff/board");
  revalidatePath("/staff/jobs");
  revalidatePath(`/staff/jobs/${jobId}`);
  for (const token of getActiveTrackingTokens(jobId)) {
    revalidatePath(`/track/${token}`);
  }
}
