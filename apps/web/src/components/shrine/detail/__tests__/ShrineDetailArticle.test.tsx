import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const analyticsMocks = vi.hoisted(() => ({
  trackCardEvent: vi.fn(),
  trackSearchEvent: vi.fn(),
}));

vi.mock("@/lib/analytics/cardEvents", () => ({
  trackCardEvent: analyticsMocks.trackCardEvent,
}));

vi.mock("@/lib/analytics/searchEvents", () => ({
  trackSearchEvent: analyticsMocks.trackSearchEvent,
}));

const visitsMocks = vi.hoisted(() => ({
  addVisit: vi.fn(),
  getVisits: vi.fn(),
}));

vi.mock("@/lib/api/visits", () => ({
  addVisit: visitsMocks.addVisit,
  getVisits: visitsMocks.getVisits,
}));

const authMock = vi.hoisted(() => ({
  useAuth: vi.fn(() => ({ isLoggedIn: false, loading: false })),
}));
vi.mock("@/lib/auth/AuthProvider", () => ({
  useAuth: authMock.useAuth,
}));

import ShrineDetailArticle from "../ShrineDetailArticle";

vi.mock("@/components/shrine/detail/PublicGoshuinSection", () => ({
  default: () => <div data-testid="public-goshuin-section" />,
}));

vi.mock("@/components/shrine/detail/ShrineJudgeSection", () => ({
  default: () => <div data-testid="shrine-judge-section" />,
}));

vi.mock("@/components/shrine/detail/ShrineActionSection", () => ({
  default: () => <div data-testid="shrine-action-section" />,
}));

vi.mock("@/components/shrine/detail/ShrineProposalSection", () => ({
  default: () => <div data-testid="shrine-proposal-section" />,
}));

vi.mock("@/components/shrine/detail/ShrineReasonSection", () => ({
  default: () => <div data-testid="shrine-reason-section" />,
}));

vi.mock("@/components/shrine/detail/ShrineSupplementSection", () => ({
  default: () => <div data-testid="shrine-supplement-section" />,
}));

vi.mock("@/components/shrine/detail/ShrineDetailHeroCard", () => ({
  default: ({ title, actions }: { title: string; actions?: React.ReactNode }) => (
    <div data-testid="shrine-detail-hero-card">
      <h1>{title}</h1>
      {actions}
    </div>
  ),
}));

vi.mock("@/components/shrine/DetailDisclosureBlock", () => ({
  default: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="detail-disclosure-block">{children}</div>
  ),
}));

// radix の Tabs はマウスを押した時点でタブを切り替える。
function openTab(name: string) {
  fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0, ctrlKey: false });
}

const TAB_VALUE_BY_LABEL: Record<string, string> = {
  概要: "overview",
  "歴史・由緒": "history",
  見どころ: "highlights",
  ご縁: "goen",
};

// 開いていないタブの中身（hidden 属性で隠れている）を取り出す。
function getPanel(label: string): HTMLElement {
  const panel = document.querySelector(`[data-shrine-detail-tab="${TAB_VALUE_BY_LABEL[label]}"]`);
  if (!(panel instanceof HTMLElement)) throw new Error(`tab panel not found: ${label}`);
  return panel;
}

function SaveActionStub({ onToggleSuccess }: { onToggleSuccess?: (nextFav: boolean) => void }) {
  return (
    <div>
      <button type="button" onClick={() => onToggleSuccess?.(true)}>
        emit-save
      </button>
      <button type="button" onClick={() => onToggleSuccess?.(false)}>
        emit-remove
      </button>
    </div>
  );
}

describe("ShrineDetailArticle", () => {
  beforeEach(() => {
    analyticsMocks.trackCardEvent.mockClear();
    analyticsMocks.trackSearchEvent.mockClear();
    visitsMocks.addVisit.mockReset();
    visitsMocks.getVisits.mockReset();
    visitsMocks.getVisits.mockResolvedValue([]);
  });

  it("hasPersonalContext=false では個人向け表示と card_view を出さない", async () => {
    render(
      <ShrineDetailArticle
        cardProps={{ shrineId: 17, title: "乃木神社", href: "/shrines/17", imageUrl: null, badges: [], metaChips: [], address: null } as any}
        heroImageUrl={null}
        heroMeaningCopy="個人向けの意味"
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[{ kind: "reason" }, { kind: "meaning", items: [] }] as any}
        premiumDisplaySections={[{ tier: "premium", layer: "context", section: { kind: "meaning", items: [] } }] as any}
        recommendationMeta={{ rankTitle: "1位との違い", rankBody: "本文" }}
        stateDelta={{ changedNeedTags: [], continuedNeedTags: [] } as any}
        isPremiumActive
        hasPersonalContext={false}
        saveActionNode={null}
      />,
    );

    expect(screen.queryByText("この神社の意味")).not.toBeInTheDocument();
    expect(screen.queryByText("個人向けの意味")).not.toBeInTheDocument();
    expect(screen.queryByTestId("shrine-detail-recommendation-meta")).not.toBeInTheDocument();
    await waitFor(() => {
      const personalCardIds = new Set(["context_reason", "personal_meaning", "recommendation_meta", "previous_comparison"]);
      expect(
        analyticsMocks.trackCardEvent.mock.calls.some(([payload]) => personalCardIds.has(payload?.cardId)),
      ).toBe(false);
    });
  });
  describe("個人の文脈とご利益の表示（B5）", () => {
    const baseProps = {
      cardProps: { shrineId: 17, title: "乃木神社", href: "/shrines/17", imageUrl: null, badges: [], metaChips: [], address: null } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: ["縁結び", "厄除け"],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      freeDisplaySections: [
        {
          tier: "free",
          layer: "context",
          section: {
            kind: "meaning",
            heading: "神社との意味の接続",
            items: [{ key: "shrine_meaning", title: "この場所が合う理由", body: "理由の本文" }],
          },
        },
      ] as any,
      recommendationMeta: null,
      saveActionNode: null,
    };

    it("文脈が無いときは、ご利益を概要に出し、ご縁タブには相談への案内だけを出す（D5・D6）", () => {
      render(<ShrineDetailArticle {...baseProps} hasPersonalContext={false} />);

      const overview = screen.getByRole("tabpanel", { name: "概要" });
      expect(within(overview).getByText("縁結び")).toBeInTheDocument();
      expect(within(overview).getByText("厄除け")).toBeInTheDocument();
      expect(screen.queryByTestId("shrine-judge-section")).not.toBeInTheDocument();

      openTab("ご縁");
      const goen = screen.getByRole("tabpanel", { name: "ご縁" });
      expect(within(goen).getByRole("heading", { name: "神社とのご縁" })).toBeInTheDocument();
      expect(within(goen).getByText("相談を通じて、この神社との接点を探すことができます。")).toBeInTheDocument();
      expect(within(goen).getByRole("link", { name: "相談する" })).toHaveAttribute("href", "/concierge");
      expect(screen.queryByTestId("shrine-detail-premium-teaser")).not.toBeInTheDocument();
    });

    it("文脈があるときも、ご利益は概要に出し、意味のセクションはご縁タブに出す（D6：フェーズAの条件を置き換え）", () => {
      render(<ShrineDetailArticle {...baseProps} hasPersonalContext />);

      const overview = screen.getByRole("tabpanel", { name: "概要" });
      expect(within(overview).getByText("縁結び")).toBeInTheDocument();
      expect(within(overview).queryByTestId("shrine-judge-section")).not.toBeInTheDocument();

      openTab("ご縁");
      const goen = screen.getByRole("tabpanel", { name: "ご縁" });
      expect(within(goen).getByTestId("shrine-judge-section")).toBeInTheDocument();
      expect(screen.queryByTestId("shrine-detail-goen-empty")).not.toBeInTheDocument();
    });

    it("ご利益は件数で切らず、「など」で省略しない", () => {
      const many = ["縁結び", "厄除け", "商売繁盛", "学業成就", "家内安全"];
      render(<ShrineDetailArticle {...baseProps} benefitLabels={many} hasPersonalContext={false} />);

      const overview = screen.getByRole("tabpanel", { name: "概要" });
      for (const label of many) expect(within(overview).getByText(label)).toBeInTheDocument();
      expect(within(overview).queryByText(/など/)).not.toBeInTheDocument();
    });

    it("ご利益のチップは、お気に入りや成功の状態の色を使わない", () => {
      render(<ShrineDetailArticle {...baseProps} hasPersonalContext={false} />);

      const chip = screen.getByText("縁結び");
      expect(chip.className).toContain("bg-[var(--kt-color-background-subtle)]");
      expect(chip.className).toContain("text-[var(--kt-color-text-secondary)]");
      expect(chip.className).not.toMatch(/saved-|status-success|emerald/);
    });
  });

  it("保存成功時の notice と保存先導線を表示する", () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        recommendationMeta={null}
        saveActionNode={<SaveActionStub />}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "emit-save" }));

    expect(screen.getByText("保存しました")).toBeInTheDocument();
    expect(screen.getByText("あとで記録から見返せます")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "保存した神社を見る" })).toHaveAttribute(
      "href",
      "/favorites",
    );
    expect(screen.queryByText("保存を解除しました")).not.toBeInTheDocument();
  });

  it("解除成功時は解除 notice のみ表示する", () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        recommendationMeta={null}
        saveActionNode={<SaveActionStub />}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "emit-remove" }));

    expect(screen.getByText("保存を解除しました")).toBeInTheDocument();
    expect(screen.queryByText("保存しました")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "保存した神社を見る" })).toHaveAttribute(
      "href",
      "/favorites",
    );
  });

  it("保存・参拝ブロックを御朱印セクションより前に表示する", () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          shrineId: 17,
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref="/shrines/17/goshuins"
        showGoshuinSection
        sections={[]}
        recommendationMeta={null}
        saveActionNode={<SaveActionStub />}
      />,
    );

    const saveAction = screen.getByRole("button", { name: "emit-save" });
    const goshuinSection = screen.getByTestId("public-goshuin-section");

    expect(saveAction.compareDocumentPosition(goshuinSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("directionSupportCopy がある場合だけ方位補助コピーを弱表示する", () => {
    const baseProps = {
      cardProps: {
        title: "乃木神社",
        href: "/shrines/17",
        imageUrl: null,
        badges: [],
        metaChips: [],
        address: "東京都港区赤坂",
      } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: [],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      sections: [],
      recommendationMeta: null,
      saveActionNode: null,
    };

    const { rerender } = render(
      <ShrineDetailArticle
        {...baseProps}
        directionSupportCopy="方位は主理由ではなく、補助要素として参考にしています。"
      />,
    );

    expect(screen.getByText("方位は主理由ではなく、補助要素として参考にしています。")).toBeInTheDocument();

    rerender(<ShrineDetailArticle {...baseProps} directionSupportCopy={null} />);

    expect(screen.queryByText("方位は主理由ではなく、補助要素として参考にしています。")).not.toBeInTheDocument();
  });

  it("context reason はHero直下の詳細sectionとして表示し、premium meaning より先に出す", () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          shrineId: 17,
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        freeDisplaySections={[
          {
            tier: "free",
            layer: "context",
            section: { kind: "reason" },
          },
        ] as any}
        premiumDisplaySections={[
          {
            tier: "premium",
            layer: "context",
            section: { kind: "meaning", items: [] },
          },
        ] as any}
        isPremiumActive
        recommendationMeta={null}
        saveActionNode={null}
      />,
    );

    const reason = screen.getByTestId("shrine-reason-section");
    const meaning = screen.getByTestId("shrine-judge-section");

    expect(reason).toBeInTheDocument();
    expect(meaning).toBeInTheDocument();
    expect(reason.compareDocumentPosition(meaning) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("action section は meaning section の後に表示する", () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          shrineId: 17,
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        freeDisplaySections={[]}
        premiumDisplaySections={[
          {
            tier: "premium",
            layer: "context",
            section: { kind: "meaning", items: [] },
          },
          {
            tier: "premium",
            layer: "context",
            section: { kind: "action", items: [] },
          },
        ] as any}
        isPremiumActive
        recommendationMeta={null}
        saveActionNode={null}
      />,
    );

    const meaning = screen.getByTestId("shrine-judge-section");
    const action = screen.getByTestId("shrine-action-section");

    expect(meaning).toBeInTheDocument();
    expect(action).toBeInTheDocument();
    expect(meaning.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("free では personal meaning section を表示せず、context reason のみを表示する", () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          shrineId: 17,
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        freeDisplaySections={[
          {
            tier: "free",
            layer: "context",
            section: { kind: "reason" },
          },
        ] as any}
        premiumDisplaySections={[]}
        isPremiumActive={false}
        recommendationMeta={null}
        saveActionNode={null}
      />,
    );

    expect(screen.getByTestId("shrine-reason-section")).toBeInTheDocument();
    expect(screen.queryByTestId("shrine-judge-section")).not.toBeInTheDocument();
  });

  it("推薦理由と前回比較の view イベントを送信する", async () => {
    render(
      <ShrineDetailArticle
        cardProps={{
          shrineId: 17,
          title: "乃木神社",
          href: "/shrines/17",
          imageUrl: null,
          badges: [],
          metaChips: [],
          address: "東京都港区赤坂",
        } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        isPremiumActive
        recommendationMeta={{
          rankTitle: "この神社が1位の理由",
          rankBody: "相談内容との一致が主因です。",
          rankComparison: {
            is_top: true,
            gap_from_top: 0,
          },
        }}
        stateDelta={{
          previous: null,
          current: null,
          changedNeedTags: ["career"],
          continuedNeedTags: ["mental"],
          daysSincePrevious: 1,
          within7DaysSincePrevious: true,
          summary: "前回より行動に意識が向いています。",
          combinationChange: {
            previousTitle: null,
            currentTitle: "仕事と不安",
            changed: true,
            summary: "状態の重なりが変化しています。",
          },
          transitionNarrative: {
            type: "progression",
            title: "動き出し",
            summary: "前回より次の行動が見えています。",
          },
          hasPreviousAction: false,
          actionReflection: null,
        }}
        saveActionNode={null}
      />,
    );

    openTab("ご縁");

    await waitFor(() => {
      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event: "card_view",
          cardId: "recommendation_meta",
          source: "shrine_detail",
          accessLevel: "premium",
          visibility: "visible",
          shrineId: 17,
        }),
      );
      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event: "card_view",
          cardId: "previous_comparison",
          source: "shrine_detail",
          accessLevel: "premium",
          visibility: "visible",
          shrineId: 17,
        }),
      );
    });
  });

  it("個人向けの card_view は、ご縁タブを開いて実際に見えたときに初めて送る（保存の card_view はすぐ送る）", async () => {
    render(
      <ShrineDetailArticle
        cardProps={{ shrineId: 17, title: "乃木神社", href: "/shrines/17", imageUrl: null, badges: [], metaChips: [], address: null } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[{ kind: "meaning", items: [{ key: "shrine_meaning" }] }] as any}
        isPremiumActive
        recommendationMeta={{ rankTitle: "1位の理由", rankBody: "本文" }}
        saveActionNode={<SaveActionStub />}
      />,
    );

    await waitFor(() => {
      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(expect.objectContaining({ cardId: "saved_record" }));
    });
    const personalCardIds = new Set(["context_reason", "shrine_meaning", "recommendation_meta"]);
    const personalCalls = () =>
      analyticsMocks.trackCardEvent.mock.calls.filter(([payload]) => personalCardIds.has(payload?.cardId));
    expect(personalCalls()).toHaveLength(0);

    openTab("ご縁");

    await waitFor(() => {
      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
        expect.objectContaining({ event: "card_view", cardId: "shrine_meaning", shrineId: 17 }),
      );
      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
        expect.objectContaining({ event: "card_view", cardId: "recommendation_meta", shrineId: 17 }),
      );
    });

    // 別のタブへ移って戻っても、同じ表示は二度送らない
    openTab("概要");
    openTab("ご縁");
    const shrineMeaningViews = analyticsMocks.trackCardEvent.mock.calls.filter(
      ([payload]) => payload?.cardId === "shrine_meaning",
    );
    expect(shrineMeaningViews).toHaveLength(1);
  });

  it("質問と参拝の操作はタブの外に置き、質問は押したときに開く（§12 D7）", () => {
    render(
      <ShrineDetailArticle
        cardProps={{ shrineId: 17, title: "乃木神社", href: "/shrines/17", imageUrl: null, badges: [], metaChips: [], address: null } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        recommendationMeta={null}
        saveActionNode={null}
      />,
    );

    const question = screen.getByRole("button", { name: "この神社について質問する" });
    const visit = screen.getByRole("button", { name: "参拝しました" });
    for (const panel of screen.getAllByRole("tabpanel", { hidden: true })) {
      expect(panel).not.toContainElement(question);
      expect(panel).not.toContainElement(visit);
    }

    expect(question).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByPlaceholderText(/誰を祀っていますか/)).not.toBeInTheDocument();
    fireEvent.click(question);
    expect(question).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByPlaceholderText(/誰を祀っていますか/)).toBeInTheDocument();
  });

  it("経路とお気に入りは見出しの面の中に並べる（§12 D2）", () => {
    render(
      <ShrineDetailArticle
        cardProps={{ shrineId: 17, title: "乃木神社", href: "/shrines/17", imageUrl: null, badges: [], metaChips: [], address: null } as any}
        heroImageUrl={null}
        heroMeaningCopy={null}
        benefitLabels={[]}
        tags={[]}
        publicGoshuinsPreview={[]}
        publicGoshuinsViewAllHref=""
        sections={[]}
        recommendationMeta={null}
        routeActionNode={<a href="https://www.google.com/maps/dir/">経路を見る</a>}
        saveActionNode={<SaveActionStub />}
      />,
    );

    const hero = screen.getByTestId("shrine-detail-hero-card");
    expect(hero).toContainElement(screen.getByRole("link", { name: "経路を見る" }));
    expect(hero).toContainElement(screen.getByRole("button", { name: "emit-save" }));
  });

  describe("Result <-> Detail duplicate-exposure join (docs/audit/recommendation-result-detail-instrumentation-contract.md §7)", () => {
    const meaningSection = {
      kind: "meaning",
      items: [{ key: "consultation_summary" }, { key: "shrine_meaning" }, { key: "action_meaning" }],
    } as any;

    function renderWithMeaningSection(recommendationInstanceId?: string | null) {
      const result = render(
        <ShrineDetailArticle
          cardProps={{
            shrineId: 17,
            title: "乃木神社",
            href: "/shrines/17",
            imageUrl: null,
            badges: [],
            metaChips: [],
            address: "東京都港区赤坂",
          } as any}
          heroImageUrl={null}
          heroMeaningCopy={null}
          benefitLabels={[]}
          tags={[]}
          publicGoshuinsPreview={[]}
          publicGoshuinsViewAllHref=""
          sections={[meaningSection]}
          isPremiumActive
          recommendationMeta={null}
          saveActionNode={null}
          recommendationInstanceId={recommendationInstanceId}
        />,
      );
      openTab("ご縁");
      return result;
    }

    it("shrine_meaning / action_meaning / consultation_summaryのcard_viewがrecommendationInstanceId + shrineIdを送る", async () => {
      renderWithMeaningSection("a1b2c3d4");

      await waitFor(() => {
        for (const cardId of ["consultation_summary", "shrine_meaning", "action_meaning"] as const) {
          expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
            expect.objectContaining({
              event: "card_view",
              cardId,
              source: "shrine_detail",
              shrineId: 17,
              recommendationInstanceId: "a1b2c3d4",
            }),
          );
        }
      });
    });

    it("recommendationInstanceIdが無い場合はnullを送り、クラッシュせず既存fieldは維持される", async () => {
      expect(() => renderWithMeaningSection(undefined)).not.toThrow();

      await waitFor(() => {
        expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            event: "card_view",
            cardId: "shrine_meaning",
            source: "shrine_detail",
            accessLevel: "premium",
            visibility: "visible",
            shrineId: 17,
            recommendationInstanceId: null,
          }),
        );
      });
    });
  });

  describe("card_view firing-layer dedupe (Phase RH3-1)", () => {
    const meaningSection = {
      kind: "meaning",
      items: [{ key: "consultation_summary" }, { key: "shrine_meaning" }, { key: "action_meaning" }],
    } as any;

    const dedupeProps = {
      cardProps: {
        shrineId: 17,
        title: "乃木神社",
        href: "/shrines/17",
        imageUrl: null,
        badges: [],
        metaChips: [],
        address: "東京都港区赤坂",
      } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: [],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      sections: [meaningSection],
      isPremiumActive: true,
      recommendationMeta: {
        rankTitle: "この神社が1位の理由",
        rankBody: "相談内容との一致が主因です。",
        rankComparison: { is_top: true, gap_from_top: 0 },
      },
      saveActionNode: null,
      recommendationInstanceId: "rid-dedupe",
    };

    function cardViewCountsByCardId() {
      const counts = new Map<string, number>();
      for (const call of analyticsMocks.trackCardEvent.mock.calls as any[]) {
        const payload = call[0];
        if (!payload || payload.source !== "shrine_detail") continue;
        if (payload.event !== "card_view" && payload.event !== "card_partial_view") continue;
        counts.set(payload.cardId, (counts.get(payload.cardId) ?? 0) + 1);
      }
      return counts;
    }

    function cardViewCountFor(cardId: string) {
      return cardViewCountsByCardId().get(cardId) ?? 0;
    }

    it("同一 page view で再レンダーしても card_view は cardId ごとに1回だけ発火する", async () => {
      const { rerender } = render(<ShrineDetailArticle {...(dedupeProps as any)} />);
      openTab("ご縁");

      await waitFor(() => {
        expect(cardViewCountFor("shrine_meaning")).toBe(1);
      });

      // Several re-renders within the same page view (same component instance).
      for (let i = 0; i < 3; i += 1) {
        rerender(<ShrineDetailArticle {...(dedupeProps as any)} />);
      }

      const counts = cardViewCountsByCardId();
      expect(counts.size).toBeGreaterThan(0);
      for (const [cardId, count] of counts) {
        expect(`${cardId}:${count}`).toBe(`${cardId}:1`);
      }
    });

    it("visit 履歴の非同期解決による再レンダーでも card_view は重複しない", async () => {
      let resolveVisits: (visits: unknown[]) => void = () => {};
      visitsMocks.getVisits.mockImplementationOnce(
        () =>
          new Promise((res) => {
            resolveVisits = res as (visits: unknown[]) => void;
          }),
      );

      render(<ShrineDetailArticle {...(dedupeProps as any)} />);
      openTab("ご縁");
      await waitFor(() => {
        expect(cardViewCountFor("shrine_meaning")).toBe(1);
      });

      // getVisits settles -> setVisitSummary -> a genuine re-render.
      resolveVisits([{ id: 1, shrine: 17, visited_at: "2026-01-01T00:00:00.000Z" }]);

      await waitFor(() => {
        expect(cardViewCountFor("shrine_meaning")).toBe(1);
      });
      const counts = cardViewCountsByCardId();
      for (const [cardId, count] of counts) {
        expect(`${cardId}:${count}`).toBe(`${cardId}:1`);
      }
    });

    it("別 page view（unmount → 再 mount）では card_view が再度発火する", async () => {
      const first = render(<ShrineDetailArticle {...(dedupeProps as any)} />);
      openTab("ご縁");
      await waitFor(() => {
        expect(cardViewCountFor("shrine_meaning")).toBe(1);
      });
      first.unmount();

      render(<ShrineDetailArticle {...(dedupeProps as any)} />);
      openTab("ご縁");
      await waitFor(() => {
        expect(cardViewCountFor("shrine_meaning")).toBe(2);
      });
    });
  });

  it.each([
    [true, "参拝お疲れさまでした"],
    [false, null],
  ])(
    "actionState が %p のとき、参拝後コピーの表示を検証する",
    (actionState, expectedText) => {
      render(
        <ShrineDetailArticle
          cardProps={{
            title: "乃木神社",
            href: "/shrines/17",
            imageUrl: null,
            badges: [],
            metaChips: [],
            address: "東京都港区赤坂",
          } as any}
          heroImageUrl={null}
          heroMeaningCopy={null}
          benefitLabels={[]}
          tags={[]}
          publicGoshuinsPreview={[]}
          publicGoshuinsViewAllHref=""
          sections={[]}
          recommendationMeta={null}
          saveActionNode={null}
          actionState={actionState ? "visited" : "none"}
        />,
      );

      if (expectedText) {
        expect(screen.getByText(expectedText)).toBeInTheDocument();
      } else {
        expect(screen.queryByText("参拝お疲れさまでした")).not.toBeInTheDocument();
      }
    },
  );

  describe("参拝CTA", () => {
    function renderWithVisitCta(overrides: { ctx?: string | null; historyTheme?: string | null; tid?: string | number | null } = {}) {
      return render(
        <ShrineDetailArticle
          cardProps={{
            shrineId: 17,
            title: "乃木神社",
            href: "/shrines/17",
            imageUrl: null,
            badges: [],
            metaChips: [],
            address: "東京都港区赤坂",
          } as any}
          heroImageUrl={null}
          heroMeaningCopy={null}
          benefitLabels={[]}
          tags={[]}
          publicGoshuinsPreview={[]}
          publicGoshuinsViewAllHref=""
          sections={[]}
          recommendationMeta={null}
          saveActionNode={<SaveActionStub />}
          ctx={overrides.ctx ?? null}
          historyTheme={overrides.historyTheme ?? null}
          tid={overrides.tid ?? null}
        />,
      );
    }

    it("未参拝時は補助説明と「参拝しました」ボタンを表示する", () => {
      renderWithVisitCta();

      expect(screen.getByText("参拝後に記録できます")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "参拝しました" })).toBeInTheDocument();
    });

    it("「参拝しました」は記録前の操作なので、成功やお気に入りの状態の色を使わない", () => {
      renderWithVisitCta();

      const button = screen.getByRole("button", { name: "参拝しました" });
      expect(button.className).toContain("border-[var(--kt-color-border-strong)]");
      expect(button.className).toContain("text-[var(--kt-color-text-primary)]");
      expect(button.className).not.toMatch(/saved-|status-success|emerald/);
    });

    it("送信中はボタンが「記録中...」でdisabledになる", async () => {
      let resolveAddVisit: (value?: unknown) => void = () => {};
      visitsMocks.addVisit.mockReturnValue(
        new Promise((resolve) => {
          resolveAddVisit = resolve;
        }),
      );

      renderWithVisitCta();
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      const submittingButton = await screen.findByRole("button", { name: "記録中..." });
      expect(submittingButton).toBeDisabled();

      resolveAddVisit();
      await waitFor(() => expect(screen.queryByRole("button", { name: "記録中..." })).not.toBeInTheDocument());
    });

    it("二重クリックしてもaddVisitは1回しか呼ばれない", async () => {
      let resolveAddVisit: (value?: unknown) => void = () => {};
      visitsMocks.addVisit.mockReturnValue(
        new Promise((resolve) => {
          resolveAddVisit = resolve;
        }),
      );

      renderWithVisitCta();
      const button = screen.getByRole("button", { name: "参拝しました" });
      fireEvent.click(button);
      fireEvent.click(button);

      expect(visitsMocks.addVisit).toHaveBeenCalledTimes(1);

      resolveAddVisit();
      await waitFor(() => expect(screen.getByText("参拝を記録しました")).toBeInTheDocument());
    });

    it("成功後はCTAが消え、完了表示とReflectionPromptが表示される", async () => {
      visitsMocks.addVisit.mockResolvedValue({});

      renderWithVisitCta();
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      await waitFor(() => {
        expect(screen.queryByRole("button", { name: "参拝しました" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "記録中..." })).not.toBeInTheDocument();
      });

      expect(screen.getByText("参拝を記録しました")).toBeInTheDocument();
      expect(screen.getByText("参拝後の振り返り")).toBeInTheDocument();
    });

    it("visit_doneはsource/shrineId/historyTheme/accessLevelを送信し、ctxは含まない", async () => {
      visitsMocks.addVisit.mockResolvedValue({});

      renderWithVisitCta({ ctx: "map", historyTheme: "静寂", tid: "tid-1" });
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      await waitFor(() => {
        expect(analyticsMocks.trackSearchEvent).toHaveBeenCalledWith(
          "visit_done",
          expect.objectContaining({
            source: "shrine_detail",
            shrineId: 17,
            threadId: "tid-1",
            historyTheme: "静寂",
            accessLevel: expect.any(String),
          }),
        );
      });

      const visitDoneCall = analyticsMocks.trackSearchEvent.mock.calls.find(([eventName]) => eventName === "visit_done");
      expect(visitDoneCall?.[1]).not.toHaveProperty("ctx");
      expect(visitDoneCall?.[1]?.mode).toBeUndefined();
    });

    it("ctx=concierge の場合、visit_doneはmode:needを送信する", async () => {
      visitsMocks.addVisit.mockResolvedValue({});

      renderWithVisitCta({ ctx: "concierge" });
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      await waitFor(() => {
        expect(analyticsMocks.trackSearchEvent).toHaveBeenCalledWith(
          "visit_done",
          expect.objectContaining({ mode: "need" }),
        );
      });
    });

    it("ctx=compass の場合、visit_doneはsource=compassを送る（PR-C）", async () => {
      visitsMocks.addVisit.mockResolvedValue({});

      renderWithVisitCta({ ctx: "compass", historyTheme: "静寂", tid: "tid-1" });
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      await waitFor(() => {
        expect(analyticsMocks.trackSearchEvent).toHaveBeenCalledWith(
          "visit_done",
          expect.objectContaining({ source: "compass", shrineId: 17 }),
        );
      });

      // Compass is never a Concierge mode -- unaffected, same as ctx=null/map today.
      const visitDoneCall = analyticsMocks.trackSearchEvent.mock.calls.find(([eventName]) => eventName === "visit_done");
      expect(visitDoneCall?.[1]?.mode).toBeUndefined();
    });

    it("ctxが未指定（直接遷移）の場合、visit_doneのsourceはCompassへ漏れずshrine_detailのまま（PR-C）", async () => {
      visitsMocks.addVisit.mockResolvedValue({});

      renderWithVisitCta();
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      await waitFor(() => {
        expect(analyticsMocks.trackSearchEvent).toHaveBeenCalledWith(
          "visit_done",
          expect.objectContaining({ source: "shrine_detail" }),
        );
      });
    });

    it("visit_doneのペイロードにbirthdate・座標を含めない（PR-C PIIチェック）", async () => {
      visitsMocks.addVisit.mockResolvedValue({});

      renderWithVisitCta({ ctx: "compass" });
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      await waitFor(() => expect(analyticsMocks.trackSearchEvent).toHaveBeenCalled());

      const visitDoneCall = analyticsMocks.trackSearchEvent.mock.calls.find(([eventName]) => eventName === "visit_done");
      expect(visitDoneCall?.[1]).not.toHaveProperty("birthdate");
      expect(visitDoneCall?.[1]).not.toHaveProperty("latitude");
      expect(visitDoneCall?.[1]).not.toHaveProperty("longitude");
    });

    it("失敗後はエラー表示になり、再操作可能な状態に戻る", async () => {
      visitsMocks.addVisit.mockRejectedValue(new Error("failed"));

      renderWithVisitCta();
      fireEvent.click(screen.getByRole("button", { name: "参拝しました" }));

      const retryButton = await screen.findByRole("button", { name: "参拝しました" });
      expect(screen.getByText("参拝記録に失敗しました")).toBeInTheDocument();
      expect(retryButton).not.toBeDisabled();
    });
  });

  describe("Design Token参照 (Semantic Token契約、CSS文字列全体の比較はしない)", () => {
    it("題名は h1 の1つだけで、この神社の意味はご縁タブに text-muted / text-primary で出す", () => {
      render(
        <ShrineDetailArticle
          cardProps={{
            title: "乃木神社",
            href: "/shrines/17",
            imageUrl: null,
            badges: [],
            metaChips: [],
            address: "東京都港区赤坂",
          } as any}
          heroImageUrl={null}
          benefitLabels={[]}
          tags={[]}
          publicGoshuinsPreview={[]}
          publicGoshuinsViewAllHref=""
          sections={[]}
          isPremiumActive
          heroMeaningCopy="神社と今の相談が重なる意味"
          recommendationMeta={null}
          saveActionNode={null}
        />,
      );

      // 題名は見出しの面の h1 だけ（§12 D2）。この神社の意味は、ご縁タブの最初に置く。
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.getByRole("heading", { level: 1, name: "乃木神社" })).toBeInTheDocument();
      const goen = getPanel("ご縁");
      expect(within(goen).getByText("この神社の意味").className).toContain("text-[var(--kt-color-text-muted)]");
      expect(within(goen).getByText("神社と今の相談が重なる意味").className).toContain("text-[var(--kt-color-text-primary)]");
    });

    it("directionSupportCopyがradius-card / border-default / background-subtle / text-mutedを参照する", () => {
      render(
        <ShrineDetailArticle
          cardProps={{
            title: "乃木神社",
            href: "/shrines/17",
            imageUrl: null,
            badges: [],
            metaChips: [],
            address: "東京都港区赤坂",
          } as any}
          heroImageUrl={null}
          heroMeaningCopy={null}
          benefitLabels={[]}
          tags={[]}
          publicGoshuinsPreview={[]}
          publicGoshuinsViewAllHref=""
          sections={[]}
          recommendationMeta={null}
          saveActionNode={null}
          directionSupportCopy="方位は主理由ではなく、補助要素として参考にしています。"
        />,
      );

      const copy = screen.getByText("方位は主理由ではなく、補助要素として参考にしています。");
      expect(copy.className).toContain("text-[var(--kt-color-text-muted)]");
      const wrapper = copy.parentElement;
      expect(wrapper?.className).toContain("rounded-[var(--kt-radius-card)]");
      expect(wrapper?.className).toContain("border-[var(--kt-color-border-default)]");
      expect(wrapper?.className).toContain("bg-[var(--kt-color-background-subtle)]");
    });
  });

  describe("神社について(Fact) Section", () => {
    const baseProps = {
      cardProps: {
        title: "乃木神社",
        href: "/shrines/17",
        imageUrl: null,
        badges: [],
        metaChips: [],
        address: "東京都港区赤坂",
      } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: [],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      sections: [],
      recommendationMeta: null,
      saveActionNode: null,
    };

    it("4タブを 概要／歴史・由緒／見どころ／ご縁 の順に置き、最初は概要を開く（§12 D1）", () => {
      render(
        <ShrineDetailArticle
          {...baseProps}
          factSection={{
            kind: "fact",
            heading: "神社について",
            deities: [{ display_name: "明治天皇", sort_order: 0, displayState: "full" }],
            histories: [],
          } as any}
          highlightSection={{
            kind: "highlight",
            heading: "ここで見られるもの",
            items: [
              {
                id: 1,
                categoryLabel: "建築",
                name: "拝殿の彫刻",
                description: "正面上部を見る。",
                historicalConnection: "",
                locationHint: "",
                linkedHistories: [],
                sources: [],
                observedOnLabel: null,
              },
            ],
          }}
          freeDisplaySections={[{ tier: "free", layer: "context", section: { kind: "reason" } }] as any}
          premiumDisplaySections={[]}
          isPremiumActive={false}
        />,
      );

      const tabs = screen.getAllByRole("tab");
      expect(tabs.map((tab) => tab.textContent)).toEqual(["概要", "歴史・由緒", "見どころ", "ご縁"]);
      expect(screen.getByRole("tab", { name: "概要" })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("tabpanel", { name: "概要" })).toBeVisible();

      // 見どころは見どころタブ、相談の文脈はご縁タブにある
      const highlights = getPanel("見どころ");
      expect(within(highlights).getByText("拝殿の彫刻")).toBeInTheDocument();
      expect(highlights).not.toBeVisible();
      const goen = getPanel("ご縁");
      expect(within(goen).getByTestId("shrine-reason-section")).toBeInTheDocument();

      openTab("見どころ");
      expect(screen.getByRole("tab", { name: "見どころ" })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("tabpanel", { name: "見どころ" })).toBeVisible();
      expect(getPanel("概要")).not.toBeVisible();
    });

    it("選択中のタブは金の文字と金の下線、それ以外は3段目の文字の色（§10.2）", () => {
      render(<ShrineDetailArticle {...baseProps} />);
      const active = screen.getByRole("tab", { name: "概要" });
      expect(active.className).toContain("data-[state=active]:text-[var(--kt-color-action-primary)]");
      expect(active.className).toContain("data-[state=active]:border-[var(--kt-color-action-primary)]");
      expect(screen.getByRole("tab", { name: "ご縁" }).className).toContain("text-[var(--kt-color-text-muted)]");
    });

    it("矢印キーで隣のタブへ移って開ける", async () => {
      render(<ShrineDetailArticle {...baseProps} />);
      const overview = screen.getByRole("tab", { name: "概要" });
      overview.focus();
      fireEvent.keyDown(overview, { key: "ArrowRight" });
      const history = screen.getByRole("tab", { name: "歴史・由緒" });
      await waitFor(() => expect(history).toHaveFocus());
      expect(history).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("tabpanel", { name: "歴史・由緒" })).toBeVisible();
    });

    it("由緒・歴史と見どころが無いときは、そのタブに準備中と出す", () => {
      render(<ShrineDetailArticle {...baseProps} factSection={null} highlightSection={null} />);
      expect(
        within(getPanel("歴史・由緒")).getByText("由緒・歴史の情報は準備中です。"),
      ).toBeInTheDocument();
      expect(
        within(getPanel("見どころ")).getByText("見どころの情報は準備中です。"),
      ).toBeInTheDocument();
    });

    it("Highlights PR-5: highlightSectionがnullなら「ここで見られるもの」を表示しない", () => {
      render(<ShrineDetailArticle {...baseProps} highlightSection={null} />);
      expect(screen.queryByText("ここで見られるもの")).not.toBeInTheDocument();
    });

    it("factSectionがnullの場合、御祭神の行を出さない", () => {
      render(<ShrineDetailArticle {...baseProps} factSection={null} />);

      expect(screen.queryByText("御祭神")).not.toBeInTheDocument();
    });

    it("PR-G3: 公開Fact（概要の御祭神）を解釈レイヤー(context_reason)より前に置く", () => {
      render(
        <ShrineDetailArticle
          {...baseProps}
          factSection={{
            kind: "fact",
            heading: "神社について",
            deities: [{ display_name: "明治天皇", sort_order: 0, displayState: "full" }],
            histories: [],
          } as any}
          freeDisplaySections={[{ tier: "free", layer: "context", section: { kind: "reason" } }] as any}
          premiumDisplaySections={[]}
          isPremiumActive={false}
        />,
      );

      const deity = screen.getByText("明治天皇");
      const reason = screen.getByTestId("shrine-reason-section");
      expect(deity.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("御祭神とHistoryを表示する", () => {
      render(
        <ShrineDetailArticle
          {...baseProps}
          factSection={{
            kind: "fact",
            heading: "神社について",
            deities: [
              { display_name: "明治天皇", sort_order: 0, displayState: "full" },
              { display_name: "昭憲皇太后", sort_order: 1, displayState: "full" },
            ],
            histories: [
              {
                history_type: "official_origin",
                history_type_label: "由緒",
                title: "明治神宮の創建",
                content: "明治神宮は、東京都渋谷区代々木に大正9年（1920）に創建された。",
                period_text: "大正9年（1920）",
                sort_order: 0,
                displayState: "full",
              },
            ],
          }}
        />,
      );

      // 御祭神は概要、由緒・歴史は歴史・由緒タブ（§12 D1）
      const overview = screen.getByRole("tabpanel", { name: "概要" });
      expect(within(overview).getByText("御祭神")).toBeInTheDocument();
      expect(within(overview).getByText("明治天皇")).toBeInTheDocument();
      expect(within(overview).getByText("昭憲皇太后")).toBeInTheDocument();
      expect(within(overview).queryByText("明治神宮の創建")).not.toBeInTheDocument();

      const history = getPanel("歴史・由緒");
      expect(within(history).getByText("明治神宮の創建")).toBeInTheDocument();
      expect(
        within(history).getByText("明治神宮は、東京都渋谷区代々木に大正9年（1920）に創建された。"),
      ).toBeInTheDocument();
      // 創建は歴史・由緒にまとめ、概要には重ねて出さない（補足判断）
      expect(within(overview).queryByText(/大正9年/)).not.toBeInTheDocument();
    });

    it("複数Historyをすべて表示する（品川神社相当）", () => {
      render(
        <ShrineDetailArticle
          {...baseProps}
          factSection={{
            kind: "fact",
            heading: "神社について",
            deities: [],
            histories: [
              {
                history_type: "founding",
                history_type_label: "創始",
                title: "文治3年（1187年）の創始",
                content: "創始の内容",
                period_text: "文治3年（1187年）",
                sort_order: 0,
                displayState: "full",
              },
              {
                history_type: "historical_event",
                history_type_label: "歴史",
                title: "元応元年（1319年）の宇賀之売命奉祀",
                content: "1319年の内容",
                period_text: "元応元年（1319年）",
                sort_order: 1,
                displayState: "full",
              },
              {
                history_type: "historical_event",
                history_type_label: "歴史",
                title: "文明10年（1478年）の素盞嗚尊奉祀",
                content: "1478年の内容",
                period_text: "文明10年（1478年）",
                sort_order: 2,
                displayState: "full",
              },
            ],
          }}
        />,
      );

      expect(screen.getByText("文治3年（1187年）の創始")).toBeInTheDocument();
      expect(screen.getByText("元応元年（1319年）の宇賀之売命奉祀")).toBeInTheDocument();
      expect(screen.getByText("文明10年（1478年）の素盞嗚尊奉祀")).toBeInTheDocument();
      // 御祭神が無い場合は行を出さない
      expect(screen.queryByText("御祭神")).not.toBeInTheDocument();
      // Presentation Grouping（PR-B）: 同じhistory_type="historical_event"の2件は
      // 「歴史」という1つの共通見出しの下にまとまり、「創始」1件は別見出しの下に残る。
      // 見出し「歴史」は1つだけ（2枚のcardそれぞれの個別ラベルとしては重複表示しない）。
      expect(screen.getAllByText("歴史")).toHaveLength(1);
      expect(screen.getByText("創始")).toBeInTheDocument();
    });
  });

  describe("PR-N3: semantic Meaning teaser <-> analytics alignment (Guest/Free)", () => {
    const teaserBaseProps = {
      cardProps: {
        shrineId: 17,
        title: "乃木神社",
        href: "/shrines/17",
        imageUrl: null,
        badges: [],
        metaChips: [],
        address: "東京都港区赤坂",
      } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: [],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      sections: [],
      recommendationMeta: null,
      saveActionNode: null,
    };

    // A premium Meaning bundle whose items carry the semantic keys that
    // collectMeaningBlockCardIds() picks up (mirrors a payloadV2 premium block set).
    const premiumMeaningBundle = [
      {
        section: {
          kind: "meaning",
          heading: "この神社で受け取る意味",
          items: [
            { key: "consultation_summary", title: "相談の整理", body: "本文S" },
            { key: "shrine_meaning", title: "この神社の意味", body: "本文M" },
            { key: "action_meaning", title: "参拝の視点", body: "本文A" },
          ],
        },
      },
    ] as any;

    beforeEach(() => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: true, loading: false }); // Free (logged-in, not premium)
    });

    it("Free: 1つのPremium teaser surfaceだけを表示し、3 semantic teaserがすべてvisible / Premium full bodyは非表示", () => {
      render(
        <ShrineDetailArticle
          {...teaserBaseProps}
          premiumDisplaySections={premiumMeaningBundle}
          isPremiumActive={false}
        />,
      );
      openTab("ご縁");

      const surfaces = screen.getAllByTestId("shrine-detail-premium-teaser");
      expect(surfaces).toHaveLength(1);
      const surface = surfaces[0];

      // 各semantic CardIdに対応するvisible teaser（G2 Concierge承認copy再利用 + consultation_summary generic）
      expect(within(surface).getByText("この神社が選ばれた深い理由は、Premiumで読めます。")).toBeInTheDocument();
      expect(within(surface).getByText("参拝で意識することの意味づけは、Premiumで読めます。")).toBeInTheDocument();
      expect(within(surface).getByText("相談内容とのつながりの整理は、Premiumで読めます。")).toBeInTheDocument();

      // Premium full body(ShrineJudgeSection)はGuest/Freeでは描画されない
      expect(screen.queryByTestId("shrine-judge-section")).not.toBeInTheDocument();

      // CTAは1つだけ
      expect(within(surface).getAllByRole("link", { name: "この神社を選ぶ意味を深掘りする" })).toHaveLength(1);
    });

    it("Free: teaser surfaceが amber literal / border / heavy shadow を持たず、1 seam のまま（card stacking回帰なし）", () => {
      render(
        <ShrineDetailArticle
          {...teaserBaseProps}
          premiumDisplaySections={premiumMeaningBundle}
          isPremiumActive={false}
        />,
      );
      openTab("ご縁");
      const surface = screen.getByTestId("shrine-detail-premium-teaser");
      expect(surface.className).not.toMatch(/amber-\d/);
      expect(surface.className).not.toMatch(/\bborder\b/);
      expect(surface.className).not.toMatch(/shadow-\[/);
      expect(surface.className).toContain("bg-[var(--kt-color-premium-surface)]");
    });

    it("Free: 発火する semantic analytics event と visible teaser が一致する（event contract不変）", async () => {
      render(
        <ShrineDetailArticle
          {...teaserBaseProps}
          premiumDisplaySections={premiumMeaningBundle}
          isPremiumActive={false}
          recommendationInstanceId="ri-123"
        />,
      );

      openTab("ご縁");

      await waitFor(() => {
        // umbrella
        expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            event: "card_partial_view",
            cardId: "personal_meaning",
            source: "shrine_detail",
            accessLevel: "free",
            visibility: "teaser",
          }),
        );
        // semantic — event names / payload unchanged, still card_partial_view
        for (const cardId of ["consultation_summary", "shrine_meaning", "action_meaning"] as const) {
          expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
            expect.objectContaining({
              event: "card_partial_view",
              cardId,
              source: "shrine_detail",
              accessLevel: "free",
              visibility: "teaser",
              shrineId: 17,
            }),
          );
        }
      });

      // no card_teaser_view rename, no card_view for these on shrine_detail
      const calls = analyticsMocks.trackCardEvent.mock.calls.map(([p]: any[]) => p);
      expect(calls.some((p: any) => p.event === "card_teaser_view")).toBe(false);
      expect(
        calls.some(
          (p: any) => p.source === "shrine_detail" && p.event === "card_view" && p.cardId === "shrine_meaning",
        ),
      ).toBe(false);
    });

    it("Free: gated semantic keyが1つだけならその1 teaserのみ表示する", () => {
      render(
        <ShrineDetailArticle
          {...teaserBaseProps}
          premiumDisplaySections={[
            { section: { kind: "meaning", heading: "x", items: [{ key: "action_meaning", title: "t", body: "b" }] } },
          ] as any}
          isPremiumActive={false}
        />,
      );
      openTab("ご縁");
      const surface = screen.getByTestId("shrine-detail-premium-teaser");
      expect(within(surface).getByText("参拝で意識することの意味づけは、Premiumで読めます。")).toBeInTheDocument();
      expect(within(surface).queryByText("この神社が選ばれた深い理由は、Premiumで読めます。")).not.toBeInTheDocument();
      expect(within(surface).queryByText("相談内容とのつながりの整理は、Premiumで読めます。")).not.toBeInTheDocument();
    });

    it("Premium: teaser surfaceは表示されず、premium full sectionsが描画される", () => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: true, loading: false });
      render(
        <ShrineDetailArticle
          {...teaserBaseProps}
          premiumDisplaySections={premiumMeaningBundle}
          isPremiumActive
        />,
      );
      openTab("ご縁");
      expect(screen.queryByTestId("shrine-detail-premium-teaser")).not.toBeInTheDocument();
      expect(screen.getByTestId("shrine-judge-section")).toBeInTheDocument();
    });

    it("Free: CTA click analytics (premium_preview_click) は不変", () => {
      render(
        <ShrineDetailArticle
          {...teaserBaseProps}
          premiumDisplaySections={premiumMeaningBundle}
          isPremiumActive={false}
        />,
      );
      openTab("ご縁");
      const cta = screen.getByRole("link", { name: "この神社を選ぶ意味を深掘りする" });
      fireEvent.click(cta);
      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event: "premium_preview_click",
          cardId: "premium_preview",
          source: "shrine_detail",
          visibility: "teaser",
          ctaType: "continue_with_premium",
          shrineId: 17,
        }),
      );
    });
  });

  describe("Premium CTA auth-state alignment (RH3-2)", () => {
    const premiumMeaningBundle = [
      {
        section: {
          kind: "meaning",
          heading: "この神社で受け取る意味",
          items: [
            { key: "consultation_summary", title: "相談の整理", body: "本文S" },
            { key: "shrine_meaning", title: "この神社の意味", body: "本文M" },
            { key: "action_meaning", title: "参拝の視点", body: "本文A" },
          ],
        },
      },
    ] as any;

    const ctaBaseProps = {
      cardProps: {
        shrineId: 17,
        title: "乃木神社",
        href: "/shrines/17",
        imageUrl: null,
        badges: [],
        metaChips: [],
        address: "東京都港区赤坂",
      } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: [],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      sections: [],
      recommendationMeta: null,
      saveActionNode: null,
      premiumDisplaySections: premiumMeaningBundle,
      isPremiumActive: false,
    };

    it("anonymous (guestMode=true): login CTA と returnTo=/billing/upgrade を維持し、free copy は出さない", () => {
      // Even if the client heuristic somehow reads logged-in, the SSR signal wins.
      authMock.useAuth.mockReturnValue({ isLoggedIn: true, loading: false });

      render(<ShrineDetailArticle {...(ctaBaseProps as any)} guestMode={true} />);
      openTab("ご縁");

      const surface = screen.getByTestId("shrine-detail-premium-teaser");
      const cta = within(surface).getByRole("link", { name: "ログインして意味を深掘りする" });
      const href = cta.getAttribute("href") ?? "";
      expect(href).toContain("/auth/login");
      expect(decodeURIComponent(href)).toContain("returnTo=/billing/upgrade");
      expect(
        within(surface).queryByRole("link", { name: "この神社を選ぶ意味を深掘りする" }),
      ).not.toBeInTheDocument();
    });

    it("authenticated free (guestMode=false): upgrade copy と /billing/upgrade へ直接遷移。login route を通らない", () => {
      // The core bug: AuthProvider does not hydrate on /shrines/[id], so the
      // client heuristic can report guest. The SSR guestMode=false must still
      // produce the authenticated Free CTA.
      authMock.useAuth.mockReturnValue({ isLoggedIn: false, loading: false });

      render(<ShrineDetailArticle {...(ctaBaseProps as any)} guestMode={false} />);
      openTab("ご縁");

      const surface = screen.getByTestId("shrine-detail-premium-teaser");
      const cta = within(surface).getByRole("link", { name: "この神社を選ぶ意味を深掘りする" });
      expect(cta.getAttribute("href")).toBe("/billing/upgrade");
      expect(cta.getAttribute("href")).not.toContain("/auth/login");
      expect(
        within(surface).queryByRole("link", { name: "ログインして意味を深掘りする" }),
      ).not.toBeInTheDocument();
    });

    it("premium: upgrade CTA を出さず、Premium full body を表示する", () => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: true, loading: false });

      render(<ShrineDetailArticle {...(ctaBaseProps as any)} guestMode={false} isPremiumActive />);
      openTab("ご縁");

      expect(screen.queryByTestId("shrine-detail-premium-teaser")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "ログインして意味を深掘りする" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "この神社を選ぶ意味を深掘りする" }),
      ).not.toBeInTheDocument();
      expect(screen.getByTestId("shrine-judge-section")).toBeInTheDocument();
    });

    it("Premium content boundary: authenticated free では Premium full body が漏れない（teaser のみ）", () => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: false, loading: false });

      render(<ShrineDetailArticle {...(ctaBaseProps as any)} guestMode={false} />);
      openTab("ご縁");

      expect(screen.getByTestId("shrine-detail-premium-teaser")).toBeInTheDocument();
      expect(screen.queryByTestId("shrine-judge-section")).not.toBeInTheDocument();
    });

    it("Analytics regression: premium_preview_click の event / cardId / source / ctaType / visibility は不変", () => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: false, loading: false });

      render(<ShrineDetailArticle {...(ctaBaseProps as any)} guestMode={false} />);
      openTab("ご縁");

      const cta = screen.getByRole("link", { name: "この神社を選ぶ意味を深掘りする" });
      fireEvent.click(cta);

      expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          event: "premium_preview_click",
          cardId: "premium_preview",
          source: "shrine_detail",
          visibility: "teaser",
          ctaType: "continue_with_premium",
          accessLevel: "free",
          shrineId: 17,
        }),
      );
    });

    it("guestMode 未指定なら従来どおり client useAuth() にフォールバックする", () => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: true, loading: false });

      render(<ShrineDetailArticle {...(ctaBaseProps as any)} />);
      openTab("ご縁");

      const surface = screen.getByTestId("shrine-detail-premium-teaser");
      expect(
        within(surface).getByRole("link", { name: "この神社を選ぶ意味を深掘りする" }),
      ).toBeInTheDocument();
    });
  });

  describe("PR-N3b: recommendation_meta in the Evidence layer", () => {
    const rmBaseProps = {
      cardProps: {
        shrineId: 17,
        title: "乃木神社",
        href: "/shrines/17",
        imageUrl: null,
        badges: [],
        metaChips: [],
        address: "東京都港区赤坂",
      } as any,
      heroImageUrl: null,
      heroMeaningCopy: null,
      benefitLabels: [],
      tags: [],
      publicGoshuinsPreview: [],
      publicGoshuinsViewAllHref: "",
      sections: [],
      saveActionNode: null,
    };

    const rm = {
      rankTitle: "1位との違い",
      rankBody: "1位とは相談テーマの重なりの強さが少し違います。",
      rankComparison: { is_top: false, gap_from_top: 0.42 },
    };

    beforeEach(() => {
      authMock.useAuth.mockReturnValue({ isLoggedIn: true, loading: false });
    });

    it("rankTitle && rankBody がある場合、Evidence surfaceとして title / body を表示する", () => {
      render(<ShrineDetailArticle {...rmBaseProps} recommendationMeta={rm} isPremiumActive={false} />);

      const surface = screen.getByTestId("shrine-detail-recommendation-meta");
      expect(within(surface).getByText("1位との違い")).toBeInTheDocument();
      expect(within(surface).getByText("1位とは相談テーマの重なりの強さが少し違います。")).toBeInTheDocument();
      expect(within(surface).getByText("1位との差: 0.42")).toBeInTheDocument();
    });

    it("recommendationMeta が null / body 欠落なら表示しない（既存fallback非破壊）", () => {
      const { rerender } = render(
        <ShrineDetailArticle {...rmBaseProps} recommendationMeta={null} isPremiumActive={false} />,
      );
      expect(screen.queryByTestId("shrine-detail-recommendation-meta")).not.toBeInTheDocument();

      rerender(
        <ShrineDetailArticle
          {...rmBaseProps}
          recommendationMeta={{ rankTitle: "1位との違い", rankBody: null } as any}
          isPremiumActive={false}
        />,
      );
      expect(screen.queryByTestId("shrine-detail-recommendation-meta")).not.toBeInTheDocument();
    });

    it.each([
      ["free", false],
      ["premium", true],
    ])("%s: data がある場合は同じ Evidence contract で表示する", (_label, isPremiumActive) => {
      render(<ShrineDetailArticle {...rmBaseProps} recommendationMeta={rm} isPremiumActive={isPremiumActive as boolean} />);
      expect(screen.getByTestId("shrine-detail-recommendation-meta")).toBeInTheDocument();
      expect(screen.getByText("1位との違い")).toBeInTheDocument();
    });

    it("既存の recommendation_meta card_view event が payload 不変で発火し続ける（新規eventなし）", async () => {
      render(<ShrineDetailArticle {...rmBaseProps} recommendationMeta={rm} isPremiumActive={false} />);
      openTab("ご縁");

      await waitFor(() => {
        expect(analyticsMocks.trackCardEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            event: "card_view",
            cardId: "recommendation_meta",
            source: "shrine_detail",
            accessLevel: "free",
            visibility: "visible",
            shrineId: 17,
          }),
        );
      });

      const rmCalls = analyticsMocks.trackCardEvent.mock.calls
        .map(([p]: any[]) => p)
        .filter((p: any) => p.cardId === "recommendation_meta");
      expect(rmCalls).toHaveLength(1);
      expect(rmCalls[0].event).toBe("card_view");
    });

    it("DOM順: Meaning（context_reason）の後、Deep Dive の前の Evidence 領域に置かれる", () => {
      render(
        <ShrineDetailArticle
          {...rmBaseProps}
          freeDisplaySections={[{ tier: "free", layer: "context", section: { kind: "reason" } }] as any}
          premiumDisplaySections={[]}
          recommendationMeta={rm}
          isPremiumActive={false}
        />,
      );

      const meaning = screen.getByTestId("shrine-reason-section");
      const rmSurface = screen.getByTestId("shrine-detail-recommendation-meta");
      const deepDive = screen.getByText("この神社について質問する");

      expect(meaning.compareDocumentPosition(rmSurface) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(rmSurface.compareDocumentPosition(deepDive) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("弱い階層: borderless / no amber / no shadow / no premium accent（standalone promotional card ではない）", () => {
      render(<ShrineDetailArticle {...rmBaseProps} recommendationMeta={rm} isPremiumActive={false} />);
      const surface = screen.getByTestId("shrine-detail-recommendation-meta");
      expect(surface.className).not.toMatch(/amber-\d/);
      expect(surface.className).not.toMatch(/\bborder\b/);
      expect(surface.className).not.toMatch(/shadow-\[/);
      expect(surface.className).not.toContain("bg-[var(--kt-color-premium-surface)]");
      expect(surface.className).not.toContain("bg-[var(--kt-color-premium-accent)]");
      // heading is subordinate (<h3>, muted)
      const heading = within(surface).getByText("1位との違い");
      expect(heading.tagName).toBe("H3");
      expect(heading.className).toContain("text-[var(--kt-color-text-muted)]");
    });
  });
});
