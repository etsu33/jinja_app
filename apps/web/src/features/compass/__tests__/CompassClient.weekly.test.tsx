import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import CompassClient from "../CompassClient";

const DIRECTION_CONTEXT = {
  targetDate: "2026-09-15",
  targetYear: 2026,
  solarMonthIndex: 8,
  referenceDirections: ["北西"],
  calculationMethod: "annual_monthly_kyusei_v1",
  note: "年盤と月盤による参考情報です。日盤は使用していません。",
};

const MONTHLY_SUCCESS = {
  state: "recommendation_success",
  purpose: "career",
  direction_context: DIRECTION_CONTEXT,
  recommendation_instance_id: "abcd1234",
  recommendations: [{ shrine_id: 1, name: "北西神社", reason: "仕事運との一致" }],
};

const WEEKLY_SUCCESS = {
  state: "weekly_success",
  purpose: "career",
  week: { start: "2026-09-14", end: "2026-09-20" },
  direction_context: DIRECTION_CONTEXT,
  weekly_theme: {
    key: "career_next_step",
    title: "次の一歩を書き出す",
    message: "今週は、迷っていることを一行だけ書き出してみる。",
  },
  featured_shrines: [
    { id: 30, name_jp: "週の神社C", address: "東京都C", latitude: 35, longitude: 139, goriyaku_tags: [] },
    { id: 10, name_jp: "週の神社A", address: "東京都A", latitude: 35, longitude: 139, goriyaku_tags: [] },
  ],
  presentation_version: "weekly_presentation_v1",
};

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return { ok: init.ok ?? true, status: init.status ?? 200, json: async () => body };
}

/** URLごとに応答を出し分けるfetch mock。 */
function routedFetch(handlers: {
  monthly?: () => unknown;
  weekly?: () => unknown;
}) {
  return vi.fn((url: string, _init?: RequestInit) => {
    if (String(url).includes("/api/compass/weekly")) {
      return Promise.resolve(handlers.weekly?.() ?? jsonResponse(WEEKLY_SUCCESS));
    }
    return Promise.resolve(handlers.monthly?.() ?? jsonResponse(MONTHLY_SUCCESS));
  });
}

function fillMinimumValidInput() {
  fireEvent.click(screen.getByRole("radio", { name: "転機・仕事" }));
  fireEvent.click(screen.getByRole("button", { name: "変更する" }));
  fireEvent.click(screen.getByRole("radio", { name: "都道府県から指定" }));
  fireEvent.change(screen.getByLabelText("都道府県"), { target: { value: "東京都" } });
  fireEvent.change(screen.getByLabelText("生年月日の年"), { target: { value: "1990" } });
  fireEvent.change(screen.getByLabelText("生年月日の月"), { target: { value: "01" } });
  fireEvent.change(screen.getByLabelText("生年月日の日"), { target: { value: "01" } });
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "今月の方向を確認する" }));
  });
}

function weeklyCalls(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/compass/weekly"));
}

describe("CompassClient Weekly stop", () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it("WSTOP-01,02,03,13: Monthly成功後もWeeklyを要求・表示しない", async () => {
    const fetchMock = routedFetch({});
    vi.stubGlobal("fetch", fetchMock);
    const { container } = render(<CompassClient />);
    fillMinimumValidInput();
    await submit();
    expect(await screen.findByText("北西神社")).toBeInTheDocument();
    expect(weeklyCalls(fetchMock)).toHaveLength(0);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/compass/recommendations"))).toHaveLength(1);
    for (const text of ["今週の神社", "今週のテーマ", "週の神社C", "次の一歩を書き出す", "今週は、迷っていることを一行だけ書き出してみる。"]) {
      expect(screen.queryByText(text)).not.toBeInTheDocument();
    }
    expect(Array.from(container.querySelectorAll("h2")).map((h) => h.textContent)).toEqual([
      "今月の参拝コンパス", "目的と出発地点", "今月、意識したい方向", "この方向の参拝候補",
    ]);
  });

  it("WSTOP-04: 出発地点の変更と再送信でもWeeklyを要求しない", async () => {
    const fetchMock = routedFetch({});
    vi.stubGlobal("fetch", fetchMock);
    render(<CompassClient />);
    fillMinimumValidInput();
    await submit();
    fireEvent.click(screen.getByRole("button", { name: "変更する" }));
    fireEvent.click(screen.getByRole("radio", { name: "都道府県から指定" }));
    fireEvent.change(screen.getByLabelText("都道府県"), { target: { value: "大阪府" } });
    await submit();
    const monthly = fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/compass/recommendations"));
    expect(monthly).toHaveLength(2);
    expect(JSON.parse((monthly[0][1] as RequestInit).body as string).origin).not.toEqual(JSON.parse((monthly[1][1] as RequestInit).body as string).origin);
    expect(weeklyCalls(fetchMock)).toHaveLength(0);
  });

  it("WSTOP-05: 3回送信してもWeeklyを要求しない", async () => {
    const fetchMock = routedFetch({});
    vi.stubGlobal("fetch", fetchMock);
    render(<CompassClient />);
    fillMinimumValidInput();
    await submit(); await submit(); await submit();
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("/api/compass/recommendations"))).toHaveLength(3);
    expect(weeklyCalls(fetchMock)).toHaveLength(0);
  });

  it("WSTOP-06: Monthly候補の順番を維持する", async () => {
    const fetchMock = routedFetch({ monthly: () => jsonResponse({ ...MONTHLY_SUCCESS, recommendations: [
      { shrine_id: 1, name: "合成神社一" }, { shrine_id: 2, name: "合成神社二" }, { shrine_id: 3, name: "合成神社三" },
    ] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<CompassClient />);
    fillMinimumValidInput(); await submit();
    const first = await screen.findByText("合成神社一");
    const second = screen.getByText("合成神社二");
    const third = screen.getByText("合成神社三");
    expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(second.compareDocumentPosition(third) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(weeklyCalls(fetchMock)).toHaveLength(0);
  });

  it.each(["direction_filter_unavailable", "no_common_direction", "recommendation_eligibility_zero_candidates", "direction_zero_candidates", "evidence_zero_candidates", "invalid_purpose"])("WSTOP-07: %s でWeeklyを要求しない", async (state) => {
    const fetchMock = routedFetch({ monthly: () => jsonResponse({ state, purpose: "career", direction_context: null, recommendations: [] }, { ok: state !== "invalid_purpose", status: state === "invalid_purpose" ? 400 : 200 }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<CompassClient />); fillMinimumValidInput(); await submit();
    expect(weeklyCalls(fetchMock)).toHaveLength(0);
  });

  it("WSTOP-07: MonthlyエラーでもWeeklyを要求しない", async () => {
    const fetchMock = routedFetch({ monthly: () => jsonResponse({}, { ok: false, status: 500 }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<CompassClient />); fillMinimumValidInput(); await submit();
    expect(screen.getByText("只今、確認できませんでした")).toBeInTheDocument();
    expect(weeklyCalls(fetchMock)).toHaveLength(0);
  });
});
