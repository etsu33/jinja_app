import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ bffFetch: vi.fn() }));
vi.mock("@/lib/server/bffFetch", () => ({ bffFetchWithAuthFromReq: mocks.bffFetch }));

import { GET } from "../route";

describe("GET /api/reflections", () => {
  beforeEach(() => {
    mocks.bffFetch.mockReset().mockResolvedValue(new Response("[]"));
  });

  it.each([
    ["", "/api/reflections/"],
    ["?page=2", "/api/reflections/?page=2"],
    ["?page=2%26user%3D9&user=9", "/api/reflections/"],
    ["?page=0", "/api/reflections/"],
  ])("query %s は %s へ転送する", async (query, expected) => {
    const req = new NextRequest(`http://localhost/api/reflections/${query}`);
    await GET(req);
    expect(mocks.bffFetch).toHaveBeenCalledWith(req, expected, expect.objectContaining({ method: "GET" }));
  });
});
