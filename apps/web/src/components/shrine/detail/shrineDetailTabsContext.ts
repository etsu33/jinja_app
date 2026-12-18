"use client";

import { createContext, useContext } from "react";

// 神社詳細の4タブ（Visual Direction v1 承認記録 §12 D1）。並びと最初に開くタブ（概要）はここで固定する。
export const SHRINE_DETAIL_TABS = [
  { value: "overview", label: "概要" },
  { value: "history", label: "歴史・由緒" },
  { value: "highlights", label: "見どころ" },
  { value: "goen", label: "ご縁" },
] as const;

export type ShrineDetailTabValue = (typeof SHRINE_DETAIL_TABS)[number]["value"];

export const SHRINE_DETAIL_DEFAULT_TAB: ShrineDetailTabValue = "overview";

// タブの中身を包む要素に付ける属性。画面内リンクの行き先がどのタブにあるかを、この属性から読む。
export const SHRINE_DETAIL_TAB_PANEL_ATTR = "data-shrine-detail-tab";

export function isShrineDetailTabValue(value: unknown): value is ShrineDetailTabValue {
  return SHRINE_DETAIL_TABS.some((tab) => tab.value === value);
}

/** 要素を含むタブの値。タブの外（またはタブが無い画面）なら null。 */
export function findShrineDetailTabFor(element: Element | null): ShrineDetailTabValue | null {
  const panel = element?.closest(`[${SHRINE_DETAIL_TAB_PANEL_ATTR}]`);
  const value = panel?.getAttribute(SHRINE_DETAIL_TAB_PANEL_ATTR);
  return isShrineDetailTabValue(value) ? value : null;
}

type ShrineDetailTabsContextValue = {
  activeTab: ShrineDetailTabValue;
  selectTab: (value: ShrineDetailTabValue) => void;
};

export const ShrineDetailTabsContext = createContext<ShrineDetailTabsContextValue | null>(null);

/** タブの中で使うときだけ値が入る。タブが無い所（単体のテストなど）では null。 */
export function useShrineDetailTabs(): ShrineDetailTabsContextValue | null {
  return useContext(ShrineDetailTabsContext);
}
