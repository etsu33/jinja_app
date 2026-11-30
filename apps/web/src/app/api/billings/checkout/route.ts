import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isBillingPassType } from "@/lib/billing/passes";
import { bffPostJsonWithAuthFromReq } from "@/lib/server/bffFetch";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type CheckoutBody = { plan?: unknown; pass_type?: unknown; locale?: unknown } | null;

async function readBody(req: NextRequest): Promise<CheckoutBody> {
  try {
    return (await req.json()) as CheckoutBody;
  } catch {
    return null;
  }
}

/**
 * 売る商品を決める。どちらか片方だけ（知らない値・両方・どちらも無いは backend へ送らずに断る）。
 * - plan="monthly"：国内向けの月額プラン（自動更新）
 * - pass_type：海外向けの買い切りの旅行パス（1d / 7d / 14d）
 */
function toProduct(body: CheckoutBody): { plan: "monthly" } | { pass_type: string } | null {
  const plan = body?.plan;
  const passType = body?.pass_type;
  if (plan !== undefined && passType !== undefined) return null;
  if (plan === "monthly") return { plan };
  if (plan === undefined && isBillingPassType(passType)) return { pass_type: passType };
  return null;
}

/** 決済のあとの戻り先の画面の言語。"en" なら英語の画面（/en/billing/...）、無ければ日本語の画面。 */
function toBillingBasePath(body: CheckoutBody): string | null {
  const locale = body?.locale;
  if (locale === undefined) return "/billing";
  if (locale === "en") return "/en/billing";
  return null;
}

export async function POST(req: NextRequest) {
  const body = await readBody(req);
  const product = toProduct(body);
  const basePath = toBillingBasePath(body);
  if (!product || !basePath) {
    return NextResponse.json({ detail: "invalid product" }, { status: 400 });
  }

  const origin = req.nextUrl.origin;
  const upstream = await bffPostJsonWithAuthFromReq(req, "/api/billings/checkout/", {
    ...product,
    success_url: `${origin}${basePath}/success`,
    cancel_url: `${origin}${basePath}/cancel`,
  });

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    return new NextResponse(text || JSON.stringify({ detail: "checkout failed" }), {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
    });
  }

  const text = await upstream.text().catch(() => "");
  try {
    const data = JSON.parse(text) as unknown;
    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json({ detail: "upstream returned bad json" }, { status: 502 });
  }
}
