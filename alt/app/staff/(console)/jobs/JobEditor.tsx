"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { STATUS_LABELS, formatDateTime } from "@/lib/format";
import type { SaveJobPatch, SaveJobResult, StaffEmployee, StaffJob } from "@/lib/types";

export function JobEditor({ job, staff }: { job: StaffJob; staff: StaffEmployee }) {
  const canPickup = staff.role === "owner" || staff.role === "frontdesk";
  const canRush = true;
  const canNote = staff.role === "owner" || staff.role === "printer";
  const [pickup, setPickup] = useState(job.pickupSlot);
  const [rush, setRush] = useState(job.rush);
  const [note, setNote] = useState(job.internalNote);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState<StaffJob | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const lastJobId = useRef(job.id);

  if (lastJobId.current !== job.id) {
    lastJobId.current = job.id;
    setPickup(job.pickupSlot);
    setRush(job.rush);
    setNote(job.internalNote);
    setNotice("");
    setError("");
    setConflict(null);
  }

  useEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.dataset.testid === "note-input") {
      active.blur();
    }
  }, [job.id]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patch: SaveJobPatch = {};
    if (canPickup) patch.pickupSlot = pickup;
    if (canRush) patch.rush = rush;
    if (canNote) patch.internalNote = note;
    startTransition(async () => {
      setNotice("");
      setError("");
      try {
        const response = await fetch(`/api/jobs/${job.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ expectedVersion: job.version, patch }),
        });
        const result = (await response.json()) as SaveJobResult;
        if (!result.ok) {
          if (result.code === "VERSION_CONFLICT") {
            setConflict(result.current ?? null);
            return;
          }
          setConflict(null);
          setError(result.message);
          return;
        }
        setConflict(null);
        setNotice(`已保存，版本 v${result.job.version}`);
        router.refresh();
      } catch {
        setError("保存请求失败，请稍后重试。");
      }
    });
  }

  const activeToken = job.trackingTokens.find((token) => !token.revoked)?.token;

  return (
    <article className="panel" data-testid="job-editor" data-job-id={job.id}>
      <div className="section-head" style={{ marginBottom: 18 }}>
        <div>
          <p className="eyebrow">{job.publicRef} · {job.customerName}</p>
          <h1 data-testid="job-title" style={{ fontSize: "clamp(1.7rem, 3vw, 2.5rem)" }}>{job.title}</h1>
          <p className="muted">纸张 {job.paper} · 油墨 {job.ink} · {job.quantity} 份</p>
        </div>
        <div className="row">
          <span className={`badge status-${job.status}`} data-testid="job-status">{STATUS_LABELS[job.status]}</span>
          {job.rush ? <span className="badge rush">加急</span> : null}
        </div>
      </div>

      <div className="editor-grid">
        <form onSubmit={onSubmit} data-testid="job-form" noValidate>
          <div className="field">
            <label htmlFor={`pickup-${job.id}`}>取件时段</label>
            <input
              id={`pickup-${job.id}`}
              data-testid="pickup-input"
              name="pickupSlot"
              value={pickup}
              onChange={(event) => setPickup(event.target.value)}
              disabled={!canPickup || pending}
              maxLength={80}
            />
            {!canPickup ? <span className="hint">当前角色只能查看取件时段，前台或店主可修改。</span> : null}
          </div>
          <label className="inline-check" htmlFor={`rush-${job.id}`} style={{ marginBottom: 16 }}>
            <input
              id={`rush-${job.id}`}
              data-testid="rush-input"
              name="rush"
              type="checkbox"
              checked={rush}
              onChange={(event) => setRush(event.target.checked)}
              disabled={!canRush || pending}
            />
            加急排产
          </label>
          <div className="field">
            <label htmlFor={`note-${job.id}`}>内部备注</label>
            <textarea
              id={`note-${job.id}`}
              data-testid="note-input"
              name="internalNote"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={!canNote || pending}
              maxLength={500}
            />
            {!canNote ? <span className="hint">当前角色只能查看内部备注。</span> : <span className="hint">只给店内同事看的备注，不会出现在顾客查件页。</span>}
          </div>

          {error ? <p className="error" data-testid="save-error">{error}</p> : null}
          {notice ? <p className="notice" data-testid="save-notice">{notice}</p> : null}
          {conflict ? (
            <div className="conflict" data-testid="conflict-panel">
              <strong>版本冲突（<span data-testid="conflict-code">VERSION_CONFLICT</span>）</strong>
              <p>这张页面基于旧版本，刚才的改动没有写入。当前已保存版本为 <strong data-testid="conflict-current-version">v{conflict.version}</strong>，取件时段为 <strong data-testid="conflict-current-pickup">{conflict.pickupSlot}</strong>，加急标记为 <strong data-testid="conflict-current-rush">{conflict.rush ? "true" : "false"}</strong>。</p>
              <p className="small">请载入最新版本，确认双方改动后再提交。</p>
              <button className="button secondary small" type="button" data-testid="reload-latest" onClick={() => window.location.reload()}>载入最新版本</button>
            </div>
          ) : null}

          <div className="row" style={{ marginTop: 14 }}>
            <button className="button accent" type="submit" disabled={pending} data-testid="save-button">
              {pending ? "保存中…" : "保存工单"}
            </button>
            <span className="small muted">每次保存都以当前版本号为条件。</span>
          </div>
        </form>

        <aside className="snapshot" aria-label="已保存快照">
          <h2>已保存快照</h2>
          <dl>
            <dt>版本</dt><dd data-testid="saved-version">v{job.version}</dd>
            <dt>状态</dt><dd data-testid="saved-status">{STATUS_LABELS[job.status]}</dd>
            <dt>取件时段</dt><dd data-testid="saved-pickup">{job.pickupSlot}</dd>
            <dt>加急</dt><dd data-testid="saved-rush">{job.rush ? "是" : "否"}</dd>
            <dt>内部备注</dt><dd data-testid="saved-note">{job.internalNote || "（空）"}</dd>
            <dt>最近更新</dt><dd>{formatDateTime(job.updatedAt)}</dd>
          </dl>
          <p className="small muted">这张快照来自已落库数据。保存成功后应直接更新，不需要硬刷新。</p>
          {activeToken ? <p className="small muted">当前有效查件码：<span className="mono" data-testid="active-token">{activeToken}</span></p> : null}
        </aside>
      </div>
    </article>
  );
}
