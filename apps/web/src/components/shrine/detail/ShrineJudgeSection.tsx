// apps/web/src/components/shrine/detail/ShrineJudgeSection.tsx
import type { DetailMeaningItem, DetailMeaningSection } from "@/components/shrine/detail/types";
import { SHRINE_DETAIL_SECTION_CARD_CLASS, type ShrineDetailSectionVariant } from "@/components/shrine/detail/sectionVariant";

type Props = {
  section: DetailMeaningSection;
  variant?: ShrineDetailSectionVariant;
};

function isSupplementSection(section: DetailMeaningSection): boolean {
  return section.heading.startsWith("補足");
}

function getItemClassName(item: DetailMeaningItem, variant: ShrineDetailSectionVariant): string {
  // Borderless editorial flow (PR-G3): drop the per-item sub-cards entirely.
  if (variant === "plain") return "";

  if (item.key === "action_meaning") {
    return "rounded-[var(--kt-radius-card)] border border-[var(--kt-color-premium-border)] bg-[var(--kt-color-premium-surface)] p-4 shadow-[var(--kt-shadow-medium)]";
  }

  if (item.key === "today_flow") {
    return "rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] p-3";
  }

  if (item.key === "after_visit_reflection") {
    return "rounded-[var(--kt-radius-panel)] border border-emerald-100 bg-emerald-50/70 p-3";
  }

  if (item.key === "history_context" || item.key === "deity_symbol" || item.key === "benefit_action") {
    return "rounded-[var(--kt-radius-panel)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)]/70 p-3";
  }

  return "rounded-[var(--kt-radius-panel)] bg-[var(--kt-color-background-subtle)] p-3";
}

function getTitleClassName(item: DetailMeaningItem, variant: ShrineDetailSectionVariant): string {
  // Supplementary keys stay visually quieter than core meaning in both variants.
  if (item.key === "history_context" || item.key === "deity_symbol" || item.key === "benefit_action") {
    return "text-xs font-semibold tracking-[0.04em] text-[var(--kt-color-text-muted)]";
  }

  if (variant === "plain") {
    return "text-sm font-semibold text-[var(--kt-color-text-primary)]";
  }

  if (item.key === "action_meaning") {
    return "text-sm font-semibold text-amber-950";
  }

  if (item.key === "after_visit_reflection") {
    return "text-sm font-semibold text-emerald-950";
  }

  return "text-sm font-medium text-[var(--kt-color-text-secondary)]";
}

function getBodyClassName(item: DetailMeaningItem, variant: ShrineDetailSectionVariant): string {
  if (item.key === "history_context" || item.key === "deity_symbol" || item.key === "benefit_action") {
    return "mt-1 text-xs leading-6 text-[var(--kt-color-text-muted)]";
  }

  if (variant === "plain") {
    return "mt-1 text-[15px] leading-7 text-[var(--kt-color-text-secondary)]";
  }

  if (item.key === "action_meaning") {
    return "mt-2 text-[15px] leading-7 text-amber-950";
  }

  // after_visit_reflection は明色の emerald 面 (getItemClassName) に載るため、
  // 従来の暗い文字色のまま据え置く（状態色の面は Worldview rollout の対象外）。
  if (item.key === "after_visit_reflection") {
    return "mt-1 text-sm leading-7 text-slate-600";
  }

  return "mt-1 text-sm leading-7 text-[var(--kt-color-text-secondary)]";
}

// 大見出しと同じ文言の小見出しは、続けて2回表示しないよう省く。
function MeaningItems({
  heading,
  items,
  variant,
}: {
  heading: string;
  items: DetailMeaningItem[];
  variant: ShrineDetailSectionVariant;
}) {
  return (
    <div className={variant === "plain" ? "space-y-4" : "space-y-3"}>
      {items.map((item) => (
        <div key={item.key} className={getItemClassName(item, variant)}>
          {item.title !== heading ? <h3 className={getTitleClassName(item, variant)}>{item.title}</h3> : null}
          <p className={getBodyClassName(item, variant)}>{item.body}</p>
        </div>
      ))}
    </div>
  );
}

export default function ShrineJudgeSection({ section, variant = "card" }: Props) {
  if (isSupplementSection(section)) {
    // Supplementary background ("補足：…") is Evidence -> stays a <details>
    // disclosure regardless of variant (PR-G3 Phase 7).
    return (
      <details className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] p-4">
        <summary className="cursor-pointer list-none text-sm font-medium text-[var(--kt-color-text-secondary)]">
          <span className="inline-flex items-center rounded-[var(--kt-radius-pill)] border border-[var(--kt-color-border-default)] bg-[var(--kt-color-background-subtle)] px-3 py-1.5 text-sm text-[var(--kt-color-text-secondary)]">
            {section.heading}
          </span>
        </summary>

        <div className="mt-4">
          <MeaningItems heading={section.heading} items={section.items} variant="card" />
        </div>
      </details>
    );
  }

  return (
    <section className={variant === "plain" ? "" : SHRINE_DETAIL_SECTION_CARD_CLASS}>
      <h2 className="text-base font-semibold text-[var(--kt-color-text-primary)]">{section.heading}</h2>

      <div className="mt-4">
        <MeaningItems heading={section.heading} items={section.items} variant={variant} />
      </div>
    </section>
  );
}
