import Link from "next/link";
import { AdvanceButton } from "./AdvanceButton";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/format";
import { listJobs } from "@/lib/repo";
import { requireStaff } from "@/lib/session";
import type { StaffJob } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "排产看板" };

function BoardCard({ job, canAdvance }: { job: StaffJob; canAdvance: boolean }) {
  return (
    <article className="job-card" data-testid={`board-card-${job.id}`}>
      <span className="ref">{job.publicRef}</span>
      <h3><Link href={`/staff/jobs/${job.id}`}>{job.title}</Link></h3>
      <p className="meta">{job.customerName} · {job.pickupSlot}</p>
      <div className="row">
        <span className={`badge status-${job.status}`} data-testid={`board-status-${job.id}`}>
          {STATUS_LABELS[job.status]}
        </span>
        {job.rush ? <span className="badge rush">加急</span> : null}
      </div>
      <div className="card-actions">
        {canAdvance ? <AdvanceButton jobId={job.id} expectedVersion={job.version} status={job.status} /> : null}
        <Link className="small" href={`/staff/jobs/${job.id}`}>打开详情</Link>
      </div>
    </article>
  );
}

export default async function BoardPage() {
  const staff = await requireStaff();
  const jobs = listJobs();
  const canAdvance = staff.role === "owner" || staff.role === "printer";
  const active = jobs.filter((job) => job.status !== "picked_up").length;
  return (
    <main>
      <div className="section-head" style={{ marginTop: 14 }}>
        <div>
          <p className="eyebrow">PRODUCTION BOARD</p>
          <h1>排产看板</h1>
          <p>从收件到取件，拖动不生效——请使用每张卡片上的推进按钮。所有改动记录版本与审计。</p>
        </div>
      </div>
      <section className="stats" aria-label="工单统计">
        <div className="stat"><strong>{jobs.length}</strong><span>全部工单</span></div>
        <div className="stat"><strong>{active}</strong><span>进行中</span></div>
        <div className="stat"><strong>{jobs.filter((job) => job.rush).length}</strong><span>加急工单</span></div>
        <div className="stat"><strong>{jobs.filter((job) => job.status === "ready").length}</strong><span>待取件</span></div>
      </section>
      <section className="board" aria-label="工单看板">
        {STATUS_ORDER.map((status) => {
          const columnJobs = jobs.filter((job) => job.status === status);
          return (
            <div className="column" key={status} data-testid={`column-${status}`}>
              <div className="column-head">
                <span>{STATUS_LABELS[status]}</span>
                <span className="count">{columnJobs.length}</span>
              </div>
              {columnJobs.length === 0 ? <p className="small muted">这里暂时没有工单。</p> : null}
              {columnJobs.map((job) => <BoardCard key={job.id} job={job} canAdvance={canAdvance} />)}
            </div>
          );
        })}
      </section>
    </main>
  );
}
