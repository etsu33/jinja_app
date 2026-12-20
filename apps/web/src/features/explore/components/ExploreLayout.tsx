"use client";

import type { FormEvent, ReactNode } from "react";

import type { GoriyakuTag } from "@/lib/api/tags";

import { DetailSearchAccordion } from "./DetailSearchAccordion";
import { ExperienceFilterSection } from "./ExperienceFilterSection";
import { NearbySection } from "./NearbySection";

type ExploreLayoutProps = {
  activeTag: string;
  inputValue: string;
  onInputValueChange: (value: string) => void;
  onSearchSubmit: (event: FormEvent<HTMLFormElement>) => void;
  goriyakuTags: readonly GoriyakuTag[];
  tagsLoading: boolean;
  tagsError: string | null;
  activeGoriyakuTag: GoriyakuTag | null;
  onSelectTag: (tagName: string) => void;
  /** ページ側が自前の h1 を持つときは false にして、h1 の重複を避ける。 */
  showHeading?: boolean;
  showNearbyList?: boolean;
  experienceFeedback?: ReactNode;
  searchSlot?: ReactNode;
  children: ReactNode;
};

export function ExploreLayout({
  activeTag,
  inputValue,
  onInputValueChange,
  onSearchSubmit,
  goriyakuTags,
  tagsLoading,
  tagsError,
  activeGoriyakuTag,
  onSelectTag,
  showHeading = true,
  showNearbyList = false,
  experienceFeedback,
  searchSlot,
  children,
}: ExploreLayoutProps) {
  return (
    <div className="space-y-6">
      {showHeading ? (
        <header className="space-y-1">
          <p className="text-xs font-medium tracking-[0.2em] text-[var(--kt-color-text-muted)]">EXPLORE</p>
          <h1 className="text-xl font-medium text-[var(--kt-color-text-primary)]">神社をたどる</h1>
        </header>
      ) : null}

      {searchSlot ?? (
        <DetailSearchAccordion
          inputValue={inputValue}
          onInputValueChange={onInputValueChange}
          onSubmit={onSearchSubmit}
          goriyakuTags={goriyakuTags}
          tagsLoading={tagsLoading}
          tagsError={tagsError}
          activeTag={activeTag}
          activeGoriyakuTag={activeGoriyakuTag}
          onSelectTag={onSelectTag}
        />
      )}

      <ExperienceFilterSection activeTag={activeTag} onSelectTag={onSelectTag} />

      {experienceFeedback ? <div>{experienceFeedback}</div> : null}

      <section className="space-y-4">{children}</section>

      <NearbySection showNearbyList={showNearbyList} />
    </div>
  );
}
