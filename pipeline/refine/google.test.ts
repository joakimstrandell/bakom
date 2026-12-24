import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadData, saveData } from "../utils/save.js";
import { refineWithGoogle } from "./google.js";

vi.mock("../utils/save.js", () => ({ loadData: vi.fn(), saveData: vi.fn() }));

const venue = (id: string) => ({
  id,
  name: id,
  city: "Stockholm",
  venueType: "restaurant",
  sources: [],
  ratings: {},
  sourceCount: 1,
});

let files: Record<string, unknown>;
const fetchMock = vi.fn();

const refinedIds = () =>
  (files["venues-refined.json"] as { venues: { id: string }[] }).venues.map(
    (v) => v.id,
  );

beforeEach(() => {
  files = {
    "venues-merged.json": [venue("closed"), venue("new-a"), venue("new-b")],
    // Looked up earlier and removed as closed, so it is only in the cache
    "google-lookups.json": {
      closed: { googlePlaceId: "p-closed", queriedAt: "2026-05-12" },
    },
  };
  vi.mocked(loadData).mockImplementation((f) => (files[f] ?? null) as never);
  vi.mocked(saveData).mockImplementation((f, data) => {
    files[f] = structuredClone(data);
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("refineWithGoogle", () => {
  it("makes no calls and needs no key with limit 0", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "");
    await refineWithGoogle({ limit: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refinedIds()).toEqual(["new-a", "new-b"]);
  });

  it("requires a key when there are lookups to make", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "");
    await expect(refineWithGoogle()).rejects.toThrow("GOOGLE_PLACES_API_KEY");
  });

  it("does not bring back closed venues when limited", async () => {
    fetchMock.mockResolvedValue(Response.json({ places: [] }));
    await refineWithGoogle({ limit: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // new-a was looked up and not found, new-b waits for the next run
    expect(refinedIds()).toEqual(["new-b"]);
  });

  it("stops on a rejected key, fails, and leaves venues to retry", async () => {
    fetchMock.mockResolvedValue(new Response("denied", { status: 403 }));
    await expect(refineWithGoogle()).rejects.toThrow("1 Google lookup(s) failed");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(files["google-lookups.json"]).not.toHaveProperty("new-a");
    expect(refinedIds()).toEqual(["new-a", "new-b"]);
  });

  it("continues past a server error but still fails the run", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("oops", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ places: [] }));
    await expect(refineWithGoogle()).rejects.toThrow("1 Google lookup(s) failed");
    expect(files["google-lookups.json"]).toHaveProperty("new-b");
    expect(refinedIds()).toEqual(["new-a"]);
  });
});
