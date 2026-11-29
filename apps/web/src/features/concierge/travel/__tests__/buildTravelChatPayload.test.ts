import { describe, expect, it } from "vitest";

import { buildTravelChatPayload, hasNoShrinesInRegion, pickTravelRecommendations } from "../buildTravelChatPayload";
import { TRAVEL_INTERESTS, TRAVEL_REGIONS } from "../travelInputs";

describe("buildTravelChatPayload", () => {
  const base = { query: "  Somewhere quiet  ", interest: "sacred_nature", region: "Tokyo" };

  it("sends travel mode, English, region, interest and the current location", () => {
    expect(buildTravelChatPayload(base, { lat: 35.68, lng: 139.76 })).toEqual({
      query: "Somewhere quiet",
      mode: "travel",
      language: "en",
      interest: "sacred_nature",
      region: "Tokyo",
      lat: 35.68,
      lng: 139.76,
    });
  });

  it("omits lat/lng when the location is unavailable", () => {
    expect(buildTravelChatPayload(base, null)).toEqual({
      query: "Somewhere quiet",
      mode: "travel",
      language: "en",
      interest: "sacred_nature",
      region: "Tokyo",
    });
  });

  it("allows an empty consultation text when region and interest are chosen", () => {
    expect(buildTravelChatPayload({ ...base, query: "   " }, null)?.query).toBe("");
  });

  it("returns null without a region or an interest, or with unknown values", () => {
    expect(buildTravelChatPayload({ ...base, region: "" }, null)).toBeNull();
    expect(buildTravelChatPayload({ ...base, interest: "" }, null)).toBeNull();
    expect(buildTravelChatPayload({ ...base, region: "Hakone" }, null)).toBeNull();
    expect(buildTravelChatPayload({ ...base, interest: "sumo" }, null)).toBeNull();
  });

  it("never sends birthdate or profile fields", () => {
    const payload = buildTravelChatPayload(base, { lat: 1, lng: 2 }) as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(["interest", "language", "lat", "lng", "mode", "query", "region"]);
  });
});

describe("hasNoShrinesInRegion", () => {
  it("is true only when the backend says the region had no shrines", () => {
    expect(hasNoShrinesInRegion({ feature_words_en: { region: { status: "no_candidates" } } })).toBe(true);
    expect(hasNoShrinesInRegion({ feature_words_en: { region: { status: "ok" } } })).toBe(false);
    expect(hasNoShrinesInRegion({ feature_words_en: { region: null } })).toBe(false);
    expect(hasNoShrinesInRegion(null)).toBe(false);
  });
});

describe("pickTravelRecommendations", () => {
  it("keeps name, detail link, English reason, address and distance", () => {
    const body = {
      data: {
        recommendations: [
          {
            name: "赤坂氷川神社",
            shrine_id: 60,
            reason: "静かな杜",
            travel_reason_en: { type: "matches", text: "Matches your interests: sacred forest, quiet" },
            address: "東京都港区",
            distance_m: 1200,
          },
          { display_name: "日枝神社", id: "43" },
        ],
      },
    };
    expect(pickTravelRecommendations(body)).toEqual([
      {
        key: "shrine-60",
        name: "赤坂氷川神社",
        href: "/en/shrines/60",
        reason: "Matches your interests: sacred forest, quiet",
        address: "東京都港区",
        distanceM: 1200,
      },
      { key: "shrine-43", name: "日枝神社", href: "/en/shrines/43", reason: null, address: null, distanceM: null },
    ]);
  });

  it("never shows the Japanese reason on the English page", () => {
    const [rec] = pickTravelRecommendations({
      data: { recommendations: [{ name: "神社", shrine_id: 1, reason: "日本語の理由", travel_reason_en: null }] },
    });
    expect(rec.reason).toBeNull();
  });

  it("skips rows without a name and tolerates odd shapes", () => {
    expect(pickTravelRecommendations({ data: { recommendations: [{ shrine_id: 1 }, null, { name: "  " }] } })).toEqual([]);
    expect(pickTravelRecommendations(null)).toEqual([]);
    expect(pickTravelRecommendations({ data: {} })).toEqual([]);
  });

  it("has no detail link when the id is missing or invalid", () => {
    const [rec] = pickTravelRecommendations({ data: { recommendations: [{ name: "神社", shrine_id: "abc" }] } });
    expect(rec.href).toBeNull();
    expect(rec.key).toBe("rec-0");
  });
});

describe("travelInputs", () => {
  it("matches the six interests decided on 2026-11-29 (same ids as the backend)", () => {
    expect(TRAVEL_INTERESTS.map((i) => i.id)).toEqual([
      "japanese_history",
      "mythology_legends",
      "sacred_nature",
      "architecture_treasures",
      "goshuin_charms",
      "rituals_performances",
    ]);
  });

  it("lists all 47 prefectures once", () => {
    expect(TRAVEL_REGIONS).toHaveLength(47);
    expect(new Set(TRAVEL_REGIONS).size).toBe(47);
  });
});
