/**
 * The color scale for the Bakom Score, used by the badges and the map markers.
 * Every color is dark enough for white text (at least 4.5:1), so a badge never has to
 * switch text color. colors.test.ts checks that for every score.
 */

type Hsl = [hue: number, saturation: number, lightness: number];

/**
 * Red, pink, purple, blue, teal and green. The scale goes this way round because yellow and
 * orange turn brown and olive when they are dark enough for white text. Most places score
 * 55 to 80, so most of the colors are there. Hues count down from red, so they are negative.
 */
const STOPS: [score: number, ...Hsl][] = [
  [0, -5, 78, 49],
  [45, -8, 80, 49],
  [54, -25, 78, 47],
  [61, -55, 66, 45],
  [67, -90, 64, 54],
  [72, -125, 75, 58],
  [76, -155, 88, 40],
  [80, -172, 92, 29],
  [82, -180, 92, 26.5],
  [85, -200, 88, 27],
  [100, -215, 85, 25],
];

function scoreHsl(score: number): Hsl {
  const s = Math.max(0, Math.min(100, score));
  const next = Math.max(
    1,
    STOPS.findIndex(([at]) => at >= s)
  );
  const [from, ...a] = STOPS[next - 1];
  const [to, ...b] = STOPS[next];
  const t = (s - from) / (to - from);
  const mix = (i: number) => Math.round((a[i] + t * (b[i] - a[i])) * 10) / 10;
  return [(mix(0) + 360) % 360, mix(1), mix(2)];
}

const css = ([hue, saturation, lightness]: Hsl) => `hsl(${hue}, ${saturation}%, ${lightness}%)`;

/** The background for a score. Put white on it. */
export function scoreColor(score: number): string {
  return css(scoreHsl(score));
}

/** The edge of a map marker, a little darker than its fill. */
export function scoreStrokeColor(score: number): string {
  const [hue, saturation, lightness] = scoreHsl(score);
  return css([hue, saturation, Math.round(lightness * 7.5) / 10]);
}
