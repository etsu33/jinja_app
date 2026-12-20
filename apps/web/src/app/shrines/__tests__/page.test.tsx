import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import ShrinesPage from "../page";
import { fetchShrines } from "@/lib/api/shrinesSearch";
import { getGoriyakuTags } from "@/lib/api/tags";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";

const pushMock = vi.fn();
const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => "/shrines",
}));

vi.mock("@/lib/api/shrinesSearch", () => ({
  fetchShrines: vi.fn(),
}));

vi.mock("@/lib/analytics/searchEvents", () => ({
  trackSearchEvent: vi.fn(),
}));

vi.mock("@/lib/api/tags", () => ({
  getGoriyakuTags: vi.fn(),
}));

vi.mock("@/lib/shrine/buildShrineListCardModel", () => ({
  buildShrineListCardModel: (shrine: { id: number; name_jp: string; address?: string | null }) => ({
    shrineId: shrine.id,
    title: shrine.name_jp,
    address: shrine.address ?? null,
    description: null,
    imageUrl: null,
    badges: [],
  }),
}));

vi.mock("@/components/shrines/ShrineCard", () => ({
  ShrineCard: ({ name }: { name: string }) => <div>{name}</div>,
}));

const mockedFetchShrines = vi.mocked(fetchShrines);
const mockedGetGoriyakuTags = vi.mocked(getGoriyakuTags);

describe("/shrines page", () => {
  const originalWindowLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetGoriyakuTags.mockResolvedValue([]);

    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalWindowLocation,
        search: "",
      },
    });
  });

  it("qありで0件ならCTAを表示する", async () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalWindowLocation,
        search: "?q=%E6%9C%AA%E7%99%BB%E9%8C%B2%E3%83%86%E3%82%B9%E3%83%88%E7%A5%9E%E7%A4%BE20260419",
      },
    });

    mockedFetchShrines.mockResolvedValue({
      results: [],
      count: 0,
    });

    render(<ShrinesPage />);

    await waitFor(() => {
      expect(mockedFetchShrines).toHaveBeenCalledWith({
        q: "未登録テスト神社20260419",
      });
    });

    expect(await screen.findByText("お探しの神社が見つかりませんか？")).toBeInTheDocument();

    const cta = await screen.findByRole("button", { name: "神社を追加する" });
    expect(cta).toBeInTheDocument();

    fireEvent.click(cta);

    expect(pushMock).toHaveBeenCalledWith(
      "/shrines/new?returnTo=%2Fshrines%3Fq%3D%25E6%259C%25AA%25E7%2599%25BB%25E9%258C%25B2%25E3%2583%2586%25E3%2582%25B9%25E3%2583%2588%25E7%25A5%259E%25E7%25A4%25BE20260419",
    );
  });

  it("submitted=1 & status=pending なら公開準備中メッセージだけを表示する", async () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalWindowLocation,
        search:
          "?submitted=1&status=pending&name=%E6%9C%AA%E7%99%BB%E9%8C%B2%E3%83%86%E3%82%B9%E3%83%88%E7%A5%9E%E7%A4%BE20260419",
      },
    });

    mockedFetchShrines.mockResolvedValue({
      results: [
        {
          id: 23,
          name_jp: "神田神社（神田明神）",
          address: "東京都千代田区外神田2-16-2",
        } as never,
      ],
      count: 1,
    });

    render(<ShrinesPage />);

    await waitFor(() => {
      expect(screen.getByText("「未登録テスト神社20260419」の投稿を受け付けました")).toBeInTheDocument();
      expect(
        screen.getByText("現在公開準備中です。確認が完了するまで公開検索には表示されません。"),
      ).toBeInTheDocument();
      expect(screen.getByText("ご利益タグなどの内容は確認時の参考情報として扱います。")).toBeInTheDocument();
    });

    expect(mockedFetchShrines).not.toHaveBeenCalled();
    expect(screen.queryByText("神田神社（神田明神）")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "神社を探すへ戻る" })).toBeInTheDocument();
  });

  it("投稿完了後に神社を探すへ戻れる", async () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalWindowLocation,
        search:
          "?submitted=1&status=pending&name=%E6%9C%AA%E7%99%BB%E9%8C%B2%E3%83%86%E3%82%B9%E3%83%88%E7%A5%9E%E7%A4%BE20260419",
      },
    });

    render(<ShrinesPage />);

    const button = await screen.findByRole("button", { name: "神社を探すへ戻る" });
    fireEvent.click(button);

    expect(pushMock).toHaveBeenCalledWith("/shrines");
  });

  it("検索語を入力して検索すると検索URLへ遷移する", async () => {
    render(<ShrinesPage />);

    fireEvent.change(screen.getByPlaceholderText("神社名や願いごとを、そっと入力"), {
      target: { value: "稲荷" },
    });

    fireEvent.click(screen.getByRole("button", { name: "探す" }));

    expect(pushMock).toHaveBeenCalledWith("/shrines?q=%E7%A8%B2%E8%8D%B7");
  });

  it("ご利益タグを表示し、クリックするとタグ名で検索URLへ遷移する", async () => {
    mockedGetGoriyakuTags.mockResolvedValue([
      { id: 1, name: "縁結び" },
      { id: 5, name: "金運・商売繁盛" },
    ]);

    render(<ShrinesPage />);

    expect(await screen.findByText("願いに近いもの")).toBeInTheDocument();

    const tagButtons = await screen.findAllByRole("button", { name: "縁結び" });
    fireEvent.click(tagButtons[tagButtons.length - 1]);

    expect(pushMock).toHaveBeenCalledWith("/shrines?q=%E7%B8%81%E7%B5%90%E3%81%B3");
  });

  function visit(search: string) {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalWindowLocation, search },
    });
  }

  it("検索欄はラベル付きで最初から見え、URLの検索語を表示する", async () => {
    visit("?q=%E7%A8%B2%E8%8D%B7");
    mockedFetchShrines.mockResolvedValue({ results: [], count: 0 });

    render(<ShrinesPage />);

    const input = await screen.findByRole("searchbox", { name: "神社名・願いごとから探す" });
    expect(input.closest("details")).toBeNull();
    await waitFor(() => expect(input).toHaveValue("稲荷"));
    expect(await screen.findByText("お探しの神社が見つかりませんか？")).toBeInTheDocument();
  });

  it("表示の変わらない「一覧／地図」の切り替えを出さない", async () => {
    render(<ShrinesPage />);

    await waitFor(() => expect(mockedGetGoriyakuTags).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "一覧" })).toBeNull();
    expect(screen.queryByRole("button", { name: "地図" })).toBeNull();
  });

  it("読み込み中は状態を知らせ、相談への案内は結果が出てから表示する", async () => {
    visit("?q=%E7%A8%B2%E8%8D%B7");
    let resolve!: (value: Awaited<ReturnType<typeof fetchShrines>>) => void;
    mockedFetchShrines.mockReturnValue(new Promise((r) => (resolve = r)));

    render(<ShrinesPage />);

    await waitFor(() => expect(mockedFetchShrines).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("status")).toHaveTextContent("探しています...");
    expect(screen.queryByRole("link", { name: "言葉を整える" })).toBeNull();

    resolve({ results: [{ id: 1, name_jp: "見本神社" } as never], count: 1 });

    expect(await screen.findByText("見本神社")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "言葉を整える" })).toHaveAttribute("href", "/concierge");
    // 列の下限を0にし、長い名前・住所でカードが画面外へ伸びないようにする。
    expect(screen.getByText("見本神社").closest("ul")).toHaveClass("grid-cols-1");
  });

  it("エラーは1つだけ知らせ、同じ検索語で再試行できる", async () => {
    visit("?q=%E7%A8%B2%E8%8D%B7");
    mockedFetchShrines.mockRejectedValueOnce(new Error("500"));
    mockedFetchShrines.mockResolvedValueOnce({ results: [{ id: 1, name_jp: "見本神社" } as never], count: 1 });

    render(<ShrinesPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("神社データの取得に失敗しました");
    expect(screen.queryByRole("link", { name: "言葉を整える" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));

    expect(await screen.findByText("見本神社")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mockedFetchShrines).toHaveBeenCalledTimes(2);
    expect(mockedFetchShrines).toHaveBeenLastCalledWith({ q: "稲荷" });
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("0件表示と神社追加のイベントに、検索語や検索語を含むURLを送らない", async () => {
    visit("?q=%E7%A8%B2%E8%8D%B7");
    mockedFetchShrines.mockResolvedValue({ results: [], count: 0 });

    render(<ShrinesPage />);
    fireEvent.click(await screen.findByRole("button", { name: "神社を追加する" }));

    // 送る項目を完全一致で固定する。
    expect(vi.mocked(trackSearchEvent).mock.calls).toEqual([
      ["empty_state_view", { source: "shrines" }],
      ["add_shrine_click", { source: "shrines" }],
    ]);
    // 画面遷移の戻り先は、これまでどおり検索語を引き継ぐ。
    expect(pushMock).toHaveBeenCalledWith(
      `/shrines/new?returnTo=${encodeURIComponent("/shrines?q=%E7%A8%B2%E8%8D%B7")}`,
    );
  });
});
