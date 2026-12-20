// apps/web/src/components/shrine/detail/ShrineActionSection.tsx
import type { DetailActionSection, DetailMeaningItem } from "@/components/shrine/detail/types";
import { SHRINE_DETAIL_SECTION_CARD_CLASS, type ShrineDetailSectionVariant } from "@/components/shrine/detail/sectionVariant";

type Props = {
  section: DetailActionSection;
  variant?: ShrineDetailSectionVariant;
};

// 大見出しと同じ文言の小見出しは、続けて2回表示しないよう省く。
function ActionItems({
  heading,
  items,
  variant,
}: {
  heading: string;
  items: DetailMeaningItem[];
  variant: ShrineDetailSectionVariant;
}) {
  if (variant === "plain") {
    // Borderless editorial: no per-item gold sub-card, tokened text (dark-safe).
    return (
      <div className="space-y-4">
        {items.map((item) => (
          <div key={item.key}>
            {item.title !== heading ? (
              <h3 className="text-sm font-semibold text-[var(--kt-color-text-primary)]">{item.title}</h3>
            ) : null}
            <p className="mt-1 text-[15px] leading-7 text-[var(--kt-color-text-secondary)]">{item.body}</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.key} className="rounded-[var(--kt-radius-card)] border border-[var(--kt-color-premium-border)] bg-[var(--kt-color-premium-surface)] p-4 shadow-[var(--kt-shadow-medium)]">
          {item.title !== heading ? <h3 className="text-sm font-semibold text-amber-950">{item.title}</h3> : null}
          <p className="mt-2 text-[15px] leading-7 text-amber-950">{item.body}</p>
        </div>
      ))}
    </div>
  );
}

export default function ShrineActionSection({ section, variant = "card" }: Props) {
  return (
    <section className={variant === "plain" ? "" : SHRINE_DETAIL_SECTION_CARD_CLASS}>
      <h2 className="text-base font-semibold text-[var(--kt-color-text-primary)]">{section.heading}</h2>

      <div className="mt-4">
        <ActionItems heading={section.heading} items={section.items} variant={variant} />
      </div>
    </section>
  );
}
