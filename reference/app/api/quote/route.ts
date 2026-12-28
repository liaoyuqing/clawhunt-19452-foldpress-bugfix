import { NextResponse } from "next/server";
import { parseQuoteQuery, QuoteValidationError } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  try {
    const breakdown = parseQuoteQuery({
      paper: searchParams.get("paper") ?? undefined,
      ink: searchParams.get("ink") ?? undefined,
      quantity: searchParams.get("quantity") ?? undefined,
      rush: searchParams.get("rush") ?? undefined,
    });
    return NextResponse.json(breakdown);
  } catch (caught) {
    if (caught instanceof QuoteValidationError) {
      return NextResponse.json({ error: caught.message }, { status: 400 });
    }
    return NextResponse.json({ error: "报价失败" }, { status: 500 });
  }
}
