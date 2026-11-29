"use client";

import { useState } from "react";

import ShrineCardCompact from "@/components/shrines/ShrineCardCompact";
import {
  buildTravelChatPayload,
  hasNoShrinesInRegion,
  pickTravelRecommendations,
  type TravelOrigin,
  type TravelRecommendation,
} from "@/features/concierge/travel/buildTravelChatPayload";
import { TRAVEL_INTERESTS, TRAVEL_REGIONS } from "@/features/concierge/travel/travelInputs";
import { postConciergeChat } from "@/lib/api/conciergeChat";

type LocationState = "idle" | "locating" | "ready" | "unavailable";

// 現在地を1回だけ取る。取れなければ null（出発地点なしで送る）。
function getCurrentOrigin(): Promise<TravelOrigin | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  });
}

export default function TravelConciergeClient() {
  const [region, setRegion] = useState("");
  const [interest, setInterest] = useState("");
  const [query, setQuery] = useState("");
  const [locationState, setLocationState] = useState<LocationState>("idle");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<TravelRecommendation[] | null>(null);
  // 結果を出したときの地域。0件の案内に使う（選び直しても前の結果の地域名を出す）。
  const [emptyRegion, setEmptyRegion] = useState<string | null>(null);

  // 地域と興味は必須、相談文は任意（2026-11-29）
  const canSend = region !== "" && interest !== "" && !sending;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;

    setSending(true);
    setError(null);
    setLocationState("locating");
    const origin = await getCurrentOrigin();
    setLocationState(origin ? "ready" : "unavailable");

    const payload = buildTravelChatPayload({ query, interest, region }, origin);
    if (!payload) {
      setSending(false);
      return;
    }

    try {
      const body = await postConciergeChat(payload);
      setResults(pickTravelRecommendations(body));
      setEmptyRegion(hasNoShrinesInRegion(body) ? payload.region : null);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    // サイト全体は lang="ja" なので、このページの本文だけ英語として読み上げられるようにする
    <main lang="en" className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Find a shrine to visit</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Choose where you are going and what interests you most. We will suggest shrines in that area.
      </p>
      <p className="mt-1 text-xs text-neutral-500">
        Preview: shrine names are currently shown in Japanese. We use your current location to show distances.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="space-y-2">
          <label htmlFor="travel-region" className="block text-sm font-medium">
            Where would you like to explore?
          </label>
          <select
            id="travel-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            required
            className="w-full rounded-md border border-neutral-300 p-3 text-base"
          >
            <option value="">Choose a prefecture</option>
            {TRAVEL_REGIONS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">What interests you most about Japanese shrines?</legend>
          <div className="flex flex-wrap gap-2">
            {TRAVEL_INTERESTS.map((item) => {
              const selected = interest === item.id;
              return (
                <label
                  key={item.id}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${
                    selected ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 text-neutral-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="travel-interest"
                    value={item.id}
                    checked={selected}
                    onChange={() => setInterest(item.id)}
                    className="sr-only"
                  />
                  {item.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <label htmlFor="travel-query" className="block text-sm font-medium">
          Anything else? (optional)
        </label>
        <textarea
          id="travel-query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={3}
          maxLength={500}
          className="w-full rounded-md border border-neutral-300 p-3 text-base"
          placeholder="Somewhere quiet with old trees"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {sending ? "Searching..." : "Find shrines"}
        </button>
        {locationState === "unavailable" ? (
          <p className="text-xs text-neutral-500" role="status">
            We could not get your location, so results are not based on where you are.
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
      </form>

      {results ? (
        <section aria-label="Recommended shrines" className="mt-8 space-y-3">
          {results.length === 0 ? (
            <p className="text-sm text-neutral-600">
              {emptyRegion
                ? `We don't have shrines in ${emptyRegion} yet. Please choose another prefecture.`
                : "No shrines found. Try another interest or prefecture."}
            </p>
          ) : (
            results.map((rec) => (
              <ShrineCardCompact
                key={rec.key}
                name={rec.name}
                href={rec.href}
                reason={rec.reason}
                address={rec.address}
                distanceM={rec.distanceM}
              />
            ))
          )}
        </section>
      ) : null}
    </main>
  );
}
