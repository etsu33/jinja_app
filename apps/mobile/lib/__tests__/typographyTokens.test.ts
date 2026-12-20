// Typography Token契約の検証 (design/typography.ts が正本)。
// Colorと違いTextStyleはtscで網羅を強制できないため、ソースをテキストとして読み、
// 画面側に文字サイズの直接指定が戻らないことをテストで守る。
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { globSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  IOS_HEADING_FONT,
  SEMANTIC_TYPOGRAPHY_KEYS,
  baseTypography,
  iosTypography,
  selectTypography,
  typography,
} from "../../design/typography";

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const screenFiles = globSync(["app/**/*.tsx", "components/**/*.tsx"], { cwd: mobileRoot }).sort();

// 文字ではなく図形・記号・数値を出すスタイル。文字スケールに載せない。
// (⛩ ♡ ↑ ✓ › などのグリフ、円バッジ内の1文字、カウント値、ブランドロゴの字詰め)
const GLYPH_STYLE_KEYS = new Set([
  "brandName",
  "brandRuby",
  "introBadge",
  "popularRank",
  "statValue",
  "summaryValue",
]);

describe("Typography Token", () => {
  it("全キーに実値を持つ", () => {
    expect(Object.keys(typography).sort()).toEqual([...SEMANTIC_TYPOGRAPHY_KEYS].sort());
  });

  it("本文は17pt regular、最小は12ptとする", () => {
    expect(typography.body).toMatchObject({ fontSize: 17, fontWeight: "400" });
    expect(Math.min(...Object.values(typography).map((t) => t.fontSize))).toBe(12);
  });

  it("800 / 900 のウェイトを持たない", () => {
    // 旧実装は246スタイル中190が700以上で、小さい文字を極太で補っていた。
    for (const [key, style] of Object.entries(typography)) {
      expect(["400", "500", "600", "700"], key).toContain(style.fontWeight);
    }
  });
});

describe("iOSのTypography", () => {
  it("iOSだけが専用の値を使い、Android/Webは従来の値のまま", () => {
    expect(selectTypography("ios")).toBe(iosTypography);
    for (const platform of ["android", "web", undefined]) {
      expect(selectTypography(platform)).toBe(baseTypography);
    }
    expect(Object.values(baseTypography).every((t) => t.fontFamily === undefined)).toBe(true);
    expect(baseTypography.display).toMatchObject({ fontSize: 32, fontWeight: "700", lineHeight: 42 });
  });

  it("全キーを持ち、本文16、ページ見出し28、最小12とする", () => {
    expect(Object.keys(iosTypography).sort()).toEqual([...SEMANTIC_TYPOGRAPHY_KEYS].sort());
    expect(iosTypography.body).toMatchObject({ fontSize: 16, fontWeight: "400" });
    expect(iosTypography.display).toMatchObject({ fontSize: 28, fontWeight: "600" });
    expect(Math.min(...Object.values(iosTypography).map((t) => t.fontSize))).toBe(12);
  });

  it("明朝は見出し3種だけに使い、700以上の太さを使わない", () => {
    const serif = Object.entries(iosTypography).filter(([, t]) => t.fontFamily).map(([key]) => key);
    expect(serif.sort()).toEqual(["display", "heading", "question"]);
    for (const key of serif) expect(iosTypography[key as keyof typeof iosTypography].fontFamily).toBe(IOS_HEADING_FONT);
    for (const [key, t] of Object.entries(iosTypography)) expect(Number(t.fontWeight), key).toBeLessThan(700);
  });

  it("文字の拡大を抑えない", () => {
    for (const file of screenFiles) {
      const source = readFileSync(resolve(mobileRoot, file), "utf8");
      expect(source, file).not.toMatch(/allowFontScaling=\{false\}|maxFontSizeMultiplier/);
    }
  });
});

describe("画面側の文字指定", () => {
  // グリフだけを描くテキスト。StyleSheet の外(インラインstyle)にも現れるため、
  // スタイルキー名か、同じ場所に出る記号そのもので見分ける。
  const GLYPH_CHARS = /[⛩♡♥↑←→›✓✕]/u;

  function fontSizeOffenders(source: string): string[] {
    const offenders: string[] = [];

    for (const match of source.matchAll(/fontSize: [0-9]+/g)) {
      const window = source.slice(Math.max(0, match.index - 200), match.index + 200);
      const isGlyph =
        GLYPH_CHARS.test(window) || [...GLYPH_STYLE_KEYS].some((key) => window.includes(key));
      if (!isGlyph) offenders.push(window.replace(/\s+/g, " ").trim().slice(0, 120));
    }

    return offenders;
  }

  it.each(screenFiles)("%s はグリフ以外で fontSize を直接指定しない", (file) => {
    // StyleSheet の中だけでなく、JSXのインラインstyleも対象にする
    // (記録・お気に入り・ランキングの各画面はインラインstyleで書かれている)。
    expect(fontSizeOffenders(readFileSync(resolve(mobileRoot, file), "utf8"))).toEqual([]);
  });

  it.each(screenFiles)("%s はグリフ以外で fontWeight 800 / 900 を使わない", (file) => {
    const source = readFileSync(resolve(mobileRoot, file), "utf8");
    const offenders: string[] = [];

    for (const match of source.matchAll(/fontWeight: "[89]00"/g)) {
      const window = source.slice(Math.max(0, match.index - 200), match.index + 200);
      const isGlyph =
        GLYPH_CHARS.test(window) || [...GLYPH_STYLE_KEYS].some((key) => window.includes(key));
      if (!isGlyph) offenders.push(window.replace(/\s+/g, " ").trim().slice(0, 120));
    }

    expect(offenders).toEqual([]);
  });
});
