import { describe, expect, it } from "vitest";
import { scoreColor } from "./colors";

/** Relative luminance of --color-text, oklch(0.18 0.006 286) */
const TEXT_LUMINANCE = 0.006;

/** Contrast between the text color and an hsl() color, as WCAG defines it. */
function contrastWithText(color: string): number {
  const [hue, saturation, lightness] = color.match(/[\d.]+/g)!.map(Number);
  const l = lightness / 100;
  const a = (saturation / 100) * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
  return (luminance + 0.05) / (TEXT_LUMINANCE + 0.05);
}

describe("scoreColor", () => {
  it("is light enough for dark text at every score", () => {
    const scores = Array.from({ length: 101 }, (_, score) => score);
    expect(scores.filter((score) => contrastWithText(scoreColor(score)) < 4.5)).toEqual([]);
  });

  it("runs from red through yellow to green", () => {
    expect(scoreColor(0)).toBe("hsl(0, 88%, 60%)");
    expect(scoreColor(70)).toBe("hsl(50, 98%, 51%)");
    expect(scoreColor(100)).toBe("hsl(146, 70%, 38%)");
  });

  it("keeps scores outside the scale at its ends", () => {
    expect(scoreColor(-5)).toBe(scoreColor(0));
    expect(scoreColor(120)).toBe(scoreColor(100));
  });
});
