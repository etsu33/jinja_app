import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ShrineReflectionPrompt } from "../ShrineReflectionPrompt";
import { createShrineReflection } from "@/lib/api/reflections";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";

vi.mock("@/lib/api/reflections", () => ({
  createShrineReflection: vi.fn(),
}));

vi.mock("@/lib/analytics/searchEvents", () => ({
  trackSearchEvent: vi.fn(),
}));

const mockedCreateShrineReflection = vi.mocked(createShrineReflection);
const mockedTrackSearchEvent = vi.mocked(trackSearchEvent);

describe("ShrineReflectionPrompt", () => {
  beforeEach(() => {
    mockedCreateShrineReflection.mockReset();
    mockedTrackSearchEvent.mockReset();
  });

  it("表示時に reflection_prompt_view を送信する", () => {
    render(
      <ShrineReflectionPrompt
        shrineId={17}
        historyTheme="静寂"
        threadId="tid-1"
        ctx="concierge"
        accessLevel="free"
      />,
    );

    expect(screen.getByText("参拝後の振り返り")).toBeInTheDocument();
    expect(mockedTrackSearchEvent).toHaveBeenCalledWith("reflection_prompt_view", {
      source: "shrine_detail",
      shrineId: 17,
      threadId: "tid-1",
      historyTheme: "静寂",
      reflectionFormType: "mood_delta",
      reflectionContext: "visit_done",
      mode: "need",
      accessLevel: "free",
      recommendationInstanceId: null,
    });
  });

  it("ctx=compassの場合、reflection_prompt_viewはsource=compassを送る（PR-C）", () => {
    render(
      <ShrineReflectionPrompt
        shrineId={17}
        historyTheme="静寂"
        threadId="tid-1"
        ctx="compass"
        accessLevel="free"
        recommendationInstanceId="rid-compass-1"
      />,
    );

    expect(mockedTrackSearchEvent).toHaveBeenCalledWith(
      "reflection_prompt_view",
      expect.objectContaining({ source: "compass", recommendationInstanceId: "rid-compass-1" }),
    );
  });

  it("ctx未指定（直接遷移）の場合、reflection_prompt_viewのsourceはCompassへ漏れずshrine_detailのまま（PR-C）", () => {
    render(<ShrineReflectionPrompt shrineId={17} historyTheme="静寂" threadId="tid-1" accessLevel="free" />);

    expect(mockedTrackSearchEvent).toHaveBeenCalledWith(
      "reflection_prompt_view",
      expect.objectContaining({ source: "shrine_detail" }),
    );
  });

  it("入力して保存するとAPIを呼び reflection_saved を送信する", async () => {
    const onSaved = vi.fn();
    mockedCreateShrineReflection.mockResolvedValueOnce({
      id: 1,
      user: 10,
      shrine: 17,
      history_theme: "静寂",
      prompt: "参拝して、今どんな変化がありましたか？",
      answer: "少し落ち着きました。",
      mood_before: "anxious",
      mood_after: "calm",
      created_at: "2026-06-03T00:00:00Z",
    });

    render(
      <ShrineReflectionPrompt
        shrineId={17}
        historyTheme="静寂"
        threadId="tid-1"
        ctx="concierge"
        accessLevel="free"
        onSaved={onSaved}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/少し落ち着いた/), {
      target: { value: "少し落ち着きました。" },
    });
    fireEvent.change(screen.getByPlaceholderText("参拝前の気分 任意"), {
      target: { value: "anxious" },
    });
    fireEvent.change(screen.getByPlaceholderText("参拝後の気分 任意"), {
      target: { value: "calm" },
    });

    fireEvent.click(screen.getByRole("button", { name: "振り返りを保存する" }));

    await waitFor(() => {
      expect(mockedCreateShrineReflection).toHaveBeenCalledWith(17, {
        history_theme: "静寂",
        prompt: "参拝して、今どんな変化がありましたか？",
        answer: "少し落ち着きました。",
        mood_before: "anxious",
        mood_after: "calm",
      });
    });

    expect(mockedTrackSearchEvent).toHaveBeenCalledWith("reflection_saved", {
      source: "shrine_detail",
      shrineId: 17,
      threadId: "tid-1",
      historyTheme: "静寂",
      reflectionFormType: "mood_delta",
      reflectionContext: "visit_done",
      answerLength: 10,
      moodBefore: "anxious",
      moodAfter: "calm",
      mode: "need",
      accessLevel: "free",
      recommendationInstanceId: null,
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it("ctx=compassの場合、reflection_savedはsource=compassを送り、PIIを含まない（PR-C）", async () => {
    mockedCreateShrineReflection.mockResolvedValueOnce({
      id: 1,
      user: 10,
      shrine: 17,
      history_theme: "静寂",
      prompt: "参拝して、今どんな変化がありましたか？",
      answer: "落ち着きました。",
      mood_before: "",
      mood_after: "",
      created_at: "2026-06-03T00:00:00Z",
    });

    render(
      <ShrineReflectionPrompt
        shrineId={17}
        historyTheme="静寂"
        threadId="tid-1"
        ctx="compass"
        accessLevel="free"
        recommendationInstanceId="rid-compass-1"
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/少し落ち着いた/), {
      target: { value: "落ち着きました。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "振り返りを保存する" }));

    await waitFor(() => {
      expect(mockedTrackSearchEvent).toHaveBeenCalledWith(
        "reflection_saved",
        expect.objectContaining({ source: "compass", recommendationInstanceId: "rid-compass-1" }),
      );
    });

    const [, payload] = mockedTrackSearchEvent.mock.calls.find(([eventName]) => eventName === "reflection_saved") ?? [];
    expect(payload).not.toHaveProperty("birthdate");
    expect(payload).not.toHaveProperty("latitude");
    expect(payload).not.toHaveProperty("longitude");
    // answer本文そのものは元々送信対象外（answerLengthのみ）-- 回帰確認。
    expect(payload).not.toHaveProperty("answer");
  });

  it("threadIdが数値変換できる場合、createShrineReflectionへthread_idとして渡す", async () => {
    mockedCreateShrineReflection.mockResolvedValueOnce({
      id: 1,
      user: 10,
      shrine: 17,
      history_theme: "静寂",
      prompt: "参拝して、今どんな変化がありましたか？",
      answer: "落ち着きました。",
      mood_before: "",
      mood_after: "",
      created_at: "2026-06-03T00:00:00Z",
    });

    render(<ShrineReflectionPrompt shrineId={17} historyTheme="静寂" threadId="42" />);

    fireEvent.change(screen.getByPlaceholderText(/少し落ち着いた/), {
      target: { value: "落ち着きました。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "振り返りを保存する" }));

    await waitFor(() => {
      expect(mockedCreateShrineReflection).toHaveBeenCalledWith(
        17,
        expect.objectContaining({ thread_id: 42 }),
      );
    });
  });

  it("threadIdが数値変換できない場合、thread_idを渡さない", async () => {
    mockedCreateShrineReflection.mockResolvedValueOnce({
      id: 1,
      user: 10,
      shrine: 17,
      history_theme: "",
      prompt: "",
      answer: "落ち着きました。",
      mood_before: "",
      mood_after: "",
      created_at: "2026-06-03T00:00:00Z",
    });

    render(<ShrineReflectionPrompt shrineId={17} threadId="tid-1" />);

    fireEvent.change(screen.getByPlaceholderText(/少し落ち着いた/), {
      target: { value: "落ち着きました。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "振り返りを保存する" }));

    await waitFor(() => {
      expect(mockedCreateShrineReflection).toHaveBeenCalled();
    });
    const [, payload] = mockedCreateShrineReflection.mock.calls[0] ?? [];
    expect(payload?.thread_id).toBeUndefined();
  });

  it("保存後はボタンが「保存しました」になり、書き直すまで重複して保存できない", async () => {
    mockedCreateShrineReflection.mockResolvedValue({ id: 1 } as never);
    render(<ShrineReflectionPrompt shrineId={17} />);

    const answer = screen.getByPlaceholderText(/少し落ち着いた/);
    fireEvent.change(answer, { target: { value: "落ち着きました。" } });
    fireEvent.click(screen.getByRole("button", { name: "振り返りを保存する" }));

    const savedButton = await screen.findByRole("button", { name: "保存しました" });
    expect(savedButton).toBeDisabled();
    fireEvent.click(savedButton);
    expect(mockedCreateShrineReflection).toHaveBeenCalledTimes(1);

    // 気分だけを書き直しても、もう一度保存できる。
    fireEvent.change(screen.getByPlaceholderText("参拝後の気分 任意"), { target: { value: "晴れやか" } });
    expect(screen.queryByText("振り返りを保存しました。")).toBeNull();
    expect(screen.getByRole("button", { name: "振り返りを保存する" })).toBeEnabled();
  });

  it("保存失敗時はエラー表示する", async () => {
    mockedCreateShrineReflection.mockRejectedValueOnce(new Error("failed"));

    render(<ShrineReflectionPrompt shrineId={17} />);

    fireEvent.change(screen.getByPlaceholderText(/少し落ち着いた/), {
      target: { value: "保存できないケース" },
    });
    fireEvent.click(screen.getByRole("button", { name: "振り返りを保存する" }));

    expect(await screen.findByText("振り返りの保存に失敗しました。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "振り返りを保存する" })).toBeEnabled();
  });

  describe("Design Token参照 (Semantic Token契約、CSS文字列全体の比較はしない)", () => {
    it("textareaとinputがradius-panel / surface-default / border-focusを参照する", () => {
      render(<ShrineReflectionPrompt shrineId={17} />);

      const textarea = screen.getByPlaceholderText(/少し落ち着いた/);
      expect(textarea.className).toContain("rounded-[var(--kt-radius-panel)]");
      expect(textarea.className).toContain("bg-[var(--kt-color-surface-default)]");
      expect(textarea.className).toContain("focus:border-[var(--kt-color-border-focus)]");

      const moodBefore = screen.getByPlaceholderText("参拝前の気分 任意");
      expect(moodBefore.className).toContain("rounded-[var(--kt-radius-panel)]");
      expect(moodBefore.className).toContain("bg-[var(--kt-color-surface-default)]");
      expect(moodBefore.className).toContain("focus:border-[var(--kt-color-border-focus)]");
    });
  });
});
