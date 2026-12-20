"use client";

import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { isSubmissionPendingParams } from "@/features/shrine-submission/lib/submissionReturnState";

import { ShrineCard } from "@/components/shrines/ShrineCard";
import type { ShrineCardAdapterProps } from "@/components/shrine/buildShrineCardProps";
import { fetchShrines } from "@/lib/api/shrinesSearch";
import { getGoriyakuTags, type GoriyakuTag } from "@/lib/api/tags";
import { buildShrineListCardModel } from "@/lib/shrine/buildShrineListCardModel";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";
import { HISTORY_THEME_TAGS, VISIT_STYLE_TAGS } from "@/features/explore/components/ExperienceFilterSection";
import { ExploreLayout } from "@/features/explore/components/ExploreLayout";

const SECONDARY_ACTION_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--kt-color-border-strong)] px-5 text-sm font-medium text-[var(--kt-color-text-primary)] transition hover:bg-[var(--kt-color-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]";

function ShrinesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedName, setSubmittedName] = useState("");
  const [inputValue, setInputValue] = useState("");
  const showSubmissionPendingBanner = submitted;
  const shouldShowSearchResults = !showSubmissionPendingBanner;

  const [cards, setCards] = useState<ShrineCardAdapterProps[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [goriyakuTags, setGoriyakuTags] = useState<GoriyakuTag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const trackedEmptyStateKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());

    setQ((params.get("q") ?? "").trim());
    setSubmitted(isSubmissionPendingParams(params));
    setSubmittedName((params.get("name") ?? "").trim());
  }, [searchParams]);

  useEffect(() => {
    setInputValue(q);
  }, [q]);

  useEffect(() => {
    let alive = true;

    setTagsLoading(true);
    setTagsError(null);

    getGoriyakuTags()
      .then((tags) => {
        if (!alive) return;
        setGoriyakuTags(tags);
      })
      .catch(() => {
        if (!alive) return;
        setGoriyakuTags([]);
        setTagsError("ご利益タグを読み込めませんでした");
      })
      .finally(() => {
        if (!alive) return;
        setTagsLoading(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (typeof window !== "undefined" && q === "" && window.location.search.includes("q=")) {
      return () => {
        alive = false;
      };
    }

    if (!shouldShowSearchResults || q.length === 0) {
      setCards([]);
      setCount(0);
      setError(null);
      setLoadedQuery(q);
      setLoading(false);
      return () => {
        alive = false;
      };
    }

    setLoading(true);
    setError(null);
    setLoadedQuery(null);

    fetchShrines({ q })
      .then((data) => {
        if (!alive) return;
        const nextCards = data.results.map((shrine) => buildShrineListCardModel(shrine));
        setCards(nextCards);
        setCount(data.count);
        setLoadedQuery(q);
      })
      .catch(() => {
        if (!alive) return;
        setCards([]);
        setCount(0);
        setLoadedQuery(q);
        setError("神社データの取得に失敗しました");
      })
      .finally(() => {
        if (!alive) return;
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [q, shouldShowSearchResults, reloadKey]);

  const hasSearched = q.length > 0;
  const isReady = hasSearched && !loading && !error && loadedQuery === q && cards.length > 0;
  const isEmpty = shouldShowSearchResults && !loading && !error && hasSearched && loadedQuery === q && count === 0;

  useEffect(() => {
    if (!isEmpty) return;

    const emptyStateKey = q || "__empty__";
    if (trackedEmptyStateKeyRef.current === emptyStateKey) return;

    trackedEmptyStateKeyRef.current = emptyStateKey;
    // 検索語は利用者の自由入力なので送らない（FR-ANA-01）。
    trackSearchEvent("empty_state_view", { source: "shrines" });
  }, [isEmpty, q]);

  const submissionNoticeTitle = submittedName ? `「${submittedName}」の投稿を受け付けました` : "投稿を受け付けました";
  const activeGoriyakuTag = goriyakuTags.find((tag) => tag.name === q) ?? null;
  const activeVisitStyleTag = VISIT_STYLE_TAGS.find((tag) => tag === q) ?? null;
  const activeHistoryThemeTag = HISTORY_THEME_TAGS.find((tag) => tag === q) ?? null;
  const submissionNoticeBody = showSubmissionPendingBanner
    ? "現在公開準備中です。確認が完了するまで公開検索には表示されません。"
    : null;

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextQ = inputValue.trim();
    const next = new URLSearchParams();

    setSubmitted(false);
    setSubmittedName("");
    setQ(nextQ);

    if (nextQ) {
      next.set("q", nextQ);
    }

    router.push(`/shrines${next.toString() ? `?${next.toString()}` : ""}`);
  };

  const handleTagSearch = (tagName: string) => {
    const nextQ = tagName.trim();
    if (!nextQ) return;

    setSubmitted(false);
    setSubmittedName("");

    if (q === nextQ) {
      setQ("");
      setInputValue("");
      router.push("/shrines");
      return;
    }

    setQ(nextQ);
    setInputValue(nextQ);

    router.push(`/shrines?q=${encodeURIComponent(nextQ)}`);
  };

  const handleAddShrine = () => {
    const returnTo = `/shrines${q ? `?q=${encodeURIComponent(q)}` : ""}`;
    // returnTo は検索語を含むURLなので、検索語と同じく送らない（FR-ANA-01）。
    trackSearchEvent("add_shrine_click", { source: "shrines" });
    router.push(`/shrines/new?returnTo=${encodeURIComponent(returnTo)}`);
  };

  const handleReturnToSearch = () => {
    setSubmitted(false);
    setSubmittedName("");
    setQ("");
    setInputValue("");
    router.push("/shrines");
  };

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      {shouldShowSearchResults ? (
        <div className="mb-8">
          <ExploreLayout
            activeTag={q}
            inputValue={inputValue}
            onInputValueChange={setInputValue}
            onSearchSubmit={handleSearch}
            goriyakuTags={goriyakuTags}
            tagsLoading={tagsLoading}
            tagsError={tagsError}
            activeGoriyakuTag={activeGoriyakuTag}
            onSelectTag={handleTagSearch}
            experienceFeedback={
              activeVisitStyleTag || activeHistoryThemeTag ? (
                <p className="text-xs text-[var(--kt-color-text-secondary)]">
                  {activeVisitStyleTag ?? activeHistoryThemeTag}で表示中です。もう一度押すと解除できます。
                </p>
              ) : null
            }
          >
            <div role="status">
              {loading ? <p className="text-sm text-[var(--kt-color-text-muted)]">探しています...</p> : null}
              {isReady ? <p className="sr-only">検索結果を表示しました。</p> : null}
              {isEmpty ? (
                <div className="rounded-3xl border border-[var(--kt-color-border-default)]/30 bg-[var(--kt-color-background-subtle)]/50 p-5">
                  <p className="text-sm text-[var(--kt-color-text-secondary)]">
                    {activeGoriyakuTag
                      ? `${activeGoriyakuTag.name}に合う神社はまだ登録されていません。`
                      : "お探しの神社が見つかりませんか？"}
                  </p>
                  <div className="mt-3">
                    <button type="button" className={SECONDARY_ACTION_CLASS} onClick={handleAddShrine}>
                      神社を追加する
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {error ? (
              <div role="alert" className="space-y-3">
                <p className="text-sm text-[var(--kt-color-status-error)]">{error}</p>
                <button type="button" className={SECONDARY_ACTION_CLASS} onClick={() => setReloadKey((key) => key + 1)}>
                  もう一度試す
                </button>
              </div>
            ) : null}

            {cards.length > 0 ? (
              <>
                <ul className="grid grid-cols-1 gap-4">
                  {cards.map((p) => (
                    <li key={p.shrineId}>
                      <ShrineCard
                        name={p.title}
                        shrineId={p.shrineId}
                        address={p.address ?? undefined}
                        imageUrl={p.imageUrl ?? undefined}
                        tags={p.badges ?? []}
                        isNew={p.isNew}
                        href={`/shrines/${p.shrineId}`}
                      />
                    </li>
                  ))}
                </ul>

                {isReady ? (
                  <section className="mt-8 rounded-3xl border border-[var(--kt-color-border-default)]/25 bg-[var(--kt-color-background-subtle)]/25 p-5">
                    <p className="text-sm font-medium text-[var(--kt-color-text-primary)]">迷いが残るときは</p>
                    <p className="mt-1.5 text-sm leading-6 text-[var(--kt-color-text-secondary)]">
                      気持ちから静かに整える導線があります。
                    </p>
                    <Link href="/concierge" className={`mt-3 ${SECONDARY_ACTION_CLASS}`}>
                      言葉を整える
                    </Link>
                  </section>
                ) : null}
              </>
            ) : null}
          </ExploreLayout>
        </div>
      ) : null}

      {submissionNoticeBody && (
        <div className="mb-8 rounded-3xl border border-[var(--kt-color-notice-border)] bg-[var(--kt-color-notice-bg)] p-4 text-sm text-[var(--kt-color-notice-text)]">
          <div className="mb-3 space-y-1.5">
            <p className="text-base font-semibold text-[var(--kt-color-text-primary)]">{submissionNoticeTitle}</p>
            <p className="leading-relaxed">{submissionNoticeBody}</p>
            <p className="text-xs leading-relaxed">ご利益タグなどの内容は確認時の参考情報として扱います。</p>
          </div>
          <button type="button" onClick={handleReturnToSearch} className={SECONDARY_ACTION_CLASS}>
            神社を探すへ戻る
          </button>
        </div>
      )}
    </main>
  );
}

export default function ShrinesPage() {
  return (
    <Suspense fallback={<p className="p-4">読み込み中...</p>}>
      <ShrinesPageContent />
    </Suspense>
  );
}
