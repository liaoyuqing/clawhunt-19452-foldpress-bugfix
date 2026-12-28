"use client";

import Link from "next/link";
import { JobEditor } from "./JobEditor";
import type { StaffEmployee, StaffJob } from "@/lib/types";

export function JobWorkbench({
  jobs,
  staff,
  selectedId,
}: {
  jobs: StaffJob[];
  staff: StaffEmployee;
  selectedId: number;
}) {
  const selected = jobs.find((job) => job.id === selectedId) ?? jobs[0];
  if (!selected) return <p className="panel">还没有工单。</p>;
  return (
    <div data-testid="workbench" data-selected-job={selected.id}>
      {jobs.length > 1 ? (
        <nav className="tabs" aria-label="切换工单">
          {jobs.map((job) => (
            <Link
              key={job.id}
              className="tab"
              href={`/staff/jobs?job=${job.id}`}
              aria-current={job.id === selected.id ? "page" : undefined}
              data-testid={`job-tab-${job.id}`}
            >
              {job.publicRef} · {job.title}
            </Link>
          ))}
        </nav>
      ) : null}
      <JobEditor key={selected.id} job={selected} staff={staff} />
    </div>
  );
}
