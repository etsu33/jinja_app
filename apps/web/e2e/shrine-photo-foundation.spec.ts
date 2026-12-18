import { expect, test } from "@playwright/test";
import { createServer, type Server } from "node:http";
let backend: Server;
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  backend = createServer((request, response) => {
    response.setHeader("Content-Type", "application/json");
    if (/^\/api\/shrines\/\d+\/data\/$/.test(request.url ?? "")) response.end(JSON.stringify({ id: 4, kind: "shrine", name_jp: "写真テスト神社", address: "テスト所在地", latitude: 35.68, longitude: 139.76, goriyaku_tags: [], deities: [], histories: [], highlights: [], representative_photo: { url: "https://example.com/test.webp?X-Amz-Signature=test", width: 800, height: 400, alt: "拝殿", creator: "作者", license_name: "CC BY 2.0", license_url: "https://example.com/license", source_url: "https://example.com/source", attribution_text: "写真クレジット", modification_note: "縮小", url_expires_in: 600 } }));
    else if ((request.url ?? "").includes("goshuin")) response.end("[]");
    else { response.statusCode = 404; response.end("{}"); }
  });
  await new Promise<void>((resolve, reject) => { backend.once("error", reject); backend.listen(8000, "127.0.0.1", resolve); });
});
test.afterAll(async () => { await new Promise<void>((resolve, reject) => backend.close((error) => error ? reject(error) : resolve())); });
for (const width of [375, 1280]) {
  test(`代表写真のクレジットは見出しや操作に重ならない ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await page.goto("/shrines/4");
    const hero = page.getByTestId("shrine-detail-hero");
    const credit = hero.getByText(/写真クレジット/);
    const title = hero.getByRole("heading", {name: "写真テスト神社"});
    await expect(credit).toBeVisible();
    const creditBox = await credit.boundingBox();
    const titleBox = await title.boundingBox();
    expect(creditBox!.y).toBeGreaterThanOrEqual(titleBox!.y + titleBox!.height);
    for (const action of await hero.getByRole("button").all()) {
      const actionBox = await action.boundingBox();
      if (actionBox) expect(actionBox.y).toBeGreaterThanOrEqual(creditBox!.y + creditBox!.height);
    }
  });
}
