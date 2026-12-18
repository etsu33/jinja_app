import Image from "next/image";
import type { ReactNode } from "react";

type Props = {
  title: string;
  address?: string | null;
  imageUrl?: string | null;
  photo?: import("@/lib/api/types").RepresentativePhoto | null;
  // 見出しの面のすぐ下に置く操作（経路・お気に入り）。承認記録 §12 D2。
  actions?: ReactNode;
};

const TITLE_CLASS =
  "font-[family-name:var(--kt-world-font-display)] text-[28px] font-semibold leading-tight tracking-[0.04em] text-[var(--kt-color-text-primary)] sm:text-[34px]";
const ADDRESS_CLASS = "mt-1 text-sm leading-6 text-[var(--kt-color-text-secondary)]";

/**
 * 神社詳細の見出しの面（Visual Direction v1 承認記録 §12 D2・D3）。
 * - 神社の題名はここの h1 だけに出す（ヘッダーや別のカードで繰り返さない）。
 * - 画像があるときは 16:9 の領域に置き、下側を主な背景（--kt-world-ground）へ溶かす（§10.2 のグラデーションと暗幕）。
 * - 画像が無いときは紺の面に名前と所在地を出す。写真を作り出したり、空の枠を置いたりしない。
 */
export default function ShrineDetailHeroCard({ title, address = null, imageUrl = null, photo = null, actions = null }: Props) {
  const resolvedImageUrl = typeof imageUrl === "string" && imageUrl.trim().length > 0 ? imageUrl : null;
  const resolvedAddress = typeof address === "string" && address.trim().length > 0 ? address.trim() : null;

  return (
    <section
      data-testid="shrine-detail-hero"
      className="overflow-hidden rounded-[var(--kt-radius-card)] border border-[var(--kt-color-border-default)] bg-[var(--kt-world-ground)]"
    >
      {resolvedImageUrl ? (
        <div className="relative aspect-video w-full bg-[var(--kt-world-ground-deep)]">
          <Image
            src={resolvedImageUrl}
            alt={photo?.alt ?? title}
            unoptimized={Boolean(photo)}
            fill
            className="object-cover"
            sizes="(max-width: 1024px) 100vw, 672px"
          />
          <div
            aria-hidden="true"
            data-testid="shrine-detail-hero-scrim"
            className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_35%,var(--kt-color-overlay-default)_78%,var(--kt-world-ground)_100%)]"
          />
          <div className="absolute inset-x-0 bottom-0 px-5 pb-4 sm:px-6">
            <h1 className={TITLE_CLASS}>{title}</h1>
            {resolvedAddress ? <p className={ADDRESS_CLASS}>{resolvedAddress}</p> : null}
          </div>
        </div>
      ) : (
        <div
          data-testid="shrine-detail-hero-fallback"
          className="bg-[linear-gradient(to_bottom,var(--kt-world-ground-lit),var(--kt-world-ground))] px-5 pb-4 pt-10 sm:px-6"
        >
          <h1 className={TITLE_CLASS}>{title}</h1>
          {resolvedAddress ? <p className={ADDRESS_CLASS}>{resolvedAddress}</p> : null}
        </div>
      )}

      {photo && resolvedImageUrl ? <p className="px-5 py-2 text-xs leading-5 text-[var(--kt-color-text-secondary)] sm:px-6">
        {photo.attribution_text} · {photo.creator} · <a href={photo.license_url} target="_blank" rel="noreferrer noopener">{photo.license_name}</a> · <a href={photo.source_url} target="_blank" rel="noreferrer noopener">出典</a>{photo.modification_note ? ` · ${photo.modification_note}` : ""}
      </p> : null}
      {actions ? <div className="px-5 pb-5 pt-1 sm:px-6">{actions}</div> : null}
    </section>
  );
}
