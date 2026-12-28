"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createJobAction } from "@/app/actions";
import { INK_OPTIONS, PAPER_OPTIONS } from "@/lib/pricing";
import type { Customer } from "@/lib/types";

export function NewJobForm({ customers }: { customers: Customer[] }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? 0);
  const [title, setTitle] = useState("");
  const [pickupSlot, setPickupSlot] = useState("2027-01-09 10:00-12:00");
  const [paper, setPaper] = useState(PAPER_OPTIONS[0].sku);
  const [ink, setInk] = useState(INK_OPTIONS[0].sku);
  const [quantity, setQuantity] = useState(80);
  const [rush, setRush] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    startTransition(async () => {
      const result = await createJobAction({
        customerId,
        title,
        pickupSlot,
        paper,
        ink,
        quantity,
        rush,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setNotice(`已创建 ${result.job.publicRef}，正在打开详情。`);
      router.push(`/staff/jobs?job=${result.job.id}`);
    });
  }

  return (
    <form className="panel" onSubmit={onSubmit} data-testid="new-job-form">
      <div className="field">
        <label htmlFor="customerId">顾客</label>
        <select id="customerId" data-testid="customer-select" value={customerId} onChange={(event) => setCustomerId(Number(event.target.value))}>
          {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="title">工单名称</label>
        <input id="title" data-testid="new-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} />
        <span className="hint">例如社区秋日诗会折页，最多 80 个字符。</span>
      </div>
      <div className="field">
        <label htmlFor="pickupSlot">取件时段</label>
        <input id="pickupSlot" data-testid="new-pickup" value={pickupSlot} onChange={(event) => setPickupSlot(event.target.value)} maxLength={80} />
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="paper">纸张</label>
          <select id="paper" data-testid="new-paper" value={paper} onChange={(event) => setPaper(event.target.value)}>
            {PAPER_OPTIONS.map((option) => <option key={option.sku} value={option.sku}>{option.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ink">油墨</label>
          <select id="ink" data-testid="new-ink" value={ink} onChange={(event) => setInk(event.target.value)}>
            {INK_OPTIONS.map((option) => <option key={option.sku} value={option.sku}>{option.label}</option>)}
          </select>
        </div>
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="quantity">数量（10–500）</label>
          <input id="quantity" data-testid="new-quantity" type="number" min={10} max={500} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
        </div>
        <label className="inline-check" htmlFor="new-rush" style={{ alignSelf: "center", marginTop: 12 }}>
          <input id="new-rush" data-testid="new-rush" type="checkbox" checked={rush} onChange={(event) => setRush(event.target.checked)} />
          加急排产
        </label>
      </div>
      {error ? <p className="error" data-testid="new-job-error">{error}</p> : null}
      {notice ? <p className="notice" data-testid="new-job-notice">{notice}</p> : null}
      <div className="row">
        <button className="button accent" type="submit" disabled={pending} data-testid="create-job">{pending ? "创建中…" : "创建工单并生成取件码"}</button>
        <span className="small muted">创建时会校验并扣减纸墨库存，同时生成一条有效查件码。</span>
      </div>
    </form>
  );
}
