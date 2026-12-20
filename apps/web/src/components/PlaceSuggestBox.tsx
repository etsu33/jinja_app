"use client";

import { useEffect, useId, useState } from "react";
import type { Shrine } from "@/lib/api/shrines";
import { fetchPlaceCacheSuggest } from "@/lib/api/placeCaches";
import { fetchPlacesResolveSuggest } from "@/lib/api/placesResolveSuggest";
import type { SuggestItem } from "./placeSuggest.types";

const DB_MIN = 3;
const PLACES_LIMIT = 5;

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSelect: (it: Shrine) => void;
  limit?: number;
};

async function ingest(place_id: string): Promise<Shrine> {
  const r = await fetch("/api/my/shrines/ingest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ place_id }),
  });
  if (!r.ok) throw new Error(`ingest failed: ${r.status}`);
  return r.json();
}

// 未登録の Place は backend が Shrine を作らず 404 を返す（Shrine マスタの新規作成は staff 限定）。
export function ingestErrorMessage(message: string): string {
  if (message.includes("401")) return "取り込みにはログインが必要です。";
  if (message.includes("404")) return "この場所はまだ神社として登録されていません。";
  return message;
}

export function PlaceSuggestBox({ value, onChange, onSelect, limit = 10 }: Props) {
  const inputId = useId();
  const [debounced, setDebounced] = useState(value);
  const [items, setItems] = useState<SuggestItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [ingestingKey, setIngestingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value.trim()), 300);
    return () => window.clearTimeout(id);
  }, [value]);

  useEffect(() => {
    if (!debounced || debounced.length < 2) {
      setItems([]);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        const db = await fetchPlaceCacheSuggest(debounced, limit);
        const dbItems: SuggestItem[] = db.map((shrine) => ({
          kind: "db",
          key: `db:${(shrine as any).id ?? shrine.name_jp ?? ""}`,
          shrine,
        }));

        if (db.length >= DB_MIN) {
          if (!cancelled) setItems(dbItems);
          return;
        }

        const places = await fetchPlacesResolveSuggest(debounced, PLACES_LIMIT);
        const placeItems: SuggestItem[] = places.map((p) => ({
          kind: "places",
          key: `places:${p.place_id}`,
          place: p,
        }));

        if (!cancelled) setItems([...dbItems, ...placeItems]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debounced, limit]);

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--kt-color-text-primary)]">
        神社名・場所から探す
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="神社名や場所を、そっと入れる"
        className="min-h-11 w-full rounded-3xl border border-[var(--kt-color-border-strong)] bg-[var(--kt-color-surface-default)] px-4 py-2 text-base text-[var(--kt-color-text-primary)] placeholder:text-sm placeholder:text-[var(--kt-color-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kt-color-border-focus)]"
      />

      <div role="status">
        {loading ? <p className="text-xs text-[var(--kt-color-text-muted)]">候補を整えています…</p> : null}
      </div>
      {error ? (
        <div role="alert" className="text-xs text-[var(--kt-color-status-error)]">
          {error}
        </div>
      ) : null}

      {items.length ? (
        <div className="rounded-3xl border border-[var(--kt-color-border-default)] bg-[var(--kt-color-surface-default)] py-0.5">
          {items.map((it) => {
            if (it.kind === "db") {
              const s = it.shrine;
              return (
                <button
                  key={it.key}
                  type="button"
                  onClick={() => onSelect(s)}
                  className="block min-h-11 w-full px-4 py-2 text-left text-sm text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)]"
                >
                  <div className="font-medium">{s.name_jp}</div>
                  {(s as any).address ? (
                    <div className="mt-0.5 text-xs text-[var(--kt-color-text-muted)]">{(s as any).address}</div>
                  ) : null}
                </button>
              );
            }

            // places
            const p = it.place;
            const busy = ingestingKey === it.key;

            return (
              <button
                key={it.key}
                type="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    setError(null);
                    setIngestingKey(it.key);
                    const shrine = await ingest(p.place_id);
                    onSelect(shrine);
                  } catch (e) {
                    const msg = e instanceof Error ? e.message : String(e);
                    setError(ingestErrorMessage(msg));
                  } finally {
                    setIngestingKey(null);
                  }
                }}
                className={`block min-h-11 w-full px-4 py-2 text-left text-sm text-[var(--kt-color-text-primary)] hover:bg-[var(--kt-color-background-subtle)] ${
                  busy ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                <div className="font-medium">{p.name}</div>
                {p.address ? <div className="mt-0.5 text-xs text-[var(--kt-color-text-muted)]">{p.address}</div> : null}
                <div className="mt-0.5 text-xs text-[var(--kt-color-action-primary)]">
                  {busy ? "取り込み中…" : "未登録: 取り込んで選択"}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
