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

/** Bytes to a corner: its place as two floats, and its color as four bytes. */
const CORNER = 12;
/** As many as 16-bit indices can tell apart. */
const MOST_CORNERS = 65535;

/**
 * Lines are worked out anew for every frame, which phones have little time for. So corners are written
 * straight into memory that is used again, rather than collected in lists.
 */
export class Pen {
  private program: Program;
  private corners: WebGLBuffer;
  private order: WebGLBuffer;
  private vao: WebGLVertexArrayObject;
  private places = new Float32Array((4096 * CORNER) / 4);
  private colors = new Uint32Array(this.places.buffer);
  private indices = new Uint16Array(4096 * 6);
  private count = 0;
  private used = 0;
  private view = { width: 1, height: 1 };
  /** Line weight for the size the jar is drawn at. */
  private weight = 1;
  private redraw = 0;
  /** Points in half a pixel. */
  private soft = 0.25;

  constructor(private gl: GL) {
    this.program = createProgram(gl, INK.vertex, INK.fragment);
    this.corners = gl.createBuffer()!;
    this.order = gl.createBuffer()!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.order);
    const place = this.program.attribute('aPoint');
    const color = this.program.attribute('aColor');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, CORNER, 0);
    gl.enableVertexAttribArray(color);
    gl.vertexAttribPointer(color, 4, gl.UNSIGNED_BYTE, true, CORNER, 8);
    gl.bindVertexArray(null);
  }

  /**
   * `redraw` picks one of a few versions of every line, as if the picture were drawn again. `pixelWidth`
   * is the width of the view in pixels.
   */
  begin(width: number, height: number, weight: number, redraw: number, pixelWidth: number) {
    this.view = { width, height };
    this.weight = weight;
    this.redraw = redraw * 0.37;
    this.soft = width / pixelWidth / 2;
  }

  /** Makes sure there is room for this many more corners and indices. */
  private room(corners: number, indices: number) {
    if (this.count + corners > MOST_CORNERS) this.flush();
    if ((this.count + corners) * 3 > this.places.length) {
      const larger = new Float32Array(Math.max(this.places.length * 2, (this.count + corners) * 3));
      larger.set(this.places);
      this.places = larger;
      this.colors = new Uint32Array(larger.buffer);
    }
    if (this.used + indices > this.indices.length) {
      const larger = new Uint16Array(Math.max(this.indices.length * 2, this.used + indices));
      larger.set(this.indices);
      this.indices = larger;
    }
  }

  private corner(x: number, y: number, color: number) {
    const at = this.count++ * 3;
    this.places[at] = x;
    this.places[at + 1] = y;
    this.colors[at + 2] = color;
  }

  private triangle(a: number, b: number, c: number) {
    this.indices[this.used++] = a;
    this.indices[this.used++] = b;
    this.indices[this.used++] = c;
  }

  /** A line that swells, thins and wanders a little. */
  stroke(points: Point[], { width, ink, seed, stray = 1, step = 4 }: StrokeOptions) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      const pieces = step > 0 ? Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step)) : 1;
      for (let k = 0; k < pieces; k++) {
        xs.push(ax + ((bx - ax) * k) / pieces);
        ys.push(ay + ((by - ay) * k) / pieces);
      }
    }
    const last = xs.length;
    xs.push(points[last === 0 ? 0 : points.length - 1][0]);
    ys.push(points[last === 0 ? 0 : points.length - 1][1]);
    const taper = Math.min(5, last / 2);
    const { weight, redraw, soft } = this;
    this.room((last + 1) * 4, last * 18);
    // Each edge fades out over a pixel, because Android draws every pixel either full or empty.
    const color = packed(ink, 1);
    for (let i = 0; i <= last; i++) {
      const x = xs[i];
      const y = ys[i];
      const before = i > 0 ? i - 1 : 0;
      const after = i < last ? i + 1 : last;
      const dx = xs[after] - xs[before];
      const dy = ys[after] - ys[before];
      const length = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = -dy / length;
      const ny = dx / length;
      const press = 0.35 + (0.65 * Math.min(i, last - i, taper)) / taper;
      const half = (width / 2) * weight * press * (1 + 0.32 * noise(i * 0.14, seed + 3 + redraw));
      const off = stray * weight * noise(i * 0.085, seed + redraw);
      // A line thinner than a pixel is drawn paler instead.
      const inner = half > soft ? half - soft : 0;
      const outer = half + soft;
      const middle = half > soft ? color : packed(ink, half / soft);
      const first = this.count;
      this.corner(x + nx * (off + outer), y + ny * (off + outer), 0);
      this.corner(x + nx * (off + inner), y + ny * (off + inner), middle);
      this.corner(x + nx * (off - inner), y + ny * (off - inner), middle);
      this.corner(x + nx * (off - outer), y + ny * (off - outer), 0);
      if (i === 0) continue;
      for (let side = first; side < first + 3; side++) {
        this.triangle(side - 4, side - 3, side);
        this.triangle(side - 3, side + 1, side);
      }
    }
  }

  /** Flat color inside any shape. Slower than `fill`, so meant for things drawn once. */
  fillShape(points: Point[], ink: Ink) {
    const color = packed(ink, 1);
    for (const triangle of triangulate(points)) {
      this.room(3, 3);
      const first = this.count;
      triangle.forEach(([x, y]) => this.corner(x, y, color));
      this.triangle(first, first + 1, first + 2);
    }
  }

  /** Flat color inside a line. The shape must be visible as a whole from its middle. */
  fill(points: Point[], ink: Ink) {
    const color = packed(ink, 1);
    let [x, y] = [0, 0];
    for (const point of points) {
      x += point[0] / points.length;
      y += point[1] / points.length;
    }
    this.room(points.length + 1, points.length * 3);
    const middle = this.count;
    this.corner(x, y, color);
    for (const point of points) this.corner(point[0], point[1], color);
    for (let i = 0; i < points.length; i++) {
      this.triangle(middle, middle + 1 + i, middle + 1 + ((i + 1) % points.length));
    }
  }

  /** Puts everything drawn since the last flush on the canvas, over what is already there. */
  flush() {
    if (this.used === 0) return;
    const { gl } = this;
    gl.disable(gl.DEPTH_TEST);
    this.program.use();
    this.program.set('uView', this.view.width, this.view.height);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(gl.ARRAY_BUFFER, this.places.subarray(0, this.count * 3), gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices.subarray(0, this.used), gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, this.used, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    this.count = 0;
    this.used = 0;
  }
}

/** A color as four bytes, already multiplied by how solid it is. */
function packed([r, g, b, a]: Ink, strength: number): number {
  const alpha = Math.max(0, Math.min(1, a * strength)) * 255;
  return ((alpha << 24) | ((b * alpha) << 16) | ((g * alpha) << 8) | (r * alpha)) >>> 0;
}
