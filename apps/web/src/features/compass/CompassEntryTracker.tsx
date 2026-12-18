"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { trackSearchEvent } from "@/lib/analytics/searchEvents";

export default function CompassEntryTracker() {
  const searchParams = useSearchParams();
  const entryTrackedRef = useRef(false);

  useEffect(() => {
    if (entryTrackedRef.current) return;
    entryTrackedRef.current = true;

    trackSearchEvent("compass_entry", {
      referrer_source: searchParams.get("ref") === "home" ? "home" : "direct",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
