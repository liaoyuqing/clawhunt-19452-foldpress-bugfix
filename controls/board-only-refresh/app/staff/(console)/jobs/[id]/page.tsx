import { notFound } from "next/navigation";
import { JobEditor } from "../JobEditor";
import { getJob } from "@/lib/repo";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "工单详情" };

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  const job = getJob(Number(id));
  if (!job) notFound();
  return (
    <main data-testid="job-detail">
      <div className="section-head" style={{ marginTop: 14 }}>
        <div>
          <p className="eyebrow">JOB DETAIL</p>
          <h1>单张工单</h1>
        </div>
      </div>
      <JobEditor key={job.id} job={job} staff={staff} />
    </main>
  );
}
