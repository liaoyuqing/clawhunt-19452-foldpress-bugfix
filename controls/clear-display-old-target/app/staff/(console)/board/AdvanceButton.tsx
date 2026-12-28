"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { advanceStatusAction } from "@/app/actions";
import { STATUS_LABELS, nextJobStatus } from "@/lib/format";
import type { JobStatus } from "@/lib/types";

export function AdvanceButton({
  jobId,
  expectedVersion,
  status,
}: {
  jobId: number;
  expectedVersion: number;
  status: JobStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const next = nextJobStatus(status);
  if (!next) return null;

  function onClick() {
    startTransition(async () => {
      setMessage("");
      setError("");
      const result = await advanceStatusAction({ jobId, expectedVersion });
      if (!result.ok) {
        setError(result.code === "VERSION_CONFLICT" ? "版本冲突，请刷新后重试。" : result.message);
        return;
      }
      setMessage(`已更新为${STATUS_LABELS[result.job.status]}`);
      router.refresh();
    });
  }

  return (
    <div>
      <button
        className="button small secondary"
        type="button"
        onClick={onClick}
        disabled={pending}
        data-testid={`advance-${jobId}`}
      >
        {pending ? "保存中…" : `推进到${STATUS_LABELS[next]}`}
      </button>
      {message ? <p className="small muted" data-testid={`advance-message-${jobId}`}>{message}</p> : null}
      {error ? <p className="small error" data-testid={`advance-error-${jobId}`}>{error}</p> : null}
    </div>
  );
}
