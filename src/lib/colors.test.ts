import { describe, expect, it } from "vitest";
import { scoreColor, scoreTextColor } from "./colors";

describe("scoreTextColor", () => {
  it("uses white on dark green and red", () => {
    expect(scoreTextColor(98)).toBe("#fff");
    expect(scoreTextColor(0)).toBe("#fff");
  });

  it("uses black on yellow and gold", () => {
    expect(scoreTextColor(50)).toBe("#000");
    expect(scoreTextColor(100)).toBe("#000");
  });
});

describe("scoreColor", () => {
  it("runs from red through yellow to green, with gold for 100", () => {
    expect([0, 50, 99, 100].map(scoreColor)).toEqual([
      "hsl(0, 70%, 45%)",
      "hsl(45, 90%, 50%)",
      "hsl(138, 50%, 32%)",
      "hsl(43, 80%, 50%)",
    ]);
  });
});
