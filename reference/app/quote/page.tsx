import { SiteHeader } from "@/app/components/SiteHeader";
import { formatUsd } from "@/lib/format";
import { INK_OPTIONS, PAPER_OPTIONS, parseQuoteQuery, QuoteValidationError } from "@/lib/pricing";

export const metadata = { title: "报价器" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const paper = first(raw.paper) ?? "forest";
  const ink = first(raw.ink) ?? "soy-black";
  const quantity = first(raw.quantity) ?? "120";
  const rush = first(raw.rush) === "1";
  const hasQuery = ["paper", "ink", "quantity", "rush"].some((key) => key in raw);
  let breakdown = null;
  let error = "";
  if (hasQuery) {
    try {
      breakdown = parseQuoteQuery({ paper, ink, quantity, rush });
    } catch (caught) {
      error = caught instanceof QuoteValidationError ? caught.message : "报价参数不正确";
    }
  }

  return (
    <div className="site-shell">
      <SiteHeader />
      <main>
        <p className="eyebrow">QUOTE DESK</p>
        <h1>先算一张报价</h1>
        <p className="lede">报价器按纸张、油墨、数量与加急标记估算印制作业成本，不含税费与配送。</p>
        <div className="grid-2 section">
          <form className="panel" method="get" data-testid="quote-form">
            <div className="field">
              <label htmlFor="paper">纸张</label>
              <select id="paper" name="paper" defaultValue={paper}>
                {PAPER_OPTIONS.map((option) => (
                  <option key={option.sku} value={option.sku}>{option.label}（{option.rateCents} 分/张）</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ink">油墨</label>
              <select id="ink" name="ink" defaultValue={ink}>
                {INK_OPTIONS.map((option) => (
                  <option key={option.sku} value={option.sku}>{option.label}（{option.rateCents} 分/次）</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="quantity">数量</label>
              <input id="quantity" name="quantity" type="number" min={10} max={500} step={1} defaultValue={quantity} />
            </div>
            <label className="inline-check" htmlFor="rush">
              <input id="rush" name="rush" type="checkbox" value="1" defaultChecked={rush} />
              加急排产（加收 30%）
            </label>
            <div className="row" style={{ marginTop: 16 }}>
              <button className="button accent" type="submit" data-testid="quote-submit">重新计算</button>
            </div>
          </form>
          <section className="panel" aria-live="polite">
            <h2>估算结果</h2>
            {error ? <p className="error" data-testid="quote-error">{error}</p> : null}
            {!breakdown && !error ? <p className="muted">填写左侧参数后点“重新计算”。</p> : null}
            {breakdown ? (
              <div data-testid="quote-result">
                <p className="muted">{breakdown.paperLabel} · {breakdown.inkLabel} · {breakdown.quantity} 份{breakdown.rush ? " · 加急" : ""}</p>
                <div className="quote-result">
                  <div><span>纸张</span><strong>{formatUsd(breakdown.paperCents)}</strong></div>
                  <div><span>油墨</span><strong>{formatUsd(breakdown.inkCents)}</strong></div>
                  <div><span>制版调机</span><strong>{formatUsd(breakdown.setupCents)}</strong></div>
                  <div><span>加急附加</span><strong>{formatUsd(breakdown.rushCents)}</strong></div>
                </div>
                <p className="quote-total">合计 <strong data-testid="quote-total">{formatUsd(breakdown.totalCents)}</strong></p>
                <p className="small muted">以上为演练报价；不产生真实订单或支付。</p>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
