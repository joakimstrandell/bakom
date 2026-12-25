/**
 * Shared color utilities for Bakom Score visualization.
 * Used by Map markers, RestaurantDetail, and RestaurantList.
 */

/**
 * Multi-stop color gradient for Bakom Score 0–100.
 * Aligned with prestige tiers: red → orange → yellow → green
 * Each stop: [score, hue, saturation%, lightness%]
 *
 * Note: 100 is special-cased to gold in scoreColor()
 */
export const SCORE_COLOR_STOPS: [number, number, number, number][] = [
  //  score  hue   sat%  light%
  [0, 0, 70, 45], // Red
  [25, 15, 80, 48], // Red-orange
  [50, 45, 90, 50], // Yellow
  [75, 90, 60, 42], // Yellow-green
  [100, 140, 50, 32], // Green
];

/**
 * Interpolate a color from the score gradient.
 * @param score - Bakom Score (0-100)
 * @param lightnessOffset - Optional offset to make color darker/lighter
 */
export function interpolateScoreColor(score: number, lightnessOffset: number = 0): string {
  const [hue, sat, light] = interpolateHsl(score);
  return `hsl(${hue}, ${sat}%, ${light + lightnessOffset}%)`;
}

type Hsl = [hue: number, saturation: number, lightness: number];

const GOLD: Hsl = [43, 80, 50];

function interpolateHsl(score: number): Hsl {
  const s = Math.max(0, Math.min(100, score));

  // Find the two stops we're between
  let i = 0;
  while (i < SCORE_COLOR_STOPS.length - 2 && SCORE_COLOR_STOPS[i + 1][0] < s) i++;

  const [s0, h0, sat0, l0] = SCORE_COLOR_STOPS[i];
  const [s1, h1, sat1, l1] = SCORE_COLOR_STOPS[i + 1];

  const t = s1 === s0 ? 0 : (s - s0) / (s1 - s0);
  const hue = Math.round(h0 + t * (h1 - h0));
  const sat = Math.round(sat0 + t * (sat1 - sat0));
  const light = Math.round(l0 + t * (l1 - l0));

  return [hue, sat, light];
}

/**
 * Get the fill color for a score.
 * Perfect 100 gets special gold color.
 */
export function scoreColor(score: number): string {
  if (score >= 100) {
    return `hsl(${GOLD[0]}, ${GOLD[1]}%, ${GOLD[2]}%)`; // Gold for perfection
  }
  return interpolateScoreColor(score, 0);
}

/**
 * Get the stroke color for a score (darker than fill).
 */
export function scoreStrokeColor(score: number): string {
  return interpolateScoreColor(score, -10);
}

/** Relative luminance, as WCAG defines it. */
function luminance([hue, saturation, lightness]: Hsl): number {
  const s = saturation / 100;
  const l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

/** Black or white, whichever is easier to read on `scoreColor(score)`. */
export function scoreTextColor(score: number): "#000" | "#fff" {
  const background = luminance(score >= 100 ? GOLD : interpolateHsl(score));
  const onWhite = 1.05 / (background + 0.05);
  const onBlack = (background + 0.05) / 0.05;
  return onWhite >= 4.5 || onWhite > onBlack ? "#fff" : "#000";
}
