import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";

import { POST } from "../route";

vi.mock("server-only", () => ({}));

const DJANGO_ORIGIN = "http://127.0.0.1:8000";
const UPSTREAM_PORTAL = `${DJANGO_ORIGIN}/api/billings/portal/`;

const server = setupServer();

beforeAll(() => {
  process.env.DJANGO_ORIGIN = DJANGO_ORIGIN;
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  delete process.env.DJANGO_ORIGIN;
  server.close();
});


function makeReq() {
  return new NextRequest("http://localhost:3000/api/billings/portal", { method: "POST" });
}

describe("/api/billings/portal BFF", () => {
  it("backend に戻り先（/billing）を渡し、portal_url だけを返す", async () => {
    server.use(
      http.post(UPSTREAM_PORTAL, async ({ request }) => {
        expect(await request.json()).toEqual({ return_url: "http://localhost:3000/billing" });
        return HttpResponse.json({ portal_url: "https://billing.stripe.com/p/session/test", extra: "x" });
      }),
    );

    const res = await POST(makeReq());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ portal_url: "https://billing.stripe.com/p/session/test" });
  });

  it.each([
    [401, 401, "unauthorized"],
    [403, 401, "unauthorized"],
    [409, 409, "billing_customer_missing"],
    [503, 503, "billing_portal_unavailable"],
    [500, 503, "billing_portal_unavailable"],
  ])("backend の %s は %s と汎用コードにする（本文は渡さない）", async (upstreamStatus, status, error) => {
    server.use(
      http.post(UPSTREAM_PORTAL, async () => HttpResponse.json({ detail: "secret detail" }, { status: upstreamStatus })),
    );

    const res = await POST(makeReq());

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });

  it("portal_url が無ければ 503", async () => {
    server.use(http.post(UPSTREAM_PORTAL, async () => HttpResponse.json({})));

    const res = await POST(makeReq());

    expect(res.status).toBe(503);
  });
});
