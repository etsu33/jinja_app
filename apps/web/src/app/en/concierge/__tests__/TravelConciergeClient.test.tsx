import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const postConciergeChat = vi.fn();
vi.mock("@/lib/api/conciergeChat", () => ({ postConciergeChat: (p: unknown) => postConciergeChat(p) }));

import TravelConciergeClient from "../TravelConciergeClient";
import { metadata } from "../page";

function mockGeolocation(result: { lat: number; lng: number } | null) {
  const getCurrentPosition = vi.fn((ok: PositionCallback, fail: PositionErrorCallback) => {
    if (result) ok({ coords: { latitude: result.lat, longitude: result.lng } } as GeolocationPosition);
    else fail({ code: 1 } as GeolocationPositionError);
  });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
}

describe("/en/concierge (preview)", () => {
  beforeEach(() => {
    postConciergeChat.mockReset();
    postConciergeChat.mockResolvedValue({
      data: { recommendations: [{ name: "赤坂氷川神社", shrine_id: 60, reason: "静かな杜", distance_m: 900 }] },
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("is not indexed by search engines", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  function choose(region: string, interestLabel: string) {
    fireEvent.change(screen.getByLabelText("Where would you like to explore?"), { target: { value: region } });
    fireEvent.click(screen.getByLabelText(interestLabel));
  }

  it("sends travel mode in English with region, interest and location, and shows the results", async () => {
    mockGeolocation({ lat: 35.67, lng: 139.73 });
    render(<TravelConciergeClient />);

    choose("Tokyo", "Sacred Nature");
    fireEvent.change(screen.getByLabelText("Anything else? (optional)"), { target: { value: "Somewhere quiet" } });
    fireEvent.click(screen.getByRole("button", { name: "Find shrines" }));

    await waitFor(() => expect(postConciergeChat).toHaveBeenCalledTimes(1));
    expect(postConciergeChat).toHaveBeenCalledWith({
      query: "Somewhere quiet",
      mode: "travel",
      language: "en",
      interest: "sacred_nature",
      region: "Tokyo",
      lat: 35.67,
      lng: 139.73,
    });
    expect(await screen.findByText("赤坂氷川神社")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /赤坂氷川神社|詳細/ })).toHaveAttribute("href", "/en/shrines/60");
  });

  it("sends without text and without a location, and says so", async () => {
    mockGeolocation(null);
    render(<TravelConciergeClient />);

    choose("Kyoto", "Japanese History");
    fireEvent.click(screen.getByRole("button", { name: "Find shrines" }));

    await waitFor(() =>
      expect(postConciergeChat).toHaveBeenCalledWith({
        query: "",
        mode: "travel",
        language: "en",
        interest: "japanese_history",
        region: "Kyoto",
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("could not get your location");
  });

  it("needs both a region and an interest", () => {
    render(<TravelConciergeClient />);
    const button = screen.getByRole("button", { name: "Find shrines" });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Where would you like to explore?"), { target: { value: "Tokyo" } });
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Goshuin & Charms"));
    expect(button).toBeEnabled();
  });

  it("asks for another prefecture when the region has no shrines", async () => {
    mockGeolocation(null);
    postConciergeChat.mockResolvedValueOnce({
      data: { recommendations: [] },
      feature_words_en: { region: { id: "hokkaido", label: "Hokkaido", status: "no_candidates", candidate_count: 0 } },
    });
    render(<TravelConciergeClient />);

    choose("Hokkaido", "Japanese History");
    fireEvent.click(screen.getByRole("button", { name: "Find shrines" }));

    expect(await screen.findByText(/We don't have shrines in Hokkaido yet/)).toBeInTheDocument();
  });

  it("shows an error when the request fails", async () => {
    mockGeolocation(null);
    postConciergeChat.mockRejectedValueOnce(new Error("chat failed: 500"));
    render(<TravelConciergeClient />);

    choose("Tokyo", "Japanese History");
    fireEvent.click(screen.getByRole("button", { name: "Find shrines" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
  });
});
