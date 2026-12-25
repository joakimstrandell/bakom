/**
 * The color scale for the Bakom Score, used by the badges and the map markers.
 * Every color is light enough for dark text (at least 4.5:1), so a badge never has to
 * switch text color. colors.test.ts checks that for every score.
 */

type Hsl = [hue: number, saturation: number, lightness: number];

/**
 * Red, through orange and yellow, to green. The colors follow how places really score: about
 * half are between 62 and 75, so those are yellow, and only the best tenth or so is clearly green.
 */
const STOPS: [score: number, ...Hsl][] = [
  [0, 0, 88, 60],
  [45, 6, 92, 60],
  [56, 22, 96, 55],
  [64, 41, 98, 52],
  [70, 50, 98, 51],
  [75, 62, 80, 48],
  [80, 100, 58, 47],
  [86, 138, 62, 42],
  [100, 146, 70, 38],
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
  return [mix(0), mix(1), mix(2)];
}

const css = ([hue, saturation, lightness]: Hsl) => `hsl(${hue}, ${saturation}%, ${lightness}%)`;

/** The background for a score. Put dark text on it. */
export function scoreColor(score: number): string {
  return css(scoreHsl(score));
}

/** The edge of a map marker, a little darker than its fill. */
export function scoreStrokeColor(score: number): string {
  const [hue, saturation, lightness] = scoreHsl(score);
  return css([hue, saturation, Math.round(lightness * 7.5) / 10]);
}
