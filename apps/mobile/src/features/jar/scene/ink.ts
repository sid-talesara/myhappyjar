/**
 * The pen that draws the jar. Strokes and flat color are laid out in screen points, on top of
 * places worked out in 3D, so the lines keep their weight and wobble however the jar is turned.
 */
import { createProgram, type GL, type Program } from './gl';
import { INK } from './shaders';

export type Point = [x: number, y: number];
export type Ink = readonly [red: number, green: number, blue: number, alpha: number];

const NOISE_SIZE = 512;
const NOISE_STEP = 0.12;
/** Smooth, repeatable noise between -1 and 1, looked up rather than worked out for speed. */
const NOISE = Float32Array.from({ length: NOISE_SIZE }, (_, i) => {
  const turn = (i / NOISE_SIZE) * Math.PI * 2;
  return (Math.sin(turn * 17 + 1.3) + Math.sin(turn * 7 + 4.1) + Math.sin(turn * 31 + 2.6) * 0.6) / 2.6;
});
export function noise(t: number, seed: number): number {
  const at = t / NOISE_STEP + seed * 97.3;
  const i = Math.floor(at);
  const next = at - i;
  return NOISE[i % NOISE_SIZE] * (1 - next) + NOISE[(i + 1) % NOISE_SIZE] * next;
}

export interface StrokeOptions {
  width: number;
  ink: Ink;
  /** The same seed always draws the same line. */
  seed: number;
  /** How far the line strays, in points. */
  stray?: number;
  /** Distance between samples in points. Zero uses only the points given. */
  step?: number;
}

/** Rounds the corners of a line by cutting them, twice. */
export function soften(points: Point[]): Point[] {
  let line = points;
  for (let pass = 0; pass < 2; pass++) {
    const next: Point[] = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/** Rounds the corners of a closed shape by cutting them, twice. */
export function round(points: Point[]): Point[] {
  let shape = points;
  for (let pass = 0; pass < 2; pass++) {
    shape = shape.flatMap(([ax, ay], i): Point[] => {
      const [bx, by] = shape[(i + 1) % shape.length];
      return [
        [ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25],
        [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75],
      ];
    });
  }
  return shape;
}

const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Cuts any simple shape into triangles, one ear at a time. */
function triangulate(points: Point[]): [Point, Point, Point][] {
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);
  const rest = area > 0 ? [...points] : [...points].reverse();
  const triangles: [Point, Point, Point][] = [];
  while (rest.length > 3) {
    const ear = rest.findIndex((b, i) => {
      const a = rest[(i + rest.length - 1) % rest.length];
      const c = rest[(i + 1) % rest.length];
      if (cross(a, b, c) <= 0) return false;
      return rest.every(
        (p) => p === a || p === b || p === c || cross(a, b, p) < 0 || cross(b, c, p) < 0 || cross(c, a, p) < 0,
      );
    });
    const i = Math.max(0, ear);
    triangles.push([rest[(i + rest.length - 1) % rest.length], rest[i], rest[(i + 1) % rest.length]]);
    rest.splice(i, 1);
  }
  triangles.push([rest[0], rest[1], rest[2]]);
  return triangles;
}

/** The outer edge of a set of points, for the outline of a tilted lid. */
export function outline(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (line: Point[]) => {
    const edge: Point[] = [];
    for (const c of line) {
      while (edge.length > 1) {
        const [a, b] = edge.slice(-2);
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break;
        edge.pop();
      }
      edge.push(c);
    }
    edge.pop();
    return edge;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

export class Pen {
  private program: Program;
  private buffer: WebGLBuffer;
  private vao: WebGLVertexArrayObject;
  private triangles: number[] = [];
  private view = { width: 1, height: 1 };
  /** Line weight for the size the jar is drawn at. */
  private weight = 1;
  private redraw = 0;

  constructor(private gl: GL) {
    this.program = createProgram(gl, INK.vertex, INK.fragment);
    this.buffer = gl.createBuffer()!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const place = this.program.attribute('aPoint');
    const color = this.program.attribute('aColor');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(color);
    gl.vertexAttribPointer(color, 4, gl.FLOAT, false, 24, 8);
    gl.bindVertexArray(null);
  }

  /** `redraw` picks one of a few versions of every line, as if the picture were drawn again. */
  begin(width: number, height: number, weight: number, redraw: number) {
    this.view = { width, height };
    this.weight = weight;
    this.redraw = redraw * 0.37;
  }

  private corner([x, y]: Point, [r, g, b, a]: Ink) {
    this.triangles.push(x, y, r * a, g * a, b * a, a);
  }

  /** A line that swells, thins and wanders a little. */
  stroke(points: Point[], { width, ink, seed, stray = 1, step = 4 }: StrokeOptions) {
    const line: Point[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const pieces = step > 0 ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)) : 1;
      for (let k = 0; k < pieces; k++) {
        line.push([a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces]);
      }
    }
    line.push(points[points.length - 1]);
    const last = line.length - 1;
    const taper = Math.min(5, last / 2);
    let before: [Point, Point] | null = null;
    for (let i = 0; i <= last; i++) {
      const [x, y] = line[i];
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(last, i + 1)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / length;
      const ny = (b[0] - a[0]) / length;
      const press = 0.35 + (0.65 * Math.min(i, last - i, taper)) / taper;
      const half = (width / 2) * this.weight * press * (1 + 0.32 * noise(i * 0.14, seed + 3 + this.redraw));
      const off = stray * this.weight * noise(i * 0.085, seed + this.redraw);
      const edge: [Point, Point] = [
        [x + nx * (off + half), y + ny * (off + half)],
        [x + nx * (off - half), y + ny * (off - half)],
      ];
      if (before) {
        for (const p of [before[0], before[1], edge[0], before[1], edge[1], edge[0]]) this.corner(p, ink);
      }
      before = edge;
    }
  }

  /** Flat color inside any shape. Slower than `fill`, so meant for things drawn once. */
  fillShape(points: Point[], ink: Ink) {
    for (const triangle of triangulate(points)) triangle.forEach((point) => this.corner(point, ink));
  }

  /** Flat color inside a line. The shape must be visible as a whole from its middle. */
  fill(points: Point[], ink: Ink) {
    const middle: Point = [0, 0];
    for (const [x, y] of points) {
      middle[0] += x / points.length;
      middle[1] += y / points.length;
    }
    points.forEach((point, i) => {
      this.corner(middle, ink);
      this.corner(point, ink);
      this.corner(points[(i + 1) % points.length], ink);
    });
  }

  /** Puts everything drawn since the last flush on the canvas, over what is already there. */
  flush() {
    if (this.triangles.length === 0) return;
    const { gl } = this;
    gl.disable(gl.DEPTH_TEST);
    this.program.use();
    this.program.set('uView', this.view.width, this.view.height);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.triangles), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, this.triangles.length / 6);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    this.triangles = [];
  }
}
