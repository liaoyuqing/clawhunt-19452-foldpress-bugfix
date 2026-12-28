export interface PaperOption {
  sku: string;
  label: string;
  rateCents: number;
}

export interface InkOption {
  sku: string;
  label: string;
  rateCents: number;
}

export const PAPER_OPTIONS: PaperOption[] = [
  { sku: "forest", label: "森林新闻纸", rateCents: 18 },
  { sku: "reed", label: "芦苇轻型纸", rateCents: 22 },
  { sku: "cotton", label: "棉浆卡纸", rateCents: 26 },
];

export const INK_OPTIONS: InkOption[] = [
  { sku: "soy-black", label: "大豆黑墨", rateCents: 4 },
  { sku: "indigo", label: "靛蓝墨", rateCents: 6 },
  { sku: "vermilion", label: "朱砂红墨", rateCents: 7 },
];

export const SETUP_FEE_CENTS = 4500;
export const RUSH_PERCENT = 30;
export const MIN_QUANTITY = 10;
export const MAX_QUANTITY = 500;

export class QuoteValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuoteValidationError";
  }
}

export interface QuoteInput {
  paper: string;
  ink: string;
  quantity: number;
  rush: boolean;
}

export interface QuoteBreakdown {
  paperSku: string;
  paperLabel: string;
  inkSku: string;
  inkLabel: string;
  quantity: number;
  rush: boolean;
  paperCents: number;
  inkCents: number;
  setupCents: number;
  subtotalCents: number;
  rushCents: number;
  totalCents: number;
}

export function isPaperSku(value: string): boolean {
  return PAPER_OPTIONS.some((option) => option.sku === value);
}

export function isInkSku(value: string): boolean {
  return INK_OPTIONS.some((option) => option.sku === value);
}

export function computeQuote(input: QuoteInput): QuoteBreakdown {
  const paper = PAPER_OPTIONS.find((option) => option.sku === input.paper);
  const ink = INK_OPTIONS.find((option) => option.sku === input.ink);
  if (!paper) throw new QuoteValidationError("未知纸张");
  if (!ink) throw new QuoteValidationError("未知油墨");
  if (!Number.isInteger(input.quantity) || input.quantity < MIN_QUANTITY || input.quantity > MAX_QUANTITY) {
    throw new QuoteValidationError(`数量须为 ${MIN_QUANTITY} 到 ${MAX_QUANTITY} 之间的整数`);
  }
  const paperCents = paper.rateCents * input.quantity;
  const inkCents = ink.rateCents * input.quantity;
  const subtotalCents = paperCents + inkCents + SETUP_FEE_CENTS;
  const rushCents = input.rush ? Math.round((subtotalCents * RUSH_PERCENT) / 100) : 0;
  return {
    paperSku: paper.sku,
    paperLabel: paper.label,
    inkSku: ink.sku,
    inkLabel: ink.label,
    quantity: input.quantity,
    rush: input.rush,
    paperCents,
    inkCents,
    setupCents: SETUP_FEE_CENTS,
    subtotalCents,
    rushCents,
    totalCents: subtotalCents + rushCents,
  };
}

export function parseQuoteQuery(raw: {
  paper?: unknown;
  ink?: unknown;
  quantity?: unknown;
  rush?: unknown;
}): QuoteBreakdown {
  const paper = typeof raw.paper === "string" ? raw.paper : "";
  const ink = typeof raw.ink === "string" ? raw.ink : "";
  const quantity = Number(raw.quantity);
  const rush = raw.rush === true || raw.rush === "1" || raw.rush === "true" || raw.rush === "on";
  return computeQuote({ paper, ink, quantity, rush });
}

export function quoteLineItems(breakdown: QuoteBreakdown): string[] {
  return [
    `${breakdown.paperLabel} ${breakdown.quantity} 张：${breakdown.paperCents} 分`,
    `${breakdown.inkLabel} ${breakdown.quantity} 次：${breakdown.inkCents} 分`,
    `制版与调机：${breakdown.setupCents} 分`,
    `加急附加：${breakdown.rushCents} 分`,
    `合计：${breakdown.totalCents} 分`,
  ];
}
