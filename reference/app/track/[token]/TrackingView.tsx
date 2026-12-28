"use client";

import { STATUS_LABELS, formatDateTime } from "@/lib/format";
import type { PublicTracking } from "@/lib/types";

export function TrackingView({ record }: { record: PublicTracking }) {
  const { notes } = record;
  return (
    <main className="tracking-page" data-testid="tracking-page">
      <article className="tracking-card">
        <p className="eyebrow">FOLDPRESS · 取件联</p>
        <div className="tracking-top">
          <div>
            <h1 data-testid="tracking-title">{record.title}</h1>
            <p className="mono muted" data-testid="tracking-ref">{record.publicRef}</p>
          </div>
          <span className={`badge status-${record.status}`} data-testid="tracking-status">
            {STATUS_LABELS[record.status]}
          </span>
        </div>
        <div className="tracking-meta">
          <div>
            <span>取件时段</span>
            <strong data-testid="tracking-pickup">{record.pickupSlot}</strong>
          </div>
          <div>
            <span>最新更新</span>
            <strong>{formatDateTime(record.updatedAt)}</strong>
          </div>
        </div>
        <h2>进度记录</h2>
        <ul className="timeline">
          {notes.map((note, index) => (
            <li key={`${note.createdAt}-${index}`} data-testid={`tracking-note-${index}`}>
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
