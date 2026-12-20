// apps/web/src/features/map/components/MapPageClient.tsx
"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PlaceSuggestBox } from "@/components/PlaceSuggestBox";
import { ExploreLayout } from "@/features/explore/components/ExploreLayout";
import type { Shrine } from "@/lib/api/shrines";
import NearbyShrineCardListClient from "@/features/map/components/NearbyShrineCardListClient";
import { buildMapDetailHref } from "@/lib/nav/buildMapDetailHref";

function PlaceSelectedCard({ item, tid }: { item: Shrine; tid: string | null }) {
  const detailHref = buildMapDetailHref({ shrineId: item.id, tid });

  return (
    <div className="rounded-3xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] px-5 py-6">
      <div className="space-y-1">
        <p className="text-sm font-medium text-[var(--kt-color-text-primary)]">{item.name_jp}</p>
        {"address" in item && (item as any).address ? (
          <p className="text-xs text-[var(--kt-color-text-muted)]">{(item as any).address}</p>
        ) : null}
      </div>
      {detailHref ? (
        <Link
          href={detailHref}
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--kt-color-border-strong)] px-5 text-sm font-medium text-[var(--kt-color-text-primary)] transition hover:bg-[var(--kt-color-surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
        >
          詳細を見る
        </Link>
      ) : null}
    </div>
  );
}

export default function MapPageClient() {
  const tid = useSearchParams().get("tid");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<Shrine | null>(null);

  const mode: "nearby" | "search" = selected ? "search" : "nearby";

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  const handleSelectTag = (tagName: string) => {
    setKeyword(tagName);
    setSelected(null);
  };

  return (
    <ExploreLayout
      activeTag={keyword}
      inputValue={keyword}
      onInputValueChange={setKeyword}
      onSearchSubmit={handleSearchSubmit}
      goriyakuTags={[]}
      tagsLoading={false}
      tagsError={null}
      activeGoriyakuTag={null}
      onSelectTag={handleSelectTag}
      showHeading={false}
      searchSlot={<PlaceSuggestBox value={keyword} onChange={setKeyword} onSelect={(it) => setSelected(it)} />}
    >
      {mode === "nearby" && <NearbyShrineCardListClient />}

      {mode === "search" && selected && (
        <div className="space-y-3">
          <p className="text-xs font-medium tracking-[0.2em] text-[var(--kt-color-text-muted)]">SELECTED PLACE</p>
          <PlaceSelectedCard item={selected} tid={tid} />
        </div>
      )}
    </ExploreLayout>
  );
}
