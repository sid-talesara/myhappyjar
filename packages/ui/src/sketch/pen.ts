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

/** The same smooth curve the pen would follow, for drawing it with something other than SVG. */
export const smooth = (points: Points, spacing: number, closed = false): [number, number][] =>
  follow(points, spacing, closed);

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
    points.push(x + 1.7 * sway * wander(n * 2.3, seed), y + 1.7 * sway * wander(n * 3.7, seed + 9));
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

/**
 * Four quick strokes for a sheet of paper. The corners land roughly where they should, the
 * sides bow, and each stroke runs a little past its corner.
 */
export function sheetSides(width: number, height: number, seed: number): number[][] {
  const inset = 6;
  const reach = Math.min(5, height * 0.06);
  const corner = (x: number, y: number, i: number): [number, number] => [
    x + reach * wander(i * 5.3, seed),
    y + reach * wander(i * 7.9, seed + 5),
  ];
  const corners = [
    corner(inset, inset, 1),
    corner(width - inset, inset, 2),
    corner(width - inset, height - inset, 3),
    corner(inset, height - inset, 4),
  ];
  return corners.map(([x0, y0], side) => {
    const [x1, y1] = corners[(side + 1) % 4];
    const length = Math.hypot(x1 - x0, y1 - y0);
    const [dx, dy] = [(x1 - x0) / length, (y1 - y0) / length];
    const past = Math.min(5, length * 0.08);
    const before = past * (0.5 + 0.5 * wander(side * 3.1, seed + 2));
    const after = past * (0.6 + 0.4 * wander(side * 4.7, seed + 3));
    const points = [x0 - dx * before, y0 - dy * before];
    const pieces = Math.max(2, Math.round(length / 55));
    for (let i = 1; i < pieces; i++) {
      const sway = Math.min(2.8, height * 0.035) * wander(i * 1.9 + side * 11, seed + 7);
      points.push(x0 + (dx * length * i) / pieces - dy * sway, y0 + (dy * length * i) / pieces + dx * sway);
    }
    points.push(x1 + dx * after, y1 + dy * after);
    return points;
  });
}

/** Slanted back-and-forth coloring across a box, to stroke with a broad, faint line. */
export function scribble(width: number, height: number, seed: number, gap = 11): string {
  const inset = 7;
  const [w, h] = [width - inset * 2, height - inset * 2];
  const lean = 0.7;
  const span = w + h * lean;
  const path: string[] = [];
  let down = true;
  for (let d = gap * 0.6, i = 0; d < span; d += gap, i++) {
    // The line that meets the top edge at x = d and slants down to the left
    const jitter = gap * 0.75 * wander(i * 2.7, seed);
    const turn = gap * 0.6 * wander(i * 4.3, seed + 4);
    const reach = (i % 3) * 1.5;
    const top: [number, number] = d <= w ? [d, 0] : [w, (d - w) / lean];
    const bottom: [number, number] = d - h * lean >= 0 ? [d - h * lean, h] : [0, d / lean];
    const [from, to] = down ? [top, bottom] : [bottom, top];
    const at = ([x, y]: [number, number]) =>
      `${f(inset + x + jitter)} ${f(inset + y + turn * 0.5 + (y === 0 ? reach : -reach))}`;
    const middle = `${f(inset + (from[0] + to[0]) / 2 + turn)} ${f(inset + (from[1] + to[1]) / 2 + 2)}`;
    path.push(`${i === 0 ? 'M' : 'L'}${at(from)}Q${middle} ${at(to)}`);
    down = !down;
  }
  return path.join('');
}

/** A steady number for any text, so that each button has its own lines but keeps them. */
export function seedFrom(text: string): number {
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) % 997;
  return seed / 10;
}
