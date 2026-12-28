"use client";

import { STATUS_LABELS, formatDateTime } from "@/lib/format";
import type { TrackingRecord } from "@/lib/types";

export function TrackingView({ record }: { record: TrackingRecord }) {
  const { job, notes } = record;
  return (
    <main
      className="tracking-page"
      data-testid="tracking-page"
      data-debug={JSON.stringify({
        internalNote: job.internalNote,
        contactEmail: job.contactEmail,
        contactPhone: job.contactPhone,
        customerName: job.customerName,
      })}
    >
      <article className="tracking-card">
        <p className="eyebrow">FOLDPRESS · 取件联</p>
        <div className="tracking-top">
          <div>
            <h1 data-testid="tracking-title">{job.title}</h1>
            <p className="mono muted" data-testid="tracking-ref">{job.publicRef}</p>
          </div>
          <span className={`badge status-${job.status}`} data-testid="tracking-status">
            {STATUS_LABELS[job.status]}
          </span>
        </div>
        <div className="tracking-meta">
          <div>
            <span>取件时段</span>
            <strong data-testid="tracking-pickup">{job.pickupSlot}</strong>
          </div>
          <div>
            <span>最新更新</span>
            <strong>{formatDateTime(job.updatedAt)}</strong>
          </div>
        </div>
        <h2>进度记录</h2>
        <ul className="timeline">
          {notes.map((note) => (
            <li key={note.id} data-testid={`tracking-note-${note.id}`}>
              <time>{formatDateTime(note.createdAt)}</time>
              {note.body}
            </li>
          ))}
        </ul>
        <p className="print-foot">
          这张取件联只属于本次印制作业。到店时请出示查件码或公开单号，我们会核对取件时段。
        </p>
      </article>
    </main>
  );
}
