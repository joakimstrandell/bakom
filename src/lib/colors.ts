/**
 * The color scale for the Bakom Score, used by the badges and the map markers.
 * Every color is dark enough for white text (at least 4.5:1), so a badge never has to
 * switch text color. colors.test.ts checks that for every score.
 */

type Hsl = [hue: number, saturation: number, lightness: number];

/** Red, through orange and olive, to green. Hues below 0 are reds on the pink side. */
const STOPS: [score: number, ...Hsl][] = [
  [0, -5, 65, 45],
  [30, 14, 82, 41],
  [52, 30, 92, 33],
  [66, 50, 88, 26],
  [78, 78, 65, 25],
  [88, 122, 48, 29],
  [100, 158, 75, 24],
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
