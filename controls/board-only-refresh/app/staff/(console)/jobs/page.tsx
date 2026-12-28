import { JobWorkbench } from "./JobWorkbench";
import { listJobs } from "@/lib/repo";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "工单详情" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requireStaff();
  const jobs = listJobs();
  const raw = Number(first((await searchParams).job));
  const selectedId = jobs.some((job) => job.id === raw) ? raw : jobs[0]?.id ?? 0;
  return (
    <main>
      <div className="section-head" style={{ marginTop: 14 }}>
        <div>
          <p className="eyebrow">JOB DESK</p>
          <h1>工单详情</h1>
          <p>在左侧选择一张工单开始修改。切换工单请使用上方标签；未保存的草稿不应跟着你走。</p>
        </div>
      </div>
      <JobWorkbench jobs={jobs} staff={staff} selectedId={selectedId} />
    </main>
  );
}
