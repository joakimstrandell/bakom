import { describe, expect, it } from "vitest";
import { scoreColor } from "./colors";

/** Contrast between white and an hsl() color, as WCAG defines it. */
function contrastWithWhite(color: string): number {
  const [hue, saturation, lightness] = color.match(/[\d.]+/g)!.map(Number);
  const l = lightness / 100;
  const a = (saturation / 100) * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 1.05 / (0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4) + 0.05);
}

describe("scoreColor", () => {
  it("is dark enough for white text at every score", () => {
    const scores = Array.from({ length: 101 }, (_, score) => score);
    expect(scores.filter((score) => contrastWithWhite(scoreColor(score)) < 4.5)).toEqual([]);
  });

  it("runs from red to green", () => {
    expect(scoreColor(0)).toBe("hsl(355, 65%, 45%)");
    expect(scoreColor(100)).toBe("hsl(158, 75%, 24%)");
  });

  it("keeps scores outside the scale at its ends", () => {
    expect(scoreColor(-5)).toBe(scoreColor(0));
    expect(scoreColor(120)).toBe(scoreColor(100));
  });
});
