import { describe, expect, it } from "vitest";
import { priceLabel } from "./price";

describe("priceLabel", () => {
  it.each([
    ["budget", "€"],
    ["lyx", "€€€"],
    ["$$-$$$", "€€–€€€"],
    ["other", ""],
    [undefined, ""],
  ])("shows %s as %s", (value, label) => {
    expect(priceLabel(value)).toBe(label);
  });
});
