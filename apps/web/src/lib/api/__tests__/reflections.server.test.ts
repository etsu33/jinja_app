import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: "access_token=test", host: "localhost:3000" }),
}));
vi.mock("@/lib/server/resolveServerBaseUrl", () => ({
  resolveServerBaseUrlFromHeaders: () => "http://localhost:3000",
}));

import { getReflectionsServer } from "../reflections.server";

const fetchMock = vi.fn();

describe("getReflectionsServer", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("ページを指定し、次ページの有無を返す", async () => {
    fetchMock.mockResolvedValue(Response.json({ next: "http://backend/?page=3", results: [{ id: 1 }] }));

    await expect(getReflectionsServer(2)).resolves.toEqual({ items: [{ id: 1 }], hasNext: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/reflections/?page=2",
      expect.objectContaining({ headers: expect.objectContaining({ cookie: "access_token=test" }) }),
    );
  });

  it.each([401, 404, 500])("HTTP %i は0件扱いにせず例外にする", async (status) => {
    fetchMock.mockResolvedValue(new Response("{}", { status }));
    await expect(getReflectionsServer()).rejects.toThrow(String(status));
  });

  it("想定外の応答も例外にする", async () => {
    fetchMock.mockResolvedValue(Response.json({ detail: "?" }));
    await expect(getReflectionsServer()).rejects.toThrow("unexpected response");
  });
});
