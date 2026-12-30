import { describe, it, expect } from "vitest";
import { DATA_MODES, parseMapPath } from "./categories";
import { findVenueDetails, findVenueExtras, findVenueSummaries } from "./venues.server";
import { filterRestaurants, DEFAULT_FILTERS } from "../lib/filters";

describe("parseMapPath", () => {
  it.each([
    ["/", "restaurants", undefined],
    ["/r/ett-hem", "restaurants", "ett-hem"],
    ["/b", "bars", undefined],
    ["/b/tjoget", "bars", "tjoget"],
    ["/f/", "fika", undefined],
    ["/h/ett%20hem", "hotels", "ett hem"],
    ["/h/%E0%A4%A", "hotels", "%E0%A4%A"],
  ])("%s", (path, mode, venueId) => {
    expect(parseMapPath(path)).toEqual({ mode, venueId });
  });
});

describe("venue data", () => {
  it.each(DATA_MODES)("%s: summaries leave out detail-only fields", async (mode) => {
    const list = await findVenueSummaries(mode);
    expect(list.length).toBeGreaterThan(0);
    for (const field of ["links", "website", "phone", "googleRatingCount", "quotes"]) {
      expect(list.some((v) => field in v)).toBe(false);
    }
  });

  it.each(DATA_MODES)("%s: every summary has matching details", async (mode) => {
    for (const summary of await findVenueSummaries(mode)) {
      const found = await findVenueDetails(mode, summary.id);
      expect(found?.category).toBe(mode);
      const { lat, lng, ...rest } = summary;
      expect(found?.venue).toMatchObject(JSON.parse(JSON.stringify(rest)));
      expect(found?.venue.lat).toBeCloseTo(lat!, 5);
      expect(found?.venue.lng).toBeCloseTo(lng!, 5);
    }
  });

  it.each(DATA_MODES)("%s: summary and extras together are the complete venue", async (mode) => {
    const extras = await findVenueExtras(mode);
    for (const summary of await findVenueSummaries(mode)) {
      const { venue } = (await findVenueDetails(mode, summary.id))!;
      const { lat: _lat, lng: _lng, ...rest } = venue;
      expect({ ...summary, ...extras[summary.id] }).toMatchObject(rest);
    }
  });

  it("filters give the same venues on summaries as on complete venues", async () => {
    const summaries = await findVenueSummaries("restaurants");
    const full = await Promise.all(
      summaries.map(async (v) => (await findVenueDetails("restaurants", v.id))!.venue)
    );
    const cases = [
      { searchQuery: "sushi" },
      { selectedCuisines: new Set(["Italienskt"]) },
      { selectedPrices: new Set(["lyx"]) },
      { selectedMichelin: new Set(["1_star" as const]) },
      { google: { min: 4.5, max: 5 } },
      { selectedMeals: new Set(["lunch" as const]) },
    ];
    for (const change of cases) {
      const filters = { ...DEFAULT_FILTERS, ...change };
      const ids = filterRestaurants(summaries, filters).map((v) => v.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(ids).toEqual(filterRestaurants(full, filters).map((v) => v.id));
    }
  });

  it("finds a venue opened under another category, and nothing for an unknown id", async () => {
    const [hotel] = await findVenueSummaries("hotels");
    expect((await findVenueDetails("restaurants", hotel.id))?.category).toBe("hotels");
    expect(await findVenueDetails("restaurants", "no-such-place")).toBeNull();
  });
});
