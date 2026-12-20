import type { NextRequest } from "next/server";
import { bffFetchWithAuthFromReq } from "@/lib/server/bffFetch";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  // ページ番号だけを渡し、それ以外のqueryはBackendへ流さない。
  const page = req.nextUrl.searchParams.get("page") ?? "";
  const query = /^[1-9]\d*$/.test(page) ? `?page=${page}` : "";

  return bffFetchWithAuthFromReq(req, `/api/reflections/${query}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
}
