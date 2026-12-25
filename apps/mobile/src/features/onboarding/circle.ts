/** The line the user draws around the jar. Knows when it has gone all the way round. */
export interface Point {
  x: number;
  y: number;
}

/** A finger that has come this far round, in radians, has drawn a circle. */
const ALL_THE_WAY = Math.PI * 2 * 0.94;
/** Letting go after this much is enough, and the line is closed for them. */
const NEARLY = Math.PI * 2 * 0.62;

export class Circle {
  points: Point[] = [];
  private swept = 0;

  constructor(private middle: Point) {}

  start(point: Point) {
    this.points = [point];
    this.swept = 0;
  }

  /** Answers true once the line has gone round the jar. */
  add(point: Point): boolean {
    const last = this.points[this.points.length - 1];
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) < 5) return false;
    const angle = (p: Point) => Math.atan2(p.y - this.middle.y, p.x - this.middle.x);
    const turn = angle(point) - angle(last);
    // The short way round, across the place where angles start again.
    this.swept += Math.atan2(Math.sin(turn), Math.cos(turn));
    this.points.push(point);
    return Math.abs(this.swept) >= ALL_THE_WAY;
  }

  get nearlyRound() {
    return Math.abs(this.swept) >= NEARLY;
  }

  /** How far right the line reaches at a height, where the cloud will meet it. */
  edgeAt(y: number): number {
    const right = this.points.filter((p) => Math.abs(p.y - y) < 30 && p.x > this.middle.x).map((p) => p.x);
    return right.length > 0 ? Math.max(...right) : this.middle.x + 140;
  }
}

/** A circle drawn by a steady, but not a perfect, hand. */
export function steadyCircle({ x, y }: Point, across: number, down: number): Point[] {
  return Array.from({ length: 61 }, (_, i) => {
    const angle = -Math.PI / 2 + (i / 60) * Math.PI * 2.03;
    const reach = 1 + 0.018 * Math.sin(angle * 3) + 0.012 * (i / 60);
    return { x: x + Math.cos(angle) * across * reach, y: y + Math.sin(angle) * down * reach };
  });
}

/** A smooth path through the points. */
export function pathThrough(points: Point[], closed = false): string {
  if (points.length < 2) return '';
  const all = closed ? [...points, points[0]] : points;
  let path = `M${all[0].x.toFixed(1)} ${all[0].y.toFixed(1)}`;
  for (let i = 1; i < all.length - 1; i++) {
    const [a, b] = [all[i], all[i + 1]];
    path += `Q${a.x.toFixed(1)} ${a.y.toFixed(1)} ${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`;
  }
  const end = all[all.length - 1];
  return `${path}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}
