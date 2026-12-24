/**
 * A small ink pen. It follows a list of points with a line that swells, thins and wanders
 * a little, and returns the line's outline as an SVG path to fill.
 *
 * Points are flat lists: [x0, y0, x1, y1, ...]. Repeat a point to turn a sharp corner.
 */

export type Points = readonly number[];

/** Repeatable noise between -1 and 1 that changes smoothly along `t`. */
function wander(t: number, seed: number): number {
  return (
    (Math.sin(t * 1.7 + seed * 12.9) + Math.sin(t * 0.73 + seed * 4.1) + Math.sin(t * 3.1 + seed * 7.7) * 0.6) / 2.6
  );
}

const f = (n: number) => String(Math.round(n * 100) / 100);

/** Points along a smooth curve through `points`, about `spacing` apart. A closed curve ends near where it began. */
function follow(points: Points, spacing: number, closed = false): [number, number][] {
  const at = (i: number): [number, number] => {
    const last = points.length / 2 - 1;
    // Beyond either end, a closed curve looks across the join so that it stays smooth there.
    const k = 2 * (i < 0 ? (closed ? last - 1 : 0) : i > last ? (closed ? 1 : last) : i);
    return [points[k], points[k + 1]];
  };
  const line: [number, number][] = [at(0)];
  for (let i = 0; i < points.length / 2 - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const length = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const steps = Math.ceil(length / spacing);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const along = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      line.push([along(0), along(1)]);
    }
  }
  return line;
}

export interface PenOptions {
  /** Line width, in the same units as the points. */
  width: number;
  /** The same seed always draws the same line. */
  seed?: number;
  /** How far the line strays from its points, in the same units. */
  wobble?: number;
  closed?: boolean;
}

/** Distance between samples along a line, in line widths. Small enough to look smooth when drawn large. */
const STEP = 0.35;

export function penStroke(points: Points, { width, seed = 1, wobble = width * 0.12, closed }: PenOptions): string {
  const line = follow(points, width * STEP, closed);
  const last = line.length - 1;
  const taper = Math.min(3.5 / STEP, last / 2);
  const left: string[] = [];
  const right: string[] = [];
  line.forEach(([x, y], i) => {
    const before = line[Math.max(0, i - 1)];
    const after = line[Math.min(last, i + 1)];
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
    const nx = -(after[1] - before[1]) / length;
    const ny = (after[0] - before[0]) / length;
    const press = Math.min(1, 0.5 + (0.5 * Math.min(i, last - i)) / taper);
    const half = (width / 2) * press * (1 + 0.18 * wander(i * STEP * 0.3, seed + 3));
    const stray = wobble * wander(i * STEP * 0.23, seed);
    left.push(`${f(x + nx * (stray + half))} ${f(y + ny * (stray + half))}`);
    right.push(`${f(x + nx * (stray - half))} ${f(y + ny * (stray - half))}`);
  });
  return `M${left.join('L')}L${right.reverse().join('L')}Z`;
}

/** A closed shape through the points, for color inside a drawing. */
export function washShape(points: Points, spacing: number): string {
  return `M${follow(points, spacing, true)
    .map(([x, y]) => `${f(x)} ${f(y)}`)
    .join('L')}Z`;
}

/** The outline of a box as someone would draw it: bowed sides and uneven corners. */
export function boxPoints(width: number, height: number, radius: number, inset: number, seed: number): number[] {
  const r = Math.min(radius, width / 2 - inset, height / 2 - inset);
  const points: number[] = [];
  if (width - 2 * (inset + r) < 3 && height - 2 * (inset + r) < 3) {
    // Nothing left but corners: draw one round line, a touch uneven, that ends where it began.
    for (let i = 0; i <= 8; i++) {
      const angle = (i / 8) * Math.PI * 2 - 2;
      const reach = 1 + 0.03 * wander(i * 2.3, seed);
      points.push(width / 2 + Math.cos(angle) * r * reach, height / 2 + Math.sin(angle) * r * reach);
    }
    return points;
  }
  let n = 0;
  const put = (x: number, y: number, sway = 1) => {
    n++;
    points.push(x + sway * wander(n * 2.3, seed), y + sway * wander(n * 3.7, seed + 9));
  };
  const [l, t, right, b] = [inset, inset, width - inset, height - inset];
  const bend = r * 0.3;
  const side = (x0: number, y0: number, x1: number, y1: number) => {
    const pieces = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 70));
    for (let i = 1; i < pieces; i++) put(x0 + ((x1 - x0) * i) / pieces, y0 + ((y1 - y0) * i) / pieces);
  };
  // Each side runs between two corners. With no straight part left, one point is enough:
  // two in the same place would turn a sharp corner.
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    if (Math.hypot(x1 - x0, y1 - y0) < 3) {
      put((x0 + x1) / 2, (y0 + y1) / 2, 0.6);
      return;
    }
    put(x0, y0, 0.6);
    side(x0, y0, x1, y1);
    put(x1, y1, 0.6);
  };
  edge(l + r, t, right - r, t);
  put(right - bend, t + bend, 0.8);
  edge(right, t + r, right, b - r);
  put(right - bend, b - bend, 0.8);
  edge(right - r, b, l + r, b);
  put(l + bend, b - bend, 0.8);
  edge(l, b - r, l, t + r);
  put(l + bend, t + bend, 0.8);
  // Meets the start without quite matching it, as a hand does.
  points.push(points[0] + 1.5, points[1] - 0.4);
  return points;
}

/** A steady number for any text, so that each button has its own lines but keeps them. */
export function seedFrom(text: string): number {
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) % 997;
  return seed / 10;
}
