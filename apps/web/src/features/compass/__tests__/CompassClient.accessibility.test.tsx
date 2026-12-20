import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CompassClient from "../CompassClient";

const DIRECTION_CONTEXT = {
  targetDate: "2026-12-20",
  targetYear: 2026,
  solarMonthIndex: 11,
  referenceDirections: ["北西", "西"],
  calculationMethod: "annual_monthly_kyusei_v1",
  note: "note",
};

const SUCCESS = {
  state: "recommendation_success",
  purpose: null,
  direction_context: DIRECTION_CONTEXT,
  recommendation_instance_id: "synthetic",
  recommendations: [
    { shrine_id: 1, name: "合成神社一" },
    { shrine_id: 2, name: "合成神社二" },
  ],
};

const SUCCESS_NAME = "今月意識したい方向: 北西・西。この方向の参拝候補 2件";

function stubResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const year = () => screen.getByLabelText("生年月日の年");
const month = () => screen.getByLabelText("生年月日の月");
const day = () => screen.getByLabelText("生年月日の日");

function fillBirthdate(y: string, m: string, d: string) {
  fireEvent.change(year(), { target: { value: y } });
  fireEvent.change(month(), { target: { value: m } });
  fireEvent.change(day(), { target: { value: d } });
}

function choosePrefecture() {
  fireEvent.click(screen.getByRole("button", { name: "出発地点を選ぶ" }));
  fireEvent.click(screen.getByRole("radio", { name: "都道府県から指定" }));
  fireEvent.change(screen.getByLabelText("都道府県"), { target: { value: "東京都" } });
}

const submit = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "今月の方向を確認する" }));
  });

describe("Compass 入力エラーの結びつけとfocus", () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("送信前はどの欄もエラー扱いにせず、focusも動かさない", () => {
    render(<CompassClient />);
    for (const control of [screen.getByRole("button", { name: "出発地点を選ぶ" }), year(), month(), day()]) {
      expect(control).not.toHaveAttribute("aria-invalid");
      expect(control).not.toHaveAttribute("aria-describedby");
    }
    expect(document.body).toHaveFocus();
  });

  it("未入力の送信では、各エラー文を対応する欄へ結びつけ、出発地点へfocusする", async () => {
    const fetchMock = stubResponse(SUCCESS);
    render(<CompassClient />);
    await submit();

    const trigger = screen.getByRole("button", { name: "出発地点を選ぶ" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAccessibleDescription("出発地点を選択してください。");
    for (const input of [year(), month(), day()]) {
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription("生年月日を入力してください。");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["年が4桁でない", ["19", "05", "15"], "生年月日の年"],
    ["月が範囲外", ["1984", "13", "15"], "生年月日の月"],
    ["日が範囲外", ["1984", "05", "32"], "生年月日の日"],
    ["存在しない日付", ["2026", "02", "30"], "生年月日の日"],
  ])("%s場合は、直すべき欄だけをエラーにしてfocusする", async (_label, parts, expected) => {
    render(<CompassClient />);
    choosePrefecture();
    fillBirthdate(parts[0], parts[1], parts[2]);
    await submit();

    expect(screen.getByLabelText(expected)).toHaveFocus();
    for (const input of [year(), month(), day()]) {
      const isTarget = input.getAttribute("aria-label") === expected;
      expect(input.getAttribute("aria-invalid")).toBe(isTarget ? "true" : null);
    }
    expect(screen.getByLabelText(expected)).toHaveAccessibleDescription("正しい生年月日を入力してください。");
    expect(screen.getByRole("button", { name: "変更する" })).not.toHaveAttribute("aria-invalid");
  });

  it("入力を直すとエラーの結びつけを外す", async () => {
    render(<CompassClient />);
    choosePrefecture();
    await submit();
    expect(year()).toHaveAttribute("aria-invalid", "true");
    fillBirthdate("1990", "01", "01");
    for (const input of [year(), month(), day()]) {
      expect(input).not.toHaveAttribute("aria-invalid");
      expect(input).not.toHaveAttribute("aria-describedby");
    }
  });
});

describe("Compass 応答後のfocusと通知", () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["recommendation_success", SUCCESS, 200, SUCCESS_NAME],
    ["direction_filter_unavailable", { state: "direction_filter_unavailable" }, 200, "方向の参考情報を計算できませんでした"],
    ["no_common_direction", { state: "no_common_direction" }, 200, "今月は方位の参考情報がありません"],
    [
      "recommendation_eligibility_zero_candidates",
      { state: "recommendation_eligibility_zero_candidates", direction_context: DIRECTION_CONTEXT },
      200,
      "ご案内できる参拝候補がまだありません",
    ],
    [
      "direction_zero_candidates",
      { state: "direction_zero_candidates", direction_context: DIRECTION_CONTEXT },
      200,
      "この方向の参拝候補が見つかりませんでした",
    ],
    [
      "evidence_zero_candidates",
      { state: "evidence_zero_candidates", direction_context: DIRECTION_CONTEXT },
      200,
      "参拝候補の情報を確認できませんでした",
    ],
    ["backend_error", {}, 500, "只今、確認できませんでした"],
  ])("%s: 結果の先頭へ1回だけfocusし、状態を名前として伝える", async (_state, body, status, name) => {
    stubResponse({ recommendations: [], direction_context: null, ...body }, status);
    render(<CompassClient />);
    choosePrefecture();
    fillBirthdate("1990", "01", "01");
    const focusSpy = vi.spyOn(HTMLElement.prototype, "focus");
    await submit();

    const region = screen.getByRole("region", { name });
    expect(region).toHaveFocus();
    expect(focusSpy.mock.contexts.filter((element) => element === region)).toHaveLength(1);
    // focusの移動だけで伝える。live regionを重ねると二重に読み上げられる。
    expect(region.querySelector('[role="status"], [role="alert"], [aria-live]')).toBeNull();
    expect(region.closest("[aria-live]")).toBeNull();
  });

  it("通信の失敗でも結果の先頭へfocusする", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    render(<CompassClient />);
    choosePrefecture();
    fillBirthdate("1990", "01", "01");
    await submit();
    expect(screen.getByRole("region", { name: "只今、確認できませんでした" })).toHaveFocus();
  });

  it("結果の表示中に入力を編集しても、focusを結果へ戻さない", async () => {
    stubResponse(SUCCESS);
    render(<CompassClient />);
    choosePrefecture();
    fillBirthdate("1990", "01", "01");
    await submit();
    day().focus();
    fireEvent.change(day(), { target: { value: "2" } });
    expect(day()).toHaveFocus();
  });

  it("同じ条件で再送信した場合も、応答ごとに結果へfocusする", async () => {
    stubResponse(SUCCESS);
    render(<CompassClient />);
    choosePrefecture();
    fillBirthdate("1990", "01", "01");
    await submit();
    day().focus();
    await submit();
    expect(screen.getByRole("region", { name: SUCCESS_NAME })).toHaveFocus();
  });
});

describe("Compass 出発地点の操作名", () => {
  it("未設定では「出発地点を選ぶ」、設定後は「変更する」と表示する", () => {
    render(<CompassClient />);
    expect(screen.queryByRole("button", { name: "変更する" })).not.toBeInTheDocument();
    choosePrefecture();
    expect(screen.getByRole("button", { name: "変更する" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "出発地点を選ぶ" })).not.toBeInTheDocument();
  });
});
