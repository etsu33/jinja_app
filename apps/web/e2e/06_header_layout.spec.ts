import { expect, test, type Page } from "@playwright/test";

// PR #3593 の回帰（2026-12-15 に Preview で確認）を固定する。
// 1. 常設ナビを足したことで、動的なページ（神社詳細）のヘッダーで hydration mismatch（React #418）が出た
// 2. 狭い画面で右上にメニューボタンが増え、375px 以下でロゴ「KAMI MUSUBI」が2行に折り返した
//    （ロゴを1行に保つと、今度は「マイページ」「ログイン」の文字が押されて折り返すため、それも確かめる）

function collectHydrationErrors(page: Page): string[] {
  const errors: string[] = [];
  const isHydration = (text: string) => /hydration|Minified React error #4(18|23|25)/i.test(text);
  page.on("pageerror", (error) => {
    if (isHydration(error.message)) errors.push(error.message.slice(0, 200));
  });
  page.on("console", (message) => {
    if (message.type() === "error" && isHydration(message.text())) errors.push(message.text().slice(0, 200));
  });
  return errors;
}

test.describe("ヘッダー: hydration mismatch が出ない", () => {
  for (const path of ["/", "/shrines/4", "/concierge", "/billing"]) {
    test(`${path} の読み込みで hydration エラーが出ず、ナビが出る`, async ({ page }) => {
      const errors = collectHydrationErrors(page);
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      const nav = page.getByRole("list", { name: "主なメニュー" });
      await expect(nav).toBeVisible();
      await expect(nav.getByRole("link")).toHaveText(["相談する", "神社を探す", "今月の参拝コンパス"]);
      expect(errors).toEqual([]);
    });
  }

  test("ナビから画面を移っても、ナビと今いるページの印が保たれる", async ({ page }) => {
    const errors = collectHydrationErrors(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/shrines/4");
    await page.waitForLoadState("networkidle");

    const nav = page.getByRole("list", { name: "主なメニュー" });
    await nav.getByRole("link", { name: "今月の参拝コンパス" }).click();
    await expect(page).toHaveURL(/\/compass$/);
    await expect(nav.getByRole("link", { name: "今月の参拝コンパス" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "神社を探す" })).not.toHaveAttribute("aria-current", "page");
    expect(errors).toEqual([]);
  });
});

test.describe("ヘッダー: 狭い画面でロゴが1行に収まる", () => {
  for (const width of [320, 360, 375, 390]) {
    for (const path of ["/", "/shrines/4"]) {
      test(`${width}px ${path}: ロゴは1行、横スクロールなし、部品は画面内、メニューが使える`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await page.waitForLoadState("networkidle");

        const logo = page.locator("header nav").getByRole("link", { name: "KAMI MUSUBI" });
        const fontSize = await logo.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        const logoBox = await logo.boundingBox();
        // 1行なら高さは文字の大きさの2倍未満（2行に折り返すと 2倍になる）
        expect(logoBox!.height).toBeLessThan(fontSize * 2);

        const layout = await page.evaluate(() => {
          const visible = [...document.querySelectorAll<HTMLElement>("header nav a, header nav button")].filter(
            (el) => el.getBoundingClientRect().width > 0,
          );
          return {
            hasHorizontalScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            viewport: document.documentElement.clientWidth,
            right: Math.max(...visible.map((el) => el.getBoundingClientRect().right)),
            clipped: visible.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
            // ボタンの文字が2行に折り返していない（1行なら高さは 40px 未満）
            wrapped: visible
              .filter((el) => el.getBoundingClientRect().height >= 40)
              .map((el) => el.textContent?.trim() || el.getAttribute("aria-label")),
          };
        });
        expect(layout.hasHorizontalScroll).toBe(false);
        expect(layout.right).toBeLessThanOrEqual(layout.viewport);
        expect(layout.clipped).toEqual([]);
        expect(layout.wrapped).toEqual([]);

        const trigger = page.getByRole("button", { name: "メニューを開く" });
        const triggerBox = await trigger.boundingBox();
        expect(triggerBox!.width).toBeGreaterThanOrEqual(36);
        expect(triggerBox!.height).toBeGreaterThanOrEqual(36);

        await trigger.click();
        const menu = page.getByRole("navigation", { name: "メニュー" });
        await expect(menu.getByRole("link")).toHaveText(["相談する", "神社を探す", "今月の参拝コンパス"]);
        await menu.getByRole("link", { name: "相談する" }).click();
        await expect(page).toHaveURL(/\/concierge$/);
        await expect(menu).toBeHidden();
      });
    }
  }
});
