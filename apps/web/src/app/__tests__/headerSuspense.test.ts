import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// PR #3593 の回帰（2026-12-15）: 常設ナビを Suspense の外に置くと、神社詳細などの
// 動的なページでヘッダーの hydration mismatch（React #418）が出た。
// ナビとログインボタンを同じ Suspense に入れる配置を固定する（実際の挙動は e2e/06 で確かめる）。
const layout = readFileSync(path.join(__dirname, "..", "layout.tsx"), "utf8");

describe("RootLayout のヘッダー", () => {
  it("HeaderPrimaryNav と HeaderAuthButtons を同じ1つの Suspense に入れる", () => {
    const header = layout.slice(layout.indexOf("<header"), layout.indexOf("</header>"));
    const suspenses: string[] = header.match(/<Suspense[\s\S]*?<\/Suspense>/g) ?? [];

    expect(suspenses).toHaveLength(1);
    const [boundary = ""] = suspenses;
    expect(boundary).toContain("<HeaderPrimaryNav />");
    expect(boundary).toContain("<HeaderAuthButtons />");
    expect(header.replace(boundary, "")).not.toContain("<HeaderPrimaryNav />");
  });

  it("狭い画面（md 未満）では部品の間を詰める", () => {
    const header = layout.slice(layout.indexOf("<header"), layout.indexOf("</header>"));
    expect(header).toContain('className="mx-auto flex max-w-5xl items-center gap-1.5 px-2 py-3 md:gap-4 md:px-3"');
    expect(header).toContain('className="ml-auto flex items-center gap-1.5 md:gap-4"');
  });
});
