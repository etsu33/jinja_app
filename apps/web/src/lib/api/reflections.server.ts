import "server-only";
import { headers } from "next/headers";

import { resolveServerBaseUrlFromHeaders } from "@/lib/server/resolveServerBaseUrl";
import type { ShrineReflection } from "./reflections";

export type ShrineReflectionPage = {
  items: ShrineReflection[];
  hasNext: boolean;
};

/**
 * ログイン中のユーザー自身の振り返りを、新しい順（Backendの -created_at 順）で1ページ分返す。
 * 取得できなかったときは「0件」と区別できるよう例外にする。
 */
export async function getReflectionsServer(page = 1): Promise<ShrineReflectionPage> {
  const h = await headers();
  const baseUrl = resolveServerBaseUrlFromHeaders(h);
  const cookie = h.get("cookie") ?? "";

  const res = await fetch(`${baseUrl}/api/reflections/?page=${page}`, {
    method: "GET",
    cache: "no-store",
    headers: { Accept: "application/json", ...(cookie ? { cookie } : {}) },
  });

  if (!res.ok) {
    throw new Error(`getReflectionsServer failed: ${res.status}`);
  }

  const data = await res.json();
  if (Array.isArray(data)) return { items: data as ShrineReflection[], hasNext: false };
  if (Array.isArray(data?.results)) {
    return { items: data.results as ShrineReflection[], hasNext: Boolean(data.next) };
  }
  throw new Error("getReflectionsServer failed: unexpected response");
}
