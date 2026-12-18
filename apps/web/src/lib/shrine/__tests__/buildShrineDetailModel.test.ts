// apps/web/src/lib/shrine/__tests__/buildShrineDetailModel.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildShrineDetailModel } from "../buildShrineDetailModel";

vi.mock("@/components/shrine/buildShrineCardProps", () => ({
  buildShrineCardProps: vi.fn((shrine: any) => ({
    cardProps: {
      title: shrine.name ?? `神社 #${shrine.id}`,
      imageUrl: "https://example.com/card.jpg",
    },
  })),
}));

vi.mock("@/lib/shrine/getBenefitLabels", () => ({
  getBenefitLabels: vi.fn(() => ["開運", "厄除け", "金運"]),
}));

vi.mock("@/lib/shrine/buildShrineExplanation", () => ({
  buildShrineExplanation: vi.fn(() => ({
    title: "説明",
    summary: "説明サマリ",
  })),
}));

vi.mock("@/lib/shrine/buildShrineJudge", () => ({
  buildShrineJudge: vi.fn(() => ({
    score: 4,
    label: "おすすめ",
  })),
}));

vi.mock("@/lib/nav/buildShrineHref", () => ({
  buildShrineHref: vi.fn((id: number, args?: { subpath?: string; query?: Record<string, string> }) => {
    const subpath = args?.subpath ? `/${args.subpath}` : "";
    const query = args?.query ? `?${new URLSearchParams(args.query).toString()}` : "";
    return `/shrines/${id}${subpath}${query}`;
  }),
}));

const shrineStub = {
  id: 101,
  name: "三峯神社",
  kana: "みつみねじんじゃ",
  address: "埼玉県秩父市三峰298-1",
  description: "強いご神気で知られる神社",
  image_url: "https://example.com/shrine.jpg",
  website_url: "https://example.com",
  access: "西武秩父駅からバス",
  business_hours: "9:00-17:00",
  closed_days: null,
  parking_info: null,
  prefecture: "埼玉県",
  city: "秩父市",
  latitude: 35.909,
  longitude: 138.925,
  goshuin_available: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  benefits: [],
  types: [],
} as any;

const publicGoshuinsStub = [
  {
    id: 1,
    image_url: "https://example.com/goshuin-latest.jpg",
    created_at: "2026-03-01T10:00:00Z",
  },
  {
    id: 2,
    image_url: "https://example.com/goshuin-old.jpg",
    created_at: "2026-02-01T10:00:00Z",
  },
] as any[];

const conciergeBreakdownStub = {
  matched_need_tags: ["courage", "money"],
  score_need: 2,
  score_element: 1,
  score_popular: 0.8,
  score_total: 2.6,
  weights: {
    element: 0.6,
    need: 0.3,
    popular: 0.1,
  },
} as any;

describe("buildShrineDetailModel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("concierge文脈で conciergeDeepReason があれば proposalLead / proposalWhy / judgeSection.items を優先する", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: publicGoshuinsStub,
      conciergeBreakdown: conciergeBreakdownStub,
      conciergeReason: "旧来の理由文です",
      conciergeDeepReason: {
        interpretation: "迷いが長い時は、まず流れを切り替える視点が必要です。",
        shrineMeaning: "三峯神社は、停滞を断ち切る節目として置きやすい神社です。",
        action: "先延ばしを止めて一歩を決める参拝に向いています。",
        short: "止まった流れを動かす",
      },
      conciergeMode: "need",
      ctx: "concierge",
      tid: "thread-1",
    });

    expect(result.proposal).toBe("今回の相談の整理");
    expect(result.proposalLead).toBe("迷いが長い時は、まず流れを切り替える視点が必要です。");

    expect(result.proposalWhy).toEqual([
      {
        label: "相談との一致",
        text: "迷いが長い時は、まず流れを切り替える視点が必要です。",
      },
      {
        label: "上位になった理由",
        text: "今回は『前進』のテーマとの一致が強く、他候補と比べても行動のきっかけを持ちやすい候補として上位に入りました。",
      },
      {
        label: "他候補との差",
        text: "三峯神社は、今回の候補の中でも行動のきっかけを持ちやすい候補です。",
      },
    ]);
    expect(result.rankReason).toBe(
      "今回は『前進』のテーマとの一致が強く、他候補と比べても行動のきっかけを持ちやすい候補として上位に入りました。",
    );

    expect(result.judgeSection.lead).toBe("迷いが長い時は、まず流れを切り替える視点が必要です。");

    expect(result.judgeSection.items).toEqual([
      {
        key: "meaning",
        title: "この神社と今の状態の重なり",
        body: "三峯神社は、停滞を断ち切る節目として置きやすい神社です。",
      },
      {
        key: "action",
        title: "参拝するときの視点",
        body: "先延ばしを止めて一歩を決める参拝に向いています。",
      },
    ]);
  });

  it("meaningSection と actionSection を独立したsectionとして分離する", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: publicGoshuinsStub,
      conciergeBreakdown: conciergeBreakdownStub,
      conciergeDeepReason: {
        interpretation: "迷いが長い時は、まず流れを切り替える視点が必要です。",
        shrineMeaning: "三峯神社は、停滞を断ち切る節目として置きやすい神社です。",
        action: "先延ばしを止めて一歩を決める参拝に向いています。",
        short: "止まった流れを動かす",
      },
      conciergeMode: "need",
      ctx: "concierge",
      tid: "thread-1",
    });

    expect(result.meaningSection).toEqual({
      kind: "meaning",
      heading: "この神社で受け取る意味",
      lead: undefined,
      items: [
        {
          key: "meaning",
          title: "この神社と今の状態の重なり",
          body: "三峯神社は、停滞を断ち切る節目として置きやすい神社です。",
        },
      ],
    });

    expect(result.actionSection).toEqual({
      kind: "action",
      heading: "参拝するときの視点",
      items: [
        {
          key: "action",
          title: "参拝するときの視点",
          body: "先延ばしを止めて一歩を決める参拝に向いています。",
        },
      ],
    });

    const premiumKinds = result.premiumDisplaySections.map((item: { section: { kind: string } }) => item.section.kind);
    expect(premiumKinds).toEqual(["proposal", "reason", "meaning", "action"]);
  });

  it("concierge文脈でも conciergeDeepReason が無ければ従来ロジックへフォールバックする", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: publicGoshuinsStub,
      conciergeBreakdown: conciergeBreakdownStub,
      conciergeReason: "旧来の理由文です",
      conciergeMode: "need",
      ctx: "concierge",
      tid: "thread-1",
    });

    expect(result.proposal).toBe("今回の相談の整理");
    expect(result.proposalLead).toBe("旧来の理由文です");

    expect(result.proposalWhy).toEqual([
      {
        label: "上位になった理由",
        text: "今回は『前進』のテーマとの一致が強く、他候補と比べても行動のきっかけを持ちやすい候補として上位に入りました。",
      },
      {
        label: "他候補との差",
        text: "三峯神社は、今回の候補の中でも行動のきっかけを持ちやすい候補です。",
      },
    ]);

    expect(result.judgeSection.lead).toBe("旧来の理由文です");
    expect(result.judgeSection.items).toEqual([
      {
        key: "lead",
        title: "主軸",
        body: "今回の相談では、今の状態を整えたい意図が主軸にあります。",
      },
      {
        key: "reason",
        title: "相談との一致",
        body: "相談内容に近い要素が見られます。",
      },
      {
        key: "goriyaku",
        title: "この神社のご利益",
        body: "開運・厄除け・金運のご利益が、今回の相談内容に近い方向です。",
      },
      {
        key: "secondary",
        title: "補助的な方向性",
        body: "主軸を補う方向性があります。",
      },
      {
        key: "rank",
        title: "上位になった理由",
        body: "今回の候補の中でも、「前に進むきっかけ」のテーマとの一致が最も強い候補です。",
      },
    ]);
    expect(result.rankReason).toBe(
      "今回は『前進』のテーマとの一致が強く、他候補と比べても行動のきっかけを持ちやすい候補として上位に入りました。",
    );
    expect(result.explanation.rankReason).toBe(
      "今回は『前進』のテーマとの一致が強く、他候補と比べても行動のきっかけを持ちやすい候補として上位に入りました。",
    );
  });

  it("map文脈では conciergeDeepReason があっても従来表示を優先する", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: publicGoshuinsStub,
      conciergeBreakdown: conciergeBreakdownStub,
      conciergeReason: "旧来の理由文です",
      conciergeDeepReason: {
        interpretation: "これは map では使われないはず",
        shrineMeaning: "これは map では使われないはず",
        action: "これは map では使われないはず",
        short: "短句",
      },
      conciergeMode: "need",
      ctx: "map",
    });

    expect(result.proposal).toBe("流れを立て直し、次の一歩を決めたい時の参拝先");
    expect(result.proposalLead).toBe("今の状態を整理すると、まず向き合うべきテーマがあります。");

    expect(result.proposalWhy).toEqual([
      {
        label: "相談との一致",
        text: "今回の相談の中心にある「前進のきっかけ」のテーマと、この神社の「開運」の性質が重なるため、この神社が候補に入っています。",
      },
      {
        label: "神社のご利益",
        text: "三峯神社は開運・厄除け・金運に関わるご利益で知られ、止まっている流れを動かし始める節目や、背中を押す場として据えやすい神社です。",
      },
      {
        label: "補助的な一致",
        text: "三峯神社のご利益や性質も、「金運」の観点で補助的に重なっています。",
      },
      {
        label: "上位になった理由",
        text: "今回の候補の中でも、「前に進むきっかけ」のテーマとの一致が最も強い候補です。",
      },
      {
        label: "他候補との差",
        text: "三峯神社は、今回の候補の中でも行動のきっかけを持ちやすい候補です。",
      },
    ]);

    expect(result.judgeSection.lead).toBe("今の状態を整理すると、まず向き合うべきテーマがあります。");
  });
  it("explanation に proposal / judgeSection / rankReason を集約する", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: [],
      conciergeBreakdown: conciergeBreakdownStub,
      conciergeMode: "need",
      ctx: "map",
    });

    expect(result.explanation).toBeDefined();
    expect(result.explanation.proposal).toBe(result.proposal);
    expect(result.explanation.proposalLead).toBe(result.proposalLead);
    expect(result.explanation.proposalWhy).toEqual(result.proposalWhy);
    expect(result.explanation.judgeSection).toEqual(result.judgeSection);
    expect(result.explanation.rankReason).toBe(result.rankReason);
  });

  it("代表写真があれば御朱印より優先する", () => {
    const photo = { url: "https://example.com/signed", creator: "作者" };
    const result = buildShrineDetailModel({ shrine: { ...shrineStub, representative_photo: photo }, publicGoshuins: publicGoshuinsStub });
    expect(result.heroImageUrl).toBe(photo.url);
    expect(result.heroImageSource).toBe("representative_photo");
    expect(result.representativePhoto).toEqual(photo);
    expect(result.publicGoshuinsPreview.length).toBeGreaterThan(0);
  });

  it("heroImageUrl は最新の public goshuin を優先する", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: publicGoshuinsStub,
      ctx: "map",
    });

    expect(result.heroImageUrl).toBe("https://example.com/goshuin-latest.jpg");
  });

  it("goshuin 一覧 href に ctx と tid を引き継ぐ", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: [],
      ctx: "concierge",
      tid: "thread-xyz",
    });

    expect(result.publicGoshuinsViewAllHref).toBe("/shrines/101/goshuins?ctx=concierge&tid=thread-xyz");
  });

  it("career + courage では仕事や転機に向き合う参拝先になる", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        id: 102,
        name: "乃木神社",
      } as any,
      publicGoshuins: [],
      conciergeBreakdown: {
        matched_need_tags: ["career", "courage"],
      } as any,
      ctx: "map",
    });

    expect(result.proposal).toBe("仕事や転機に向き合う参拝先");
    expect(result.proposalWhy[0]).toEqual({
      label: "相談との一致",
      text: "今回の相談の中心にある「前進のきっかけ」のテーマと、この神社の「開運」の性質が重なるため、この神社が候補に入っています。",
    });
  });

  it("mental + rest では気持ちを整えて休息したい時の参拝先になる", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        id: 103,
        name: "伊勢神宮（内宮）",
      } as any,
      publicGoshuins: [],
      conciergeBreakdown: {
        matched_need_tags: ["mental", "rest"],
      } as any,
      ctx: "map",
    });

    expect(result.proposal).toBe("気持ちを整えて休息したい時の参拝先");
    expect(result.proposalWhy[0]).toEqual({
      label: "相談との一致",
      text: "今回の相談の中心にある「気持ちの立て直し」のテーマと、この神社の「開運」の性質が重なるため、この神社が候補に入っています。",
    });
  });

  it("love では良縁を願う参拝先になる", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        id: 104,
        name: "神社L",
      } as any,
      publicGoshuins: [],
      conciergeBreakdown: {
        matched_need_tags: ["love"],
      } as any,
      ctx: "map",
    });

    expect(result.proposal).toBe("良縁を願う参拝先");
    expect(result.proposalWhy[0]).toEqual({
      label: "相談との一致",
      text: "今回の相談の中心にある「関係性」のテーマと、この神社の「開運」の性質が重なるため、この神社が候補に入っています。",
    });
  });

  it("study では学業や合格に集中したい時の参拝先になる", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        id: 105,
        name: "乃木神社",
      } as any,
      publicGoshuins: [],
      conciergeBreakdown: {
        matched_need_tags: ["study"],
      } as any,
      ctx: "map",
    });

    expect(result.proposal).toBe("学業や合格に集中したい時の参拝先");
    expect(result.proposalWhy[0]).toEqual({
      label: "相談との一致",
      text: "今回の相談の中心にある「学業」のテーマと、この神社の「開運」の性質が重なるため、この神社が候補に入っています。",
    });
  });

  it("money × quiet では神社のご利益文が quiet 向けになる", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        id: 106,
        name: "伊勢神宮（内宮）",
      } as any,
      publicGoshuins: [],
      conciergeBreakdown: {
        matched_need_tags: ["money"],
      } as any,
      ctx: "map",
    });

    expect(result.proposalWhy[1]).toEqual({
      label: "神社のご利益",
      text: "伊勢神宮（内宮）は開運・厄除け・金運に関わるご利益で知られ、金運や巡りを焦らず整え直したい段階で判断材料にしやすい神社です。",
    });
  });

  it("mode=compat では judgeSection が相性ベースになる", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: [],
      conciergeMode: "compat",
      conciergeExplanationPayload: {
        primary_reason: {
          label_ja: "生年月日との相性",
        },
        secondary_reasons: [],
      } as any,
      ctx: "map",
    });

    expect(result.judgeSection.disclosureTitle).toBe("相性の根拠");
    expect(result.judgeSection.title).toBe("今回の相性に応じた参拝先");
    expect(result.judgeSection.items[0]).toEqual({
      key: "compat",
      title: "生年月日との相性",
      body: "今回の提案では、生年月日との相性を主軸に候補を整理しています。",
    });
  });

  it("mode=need では judgeSection が相談ベースになる", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: [],
      conciergeMode: "need",
      conciergeExplanationPayload: {
        primary_need_label_ja: "金運",
        primary_reason: {
          label_ja: "金運",
        },
        secondary_reasons: [{ label_ja: "前進・後押し" }],
      } as any,
      ctx: "map",
    });

    expect(result.judgeSection.disclosureTitle).toBe("おすすめの根拠");
    expect(result.judgeSection.title).toBe("今回の相談に応じた参拝先");
    expect(result.judgeSection.items[0]).toEqual({
      key: "lead",
      title: "主軸",
      body: "今回の相談では、金運に関わる悩みが主軸にあります。",
    });
  });

  it("public goshuin が無いときは cardProps.imageUrl を heroImageUrl に使う", () => {
    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: [],
      ctx: "map",
    });

    expect(result.heroImageUrl).toBe("https://example.com/card.jpg");
  });

  describe("recommendationReasonV4Detail(Fact/Interpretation/Action)", () => {
    // 主な根拠(is_primary)が意味の一致を表す種類(推薦の根拠になる)。
    // 主な根拠が意味の一致で、相談と一致したご利益は「縁結び」。
    const AUTHORITY_REASON_FACTS = [
      { type: "need_tag", label: "love", evidence: [], score: 1, is_primary: true, matched_benefit_names: ["縁結び"] },
    ];

    it("structured Factありの場合、旧reasonSection/meaningSection/actionSectionを重複させずV4のsectionに置き換える", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeDeepReason: {
          interpretation: "旧型の相談との一致文",
          shrineMeaning: "旧型のこの神社で受け取る意味",
          action: "旧型の参拝するときの視点",
          short: "短句",
        },
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: "住所情報", goriyaku: "縁結び", history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "参拝するときの視点(V4)" },
        },
        recommendationReasonFacts: AUTHORITY_REASON_FACTS,
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      const kinds = premiumSections.map((section: any) => section.kind);
      expect(kinds).toEqual(["proposal", "reason", "meaning", "action"]);

      const reasonSection = premiumSections.find((section: any) => section.kind === "reason");
      expect(reasonSection.heading).toBe("選ばれた背景");
      expect(reasonSection.groups[0].items).toEqual(["縁結び"]);
      expect(JSON.stringify(reasonSection)).not.toContain("住所情報");
      expect(JSON.stringify(reasonSection)).not.toContain("旧型");

      const meaningSection = premiumSections.find((section: any) => section.kind === "meaning");
      expect(meaningSection.heading).toBe("今回の相談との意味");
      expect(meaningSection.items[0].body).toBe("今回の相談との意味(V4)");
      expect(JSON.stringify(meaningSection)).not.toContain("旧型");

      const actionSection = premiumSections.find((section: any) => section.kind === "action");
      expect(actionSection.heading).toBe("参拝するときの視点");
      expect(actionSection.items[0].body).toBe("参拝するときの視点(V4)");
      expect(JSON.stringify(actionSection)).not.toContain("旧型");
    });

    // App-wide Evidence & Dark UI Regression Audit Bug-1: deity/shrine_historyはExplanation-only
    // Knowledge Fact(Rank/Eligibilityに一切寄与しない)であり、「選ばれた背景」
    // (Recommendation reason)へ混入させてはならない。既存fixtureで実際に再現していた
    // (deityが勝ちfactになりそのまま「選ばれた背景」へ表示されていた)ケース。
    it("Bug-1: Explanation-only Fact(deity)は「選ばれた背景」に混入せず「この神社について」へ分離される", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: "武神", shrine_history: null, place_context: "住所情報", goriyaku: null, history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "参拝するときの視点(V4)" },
        },
        // 主な根拠が意味の一致でも、御祭神は推薦の根拠ではない。
        recommendationReasonFacts: AUTHORITY_REASON_FACTS,
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);

      // 御祭神(Explanation-only)は「選ばれた背景」に入れない。「選ばれた背景」は、御祭神の有無に
      // 関係なく、相談と一致したご利益(matched_benefit_names)だけで作る。
      const reasonSections = premiumSections.filter((section: any) => section.kind === "reason");
      const backgroundSection = reasonSections.find((section: any) => section.heading === "選ばれた背景");
      expect(backgroundSection.groups[0].title).toBe("相談と重なったご利益");
      expect(backgroundSection.groups[0].items).toEqual(["縁結び"]);
      expect(JSON.stringify(backgroundSection)).not.toContain("武神");

      // 「武神」自体は表示価値を保つが、Recommendation reasonではなく「この神社について」として分離される。
      const explanationOnlySection = premiumSections.find(
        (section: any) => section.kind === "reason" && section.heading === "この神社について",
      );
      expect(explanationOnlySection).toBeDefined();
      expect(explanationOnlySection.groups[0].title).toBe("神社の由緒・御祭神");
      expect(explanationOnlySection.groups[0].items).toEqual(["武神"]);
      expect(premiumSections.some((section: any) => section.heading === "参考情報")).toBe(false);

      // interpretation/actionはV4のまま正しく表示される(factTextがnullでも他は独立して機能する)。
      const meaningSection = premiumSections.find((section: any) => section.kind === "meaning");
      expect(meaningSection.items[0].body).toBe("今回の相談との意味(V4)");
      const actionSection = premiumSections.find((section: any) => section.kind === "action");
      expect(actionSection.items[0].body).toBe("参拝するときの視点(V4)");
    });

    it("Bug-1: Ranking Evidence(goriyaku)のみで主な根拠が意味の一致の場合は「選ばれた背景」に残り、「この神社について」は生成されない", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: "縁結び", history_theme: null },
          interpretation: { text: "" },
          action: { text: "" },
        },
        recommendationReasonFacts: AUTHORITY_REASON_FACTS,
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      const reasonSection = premiumSections.find((section: any) => section.kind === "reason");
      expect(reasonSection.heading).toBe("選ばれた背景");
      expect(reasonSection.groups[0].items).toEqual(["縁結び"]);
      expect(premiumSections.some((section: any) => section.heading === "この神社について")).toBe(false);
      expect(premiumSections.some((section: any) => section.heading === "参考情報")).toBe(false);
    });

    it.each([
      ["主な根拠が意味の一致でない(element)", [{ type: "element", label: "element", evidence: [], score: 1, is_primary: true }]],
      ["reason_factsが無い(根拠が分からない)", null],
      ["is_primaryが無い(根拠が分からない)", [{ type: "need_tag", label: "love", evidence: [], score: 1 }]],
    ])("%s場合、goriyakuは「選ばれた背景」に出さず「この神社について」に出す", (_case, reasonFacts) => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: "縁結び", history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "" },
        },
        recommendationReasonFacts: reasonFacts,
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      const headings = premiumSections.map((section: any) => section.heading);
      expect(headings).not.toContain("選ばれた背景");
      expect(headings).not.toContain("参考情報");
      const aboutSection = premiumSections.find((section: any) => section.heading === "この神社について");
      expect(aboutSection.groups[0].title).toBe("ご利益");
      expect(aboutSection.groups[0].items).toEqual(["縁結び"]);
    });

    it("主な根拠が意味の一致でないとき、history_themeも「この神社について」に出す", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: null, history_theme: "再出発" },
          interpretation: { text: "" },
          action: { text: "" },
        },
        recommendationReasonFacts: [{ type: "visit_style", label: "visit_style", evidence: [], score: 1, is_primary: true }],
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      expect(premiumSections.map((section: any) => section.heading)).not.toContain("選ばれた背景");
      const aboutSection = premiumSections.find((section: any) => section.heading === "この神社について");
      expect(aboutSection.groups[0].title).toBe("歴史のテーマ");
      expect(aboutSection.groups[0].items).toEqual(["再出発"]);
    });

    it("Bug-1: Ranking Evidence(goriyaku)とExplanation-only Fact(deity)が両方存在する場合は混ざらない(deityは勝ちfactにならない)", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: "武神", shrine_history: null, place_context: null, goriyaku: "縁結び", history_theme: null },
          interpretation: { text: "" },
          action: { text: "" },
        },
        recommendationReasonFacts: AUTHORITY_REASON_FACTS,
      });

      // 優先順位はreasonV4FactPriority.ts(deity > shrine_history > goriyaku > history_theme)の
      // まま変更していない -- deityが勝ちfactとなるため、goriyakuは今回このcandidateからは
      // 表示されない(Priorityの再決定はスコープ外)。ただし勝ちfactがExplanation-onlyである
      // ため、少なくとも「選ばれた背景」へは混入しないことを確認する。
      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      const reasonHeadings = premiumSections
        .filter((section: any) => section.kind === "reason")
        .map((section: any) => section.heading);
      // 「選ばれた背景」は一致したご利益だけ。御祭神は入らない。
      const backgroundSection = premiumSections.find((section: any) => section.heading === "選ばれた背景");
      expect(backgroundSection.groups[0].items).toEqual(["縁結び"]);
      expect(JSON.stringify(backgroundSection)).not.toContain("武神");
      expect(reasonHeadings).toContain("この神社について");
      expect(reasonHeadings).not.toContain("参考情報");
      const explanationOnlySection = premiumSections.find((section: any) => section.heading === "この神社について");
      expect(explanationOnlySection.groups[0].items).toEqual(["武神"]);
    });

    describe("確認済みの御祭神データとの重なり(「神社について」と「この神社について」)", () => {
      const knowledgeDeity = {
        display_name: "八幡大神",
        sort_order: 1,
        verification_status: "verified",
        confidence: "high",
        sources: [],
      };
      const buildWithShrine = (shrine: any) =>
        buildShrineDetailModel({
          shrine,
          publicGoshuins: publicGoshuinsStub,
          conciergeBreakdown: conciergeBreakdownStub,
          conciergeMode: "need",
          ctx: "concierge",
          tid: "thread-1",
          recommendationReasonV4Detail: {
            reason_text: "reason_text",
            fact: { deity: "八幡大神", shrine_history: null, place_context: null, goriyaku: "勝運", history_theme: null },
            interpretation: { text: "今回の相談との意味(V4)" },
            action: { text: "" },
          },
          recommendationReasonFacts: AUTHORITY_REASON_FACTS,
        });

      it("確認済みの御祭神データがある神社では、「この神社について」に御祭神を出さない(「神社について」に任せる)", () => {
        const result = buildWithShrine({ ...shrineStub, deities: [knowledgeDeity], histories: [] });

        const headings = result.sections.map((section: any) => section.heading);
        expect(headings).not.toContain("この神社について");
        // 御祭神がある神社でも、一致したご利益があれば「選ばれた背景」を出す(御祭神は入らない)。
        const backgroundSection = result.sections.find((section: any) => section.heading === "選ばれた背景") as any;
        expect(backgroundSection.groups[0].items).toEqual(["縁結び"]);
        expect(JSON.stringify(backgroundSection)).not.toContain("八幡大神");
        // 前からある「神社について」(確認済みのデータ)は sections とは別の factSection で返る。
        expect(result.factSection?.heading).toBe("神社について");
        expect(JSON.stringify(result.factSection)).toContain("八幡大神");
        // 御祭神は「神社について」の1か所にだけ出る。
        const aboutSections = result.sections.filter((section: any) => section.heading === "この神社について");
        expect(JSON.stringify(aboutSections)).not.toContain("八幡大神");
      });

      it("確認済みのデータが無い神社では、「この神社について」に古い項目の御祭神を出す", () => {
        const result = buildWithShrine({ ...shrineStub, deities: [], histories: [] });

        const aboutSection = result.sections.find((section: any) => section.heading === "この神社について") as any;
        expect(aboutSection).toBeDefined();
        expect(aboutSection.groups[0].title).toBe("神社の由緒・御祭神");
        expect(aboutSection.groups[0].items).toEqual(["八幡大神"]);
        // 確認済みのデータが無いので、前からある「神社について」は出ない(御祭神は1か所だけ)。
        expect(result.factSection).toBeNull();
      });
    });

    it("「選ばれた背景」には相談と一致したご利益だけを出し、fact.goriyaku の全部は出さない", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: "勝運・厄除け・家内安全", history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "" },
        },
        recommendationReasonFacts: [
          { type: "text_hint", label: "mental", evidence: [], score: 2, is_primary: true, matched_benefit_names: ["厄除け"] },
        ],
      });

      const backgroundSection = result.sections.find((section: any) => section.heading === "選ばれた背景") as any;
      expect(backgroundSection.groups).toEqual([{ title: "相談と重なったご利益", items: ["厄除け"] }]);
      expect(JSON.stringify(backgroundSection)).not.toContain("勝運");
    });

    it("神社詳細の見出しに丸数字(①〜④)を入れない", () => {
      const v4 = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeDeepReason: {
          interpretation: "旧型の相談との一致文",
          shrineMeaning: "旧型のこの神社で受け取る意味",
          action: "旧型の参拝するときの視点",
          short: "短句",
        },
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonDetail: { consultationSummary: "相談の整理" },
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: "縁結び", history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "参拝するときの視点(V4)" },
        },
        recommendationReasonFacts: AUTHORITY_REASON_FACTS,
      });
      const legacy = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeReason: "旧型の理由",
        conciergeDeepReason: {
          interpretation: "旧型の相談との一致文",
          shrineMeaning: "旧型のこの神社で受け取る意味",
          action: "旧型の参拝するときの視点",
          short: "短句",
        },
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
      });

      const headings = [...v4.sections, ...legacy.sections].map((section: any) => section.heading);
      // 補足の見出し(以前は「⑤ 補足（象徴・ご利益）」)も含めて確かめる。
      expect(headings).toContain("補足（象徴・ご利益）");
      expect(headings).toEqual(expect.arrayContaining(["選ばれた背景", "今回の相談との意味", "参拝するときの視点"]));
      for (const heading of headings) {
        expect(heading).not.toMatch(/[①②③④⑤⑥⑦⑧⑨]/);
      }
    });

    it("Interpretationのみ存在する場合、meaning sectionのみV4に置き換わりreason/actionは欠落する", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: null, history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "" },
        },
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      const kinds = premiumSections.map((section: any) => section.kind);
      expect(kinds).toContain("meaning");
      expect(kinds).not.toContain("reason");
      expect(kinds).not.toContain("action");

      const meaningSection = premiumSections.find((section: any) => section.kind === "meaning");
      expect(meaningSection.items[0].body).toBe("今回の相談との意味(V4)");
    });

    it("Actionのみ存在する場合、action sectionのみV4に置き換わる", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: null, history_theme: null },
          interpretation: { text: "" },
          action: { text: "参拝するときの視点(V4)" },
        },
      });

      const premiumSections = result.premiumDisplaySections.map((item: { section: any }) => item.section);
      const kinds = premiumSections.map((section: any) => section.kind);
      expect(kinds).toContain("action");
      expect(kinds).not.toContain("reason");
      expect(kinds).not.toContain("meaning");
    });

    it("structured Factが全欠落している場合は旧表示(reasonSection/meaningSection/actionSection)へfallbackする", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeDeepReason: {
          interpretation: "旧型の相談との一致文",
          shrineMeaning: "旧型のこの神社で受け取る意味",
          action: "旧型の参拝するときの視点",
          short: "短句",
        },
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
        recommendationReasonV4Detail: {
          reason_text: "",
          fact: { deity: null, shrine_history: null, place_context: null, goriyaku: null, history_theme: null },
          interpretation: { text: "" },
          action: { text: "" },
        },
      });

      expect(result.meaningSection.items[0].body).toBe("旧型のこの神社で受け取る意味");
      expect(result.actionSection.items[0].body).toBe("旧型の参拝するときの視点");
    });

    it("旧Thread互換: recommendationReasonV4Detailが未指定でも従来どおり動作する", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        conciergeDeepReason: {
          interpretation: "旧型の相談との一致文",
          shrineMeaning: "旧型のこの神社で受け取る意味",
          action: "旧型の参拝するときの視点",
          short: "短句",
        },
        conciergeMode: "need",
        ctx: "concierge",
        tid: "thread-1",
      });

      expect(result.meaningSection.items[0].body).toBe("旧型のこの神社で受け取る意味");
      expect(result.actionSection.items[0].body).toBe("旧型の参拝するときの視点");
    });

    it("Direct Navigation(ctx!=='concierge')ではrecommendationReasonV4Detailが渡っても表示しない", () => {
      const result = buildShrineDetailModel({
        shrine: shrineStub,
        publicGoshuins: publicGoshuinsStub,
        conciergeBreakdown: conciergeBreakdownStub,
        ctx: "map",
        recommendationReasonV4Detail: {
          reason_text: "reason_text",
          fact: { deity: "武神", shrine_history: null, place_context: null, goriyaku: null, history_theme: null },
          interpretation: { text: "今回の相談との意味(V4)" },
          action: { text: "参拝するときの視点(V4)" },
        },
      });

      expect(JSON.stringify(result.sections)).not.toContain("武神");
      expect(JSON.stringify(result.sections)).not.toContain("(V4)");
    });
  });

  it("public goshuin も cardProps.imageUrl も無いときは heroImageUrl が null", async () => {
    const { buildShrineCardProps } = await import("@/components/shrine/buildShrineCardProps");
    vi.mocked(buildShrineCardProps).mockReturnValueOnce({
      cardProps: {
        title: "三峯神社",
        imageUrl: null,
      },
    } as any);

    const result = buildShrineDetailModel({
      shrine: shrineStub,
      publicGoshuins: [],
      ctx: "map",
    });

    expect(result.heroImageUrl).toBeNull();
  });
});

describe("buildShrineDetailModel - factSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Knowledge未登録（deities/historiesとも無し）の場合はfactSectionがnull", () => {
    const result = buildShrineDetailModel({
      shrine: { ...shrineStub },
      publicGoshuins: [],
    });

    expect(result.factSection).toBeNull();
  });

  it("Knowledge未登録（deities/historiesとも空配列）の場合はfactSectionがnull", () => {
    const result = buildShrineDetailModel({
      shrine: { ...shrineStub, deities: [], histories: [] },
      publicGoshuins: [],
    });

    expect(result.factSection).toBeNull();
  });

  it("明治神宮相当: 2 Deity + 1 History", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        deities: [
          { id: 1, display_name: "明治天皇", canonical_name: "", role: "enshrined", sort_order: 0, verification_status: "source_confirmed", confidence: "high", sources: [] },
          { id: 2, display_name: "昭憲皇太后", canonical_name: "", role: "enshrined", sort_order: 1, verification_status: "source_confirmed", confidence: "high", sources: [] },
        ],
        histories: [
          {
            id: 1,
            history_type: "official_origin",
            title: "明治神宮の創建",
            content: "明治神宮は、東京都渋谷区代々木に大正9年（1920）に創建された。",
            period_text: "大正9年（1920）",
            event_date: null,
            sort_order: 0,
            verification_status: "source_confirmed",
            confidence: "high",
            sources: [],
          },
        ],
      },
      publicGoshuins: [],
    });

    expect(result.factSection).not.toBeNull();
    expect(result.factSection?.deities.map((d) => d.display_name)).toEqual(["明治天皇", "昭憲皇太后"]);
    expect(result.factSection?.histories).toHaveLength(1);
    expect(result.factSection?.histories[0].content).toBe(
      "明治神宮は、東京都渋谷区代々木に大正9年（1920）に創建された。",
    );
    expect(result.factSection?.histories[0].history_type_label).toBe("由緒");
  });

  it("品川神社相当: 3 Deity + 3 History（全件表示。sort_order順を維持）", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        deities: [
          { id: 3, display_name: "素盞嗚尊", canonical_name: "", role: "enshrined", sort_order: 2, verification_status: "source_confirmed", confidence: "high", sources: [] },
          { id: 1, display_name: "天比理乃咩命", canonical_name: "", role: "enshrined", sort_order: 0, verification_status: "source_confirmed", confidence: "high", sources: [] },
          { id: 2, display_name: "宇賀之売命", canonical_name: "", role: "enshrined", sort_order: 1, verification_status: "source_confirmed", confidence: "high", sources: [] },
        ],
        histories: [
          {
            id: 2,
            history_type: "historical_event",
            title: "元応元年（1319年）の宇賀之売命奉祀",
            content: "二階堂道蘊公が宇賀之売命を祀った。",
            period_text: "元応元年（1319年）",
            event_date: null,
            sort_order: 1,
            verification_status: "source_confirmed",
            confidence: "high",
            sources: [],
          },
          {
            id: 1,
            history_type: "founding",
            title: "文治3年（1187年）の創始",
            content: "源頼朝公が安房国の洲崎明神から天比理乃咩命を当地に迎え、海上交通安全と祈願成就を祈ったことを創始とする。",
            period_text: "文治3年（1187年）",
            event_date: null,
            sort_order: 0,
            verification_status: "source_confirmed",
            confidence: "high",
            sources: [],
          },
          {
            id: 3,
            history_type: "historical_event",
            title: "文明10年（1478年）の素盞嗚尊奉祀",
            content: "太田道灌公が素盞嗚尊を祀った。",
            period_text: "文明10年（1478年）",
            event_date: null,
            sort_order: 2,
            verification_status: "source_confirmed",
            confidence: "high",
            sources: [],
          },
        ],
      },
      publicGoshuins: [],
    });

    expect(result.factSection?.deities.map((d) => d.display_name)).toEqual([
      "天比理乃咩命",
      "宇賀之売命",
      "素盞嗚尊",
    ]);
    // Recommendationのshrine_history projection(先頭1件のみ)とは異なり、Detailは保存済み全Factを表示する
    expect(result.factSection?.histories).toHaveLength(3);
    expect(result.factSection?.histories.map((h) => h.title)).toEqual([
      "文治3年（1187年）の創始",
      "元応元年（1319年）の宇賀之売命奉祀",
      "文明10年（1478年）の素盞嗚尊奉祀",
    ]);
  });

  it("Deityのみ存在する場合はdeitiesのみ非空", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        deities: [
          { id: 1, display_name: "祭神A", canonical_name: "", role: "unknown", sort_order: 0, verification_status: "reviewed", confidence: "", sources: [] },
        ],
        histories: [],
      },
      publicGoshuins: [],
    });

    expect(result.factSection?.deities).toHaveLength(1);
    expect(result.factSection?.histories).toHaveLength(0);
  });

  it("Historyのみ存在する場合はhistoriesのみ非空", () => {
    const result = buildShrineDetailModel({
      shrine: {
        ...shrineStub,
        deities: [],
        histories: [
          {
            id: 1,
            history_type: "tradition",
            title: "伝承A",
            content: "内容A",
            period_text: "",
            event_date: null,
            sort_order: 0,
            verification_status: "source_confirmed",
            confidence: "high",
            sources: [],
          },
        ],
      },
      publicGoshuins: [],
    });

    expect(result.factSection?.deities).toHaveLength(0);
    expect(result.factSection?.histories).toHaveLength(1);
    expect(result.factSection?.histories[0].history_type_label).toBe("伝承");
  });

  it("Legacy descriptionが存在してもHistory fallbackとして使わない", () => {
    const result = buildShrineDetailModel({
      shrine: { ...shrineStub, description: "レガシーな説明文", deities: [], histories: [] },
      publicGoshuins: [],
    });

    expect(result.factSection).toBeNull();
  });
});

describe("buildShrineDetailModel - highlightSection（Highlights PR-5）", () => {
  const history = {
    id: 10,
    history_type: "tradition",
    title: "龍の伝承",
    content: "本文",
    period_text: "",
    event_date: null,
    sort_order: 0,
    verification_status: "source_confirmed",
    confidence: "high",
    sources: [],
  };
  const highlight = {
    id: 1,
    category: "architecture",
    sort_order: 0,
    name: "龍の彫刻",
    description: "拝殿の正面上部を見る。",
    historical_connection: "",
    location_hint: "",
    linked_history_ids: [10],
    sources: [],
    observed_on: null,
  };

  it("見どころが無ければ highlightSection は null", () => {
    const result = buildShrineDetailModel({ shrine: { ...shrineStub }, publicGoshuins: [] });
    expect(result.highlightSection).toBeNull();
  });

  it("見どころと由緒・歴史を相互にリンクする", () => {
    const result = buildShrineDetailModel({
      shrine: { ...shrineStub, histories: [history], highlights: [highlight] },
      publicGoshuins: [],
    });
    expect(result.highlightSection?.items[0].linkedHistories).toEqual([{ id: 10, title: "龍の伝承" }]);
    expect(result.factSection?.histories[0].highlightLinks).toEqual([{ id: 1, name: "龍の彫刻" }]);
  });

  it("由緒・歴史が無い神社でも見どころは出す（リンクは出さない）", () => {
    const result = buildShrineDetailModel({
      shrine: { ...shrineStub, deities: [], histories: [], highlights: [highlight] },
      publicGoshuins: [],
    });
    expect(result.factSection).toBeNull();
    expect(result.highlightSection?.items[0].linkedHistories).toEqual([]);
  });
});
