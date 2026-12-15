// 日本語版 Web のヘッダー常設ナビの項目（MD-01、2026-12-15 母艦承認）。
// 正本: ドライブ「KAMI MUSUBI — Visual Direction v1 母艦承認記録（2026-12-15）」§11.1・§11.6。
//
// - Web はヘッダーのナビを基本にする。コンシェルジュとコンパスは看板の機能。
// - マイページは HeaderAuthButtons が今の位置で出すため、ここには入れない。
// - 「記録」は将来の独立した入口として場所を残すが、行き先（/records 候補）が
//   できるまで表示しない。お気に入り（/favorites）は記録とは別の機能で、ここに入れない。
// - 英語のページ（/en の下）にはナビを出さない（英語版は限定公開で、ナビは承認されていない）。
// 項目を変えるときは、先にドライブの承認記録と判断台帳（MD-01）を直す。

export type PrimaryNavItem = {
  href: string;
  label: string;
};

export const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  { href: "/concierge", label: "相談する" },
  { href: "/shrines", label: "神社を探す" },
  { href: "/compass", label: "今月の参拝コンパス" },
];

/** 今のページがその項目の配下か。/concierge/xxx なども同じ項目とみなす。 */
export function isPrimaryNavItemActive(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
