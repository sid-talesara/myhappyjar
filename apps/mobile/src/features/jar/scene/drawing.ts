/** What the pen draws: glass, twine, lid and shadow. One unit is the radius of the glass; the jar stands on y = 0. */
import { noise, outline, soften, type Ink, type Pen, type Point } from './ink';
import { axisAngle, lerp, multiply, rotate, type Quat, type Vec3 } from './math';
import type { Pose } from './ritual';

/** From the table to the top of the closed lid. */
export const JAR_HEIGHT = 2.94;
const LID_Y = 2.56;
export const TAG = { width: 0.54, height: 0.6 };

const QUARTER = Math.PI / 2;
const NIGHT_INK: Ink = [0.96, 0.91, 0.82, 1];
const INK: Ink = [0.17, 0.137, 0.1, 1];

/** The left side of the glass, from the neck to the table. */
const SIDE: [radius: number, y: number][] = [
  [0.7, 2.62], [0.7, 2.5], [0.76, 2.44], [0.88, 2.4], [0.955, 2.33], [0.99, 2.2], [1, 2],
  [1, 1.6], [1, 1.2], [1, 0.8], [1, 0.4], [0.995, 0.16],
]; // prettier-ignore

/** A keepsake ready for the pen, laid out in a square from 0 to 1 with its ring at the top. */
export interface Charm {
  colors: { area: Point[]; ink: Ink }[];
  lines: Point[][];
}

export interface Drawing {
  pen: Pen;
  /** Where a place in the scene falls on screen, in points. */
  project: (x: number, y: number, z: number) => Point;
  /** From daylight, drawn in ink, to lamplight, drawn in chalk. */
  dusk: number;
  spin: number;
  /** Toward the viewer. */
  facing: Vec3;
}

const blend = (day: Ink, night: Ink, dusk: number) =>
  day.map((value, i) => lerp(value, night[i], dusk)) as unknown as Ink;
const faint = ([r, g, b]: Ink, alpha: number): Ink => [r, g, b, alpha];

function ring({ project }: Drawing, radius: number, y: number, from: number, to: number, pieces: number): Point[] {
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = lerp(from, to, i / pieces);
    return project(radius * Math.sin(angle), y, radius * Math.cos(angle));
  });
}

const glassEdge = (drawing: Drawing): Point[] =>
  soften([
    ...SIDE.map(([radius, y]) => drawing.project(-radius, y, 0)),
    ...ring(drawing, 0.97, 0.02, -QUARTER + 0.12, QUARTER - 0.12, 14),
    ...[...SIDE].reverse().map(([radius, y]) => drawing.project(radius, y, 0)),
  ]);

function twine(drawing: Drawing, near: boolean) {
  const from = near ? -QUARTER : QUARTER;
  for (let i = 0; i < 3; i++) {
    const ink: Ink = near ? (i === 1 ? [0.8, 0.62, 0.42, 1] : [0.66, 0.47, 0.3, 1]) : [0.55, 0.4, 0.26, 0.7];
    const line = ring(drawing, 0.715, 2.45 + i * 0.045, from, from + Math.PI, 16);
    drawing.pen.stroke(line, { width: 3.2, ink, seed: i * 3 + (near ? 1 : 21), stray: 0.8 });
  }
}

/** Everything behind the notes. `reach` is how far the shadow runs to the right. `grounded` is 0 for a jar in the air. */
export function drawBehind(drawing: Drawing, reach: number, grounded = 1) {
  const { pen, project, dusk } = drawing;
  const ink = blend(INK, NIGHT_INK, dusk);

  const shadow: Point[] = [];
  const strokes = 34;
  for (let i = 0; i < strokes; i++) {
    const x = lerp(-1.05, reach, i / (strokes - 1));
    const depth = Math.sqrt(Math.max(0, 1 - ((x - 0.3) / 1.45) ** 2)) * 0.62;
    const ends = [project(x + 0.16, 0, 0.1 - depth * 0.5), project(x - 0.16, 0, 0.22 + depth)];
    shadow.push(...(i % 2 ? ends : ends.reverse()));
  }
  if (grounded > 0) {
    const shade = blend([0.45, 0.36, 0.27, 0.3 * grounded], [0, 0, 0, 0.5 * grounded], dusk);
    pen.stroke(shadow, { width: 2.6, ink: shade, seed: 5, step: 0 });
  }

  pen.fill(glassEdge(drawing), blend([1, 1, 1, 0.42], [0.95, 0.88, 0.74, 0.09], dusk));
  pen.stroke(ring(drawing, 0.94, 0.1, QUARTER, 3 * QUARTER, 24), { width: 1.1, ink: faint(ink, 0.35), seed: 8 });
  pen.stroke(ring(drawing, 0.69, 2.7, QUARTER, 3 * QUARTER, 20), { width: 1.3, ink: faint(ink, 0.7), seed: 9 });
  twine(drawing, false);
  pen.flush();
}

/** The near side of the glass, over the notes. `gleam` moves the light along the wall, from -1 to 1. */
export function drawFront(drawing: Drawing, gleam: number) {
  const { pen, project, dusk } = drawing;
  const ink = blend(INK, NIGHT_INK, dusk);
  pen.stroke(glassEdge(drawing), { width: 2.5, ink, seed: 2, stray: 1.1 });
  pen.stroke(ring(drawing, 0.69, 2.7, -QUARTER, QUARTER, 20), { width: 1.7, ink, seed: 12 });

  // A few white strokes make it glass.
  const light = (alpha: number) => blend([1, 1, 1, alpha], [1, 0.95, 0.85, alpha * 0.75], dusk);
  const wall = (angle: number, top: number, bottom: number): Point[] => {
    const at = angle + gleam * 0.22;
    return [top, (top + bottom) / 2, bottom].map((y) => project(0.97 * Math.sin(at), y, 0.97 * Math.cos(at)));
  };
  pen.stroke(wall(-1.02, 2.05, 0.95), { width: 5.5, ink: light(0.92), seed: 21 });
  pen.stroke(wall(-1.02, 0.78, 0.6), { width: 5, ink: light(0.92), seed: 22 });
  pen.stroke(wall(-0.8, 1.98, 1.5), { width: 2.6, ink: light(0.85), seed: 23 });
  pen.stroke(ring(drawing, 0.86, 2.37, -1.15 + gleam * 0.2, -0.45 + gleam * 0.2, 8), {
    width: 3,
    ink: light(0.9),
    seed: 24,
  });

  // And a little pencil gives it a shaded side.
  for (let i = 0; i < 9; i++) {
    const y = 0.35 + i * 0.105;
    const inner = 1.02 + 0.05 * noise(i * 0.7, 3);
    const line = [
      project(Math.sin(1.42), y + 0.1, Math.cos(1.42)),
      project(Math.sin(inner), y - 0.03, Math.cos(inner)),
    ];
    pen.stroke(line, { width: 1.1, ink: faint(ink, 0.42), seed: 30 + i, stray: 0.6 });
  }
  twine(drawing, true);
  pen.flush();
}

/** The height of the string that keepsakes hang from, and how long they are. */
const CHARM_TOP = 2.47;
const CHARM_SIZE = 0.43;

/** Where a keepsake hangs, turned with the jar: the top of its string, and the way it lies on the shoulder. */
function hanging({ spin }: Drawing, angle: number, swing: number) {
  const turned = angle + spin;
  const [out, across]: [Vec3, Vec3] = [
    [Math.sin(turned), 0, Math.cos(turned)],
    [Math.cos(turned), 0, -Math.sin(turned)],
  ];
  const at = (x: number, y: number): Vec3 => {
    // The point swings about the top of the string.
    const sx = x * Math.cos(swing) - y * Math.sin(swing);
    const sy = x * Math.sin(swing) + y * Math.cos(swing);
    const reach = 0.74 + sy * 0.42;
    return [out[0] * reach + across[0] * sx, CHARM_TOP - sy * 0.94, out[2] * reach + across[2] * sx];
  };
  return { at, front: out[2] };
}

/** Where the middle of a keepsake falls on screen, or null while it is behind the jar. */
export function charmPlace(drawing: Drawing, angle: number): Point | null {
  const { at, front } = hanging(drawing, angle, 0);
  return front > 0.1 ? drawing.project(...at(0, CHARM_SIZE * 0.6)) : null;
}

/** One keepsake, tied to the string by a short thread. */
export function drawCharm(drawing: Drawing, charm: Charm, angle: number, swing: number, near: boolean) {
  const { pen, project } = drawing;
  const { at, front } = hanging(drawing, angle, swing);
  if (front >= 0 !== near) return;
  const top = at(0, 0);
  const ring = at(0, 0.16 * CHARM_SIZE);
  pen.stroke([project(...top), project(...ring)], { width: 2, ink: [0.6, 0.43, 0.27, 1], seed: 71, stray: 0.4 });
  colorIn(drawing, charm, ([x, y]) => project(...at((x - 0.5) * CHARM_SIZE, (y + 0.1) * CHARM_SIZE)));
}

/** The wax seal of a finished year, pressed onto the front of the closed lid. */
export function drawSeal(drawing: Drawing, seal: Charm) {
  const { project, spin } = drawing;
  if (Math.cos(spin) < 0.1) return;
  const size = 0.5;
  colorIn(drawing, seal, ([x, y]) => {
    const angle = spin + ((x - 0.5) * size) / 0.79;
    return project(0.79 * Math.sin(angle), LID_Y + 0.17 - (y - 0.5) * size, 0.79 * Math.cos(angle));
  });
}

function colorIn({ pen, dusk }: Drawing, charm: Charm, place: (point: Point) => Point) {
  for (const { area, ink } of charm.colors) {
    const [r, g, b] = ink;
    pen.fill(area.map(place), [r * (1 - dusk * 0.06), g * (1 - dusk * 0.1), b * (1 - dusk * 0.16), 1]);
  }
  charm.lines.forEach((line, i) => {
    pen.stroke(line.map(place), { width: i === 0 ? 1.9 : 1.4, ink: INK, seed: 72 + i, stray: 0.3, step: 3 });
  });
  pen.flush();
}

/** The lid is a short cylinder, so its outline is the edge around its two rims. */
export function drawLid(drawing: Drawing, lid: Pose) {
  const { pen, project, dusk, facing } = drawing;
  const turn: Quat = multiply(lid.turn, axisAngle([0, 1, 0], drawing.spin));
  const at = (radius: number, y: number, angle: number): Point => {
    const [x, rise, z] = rotate(turn, [radius * Math.sin(angle), y - 0.18, radius * Math.cos(angle)]);
    return project(x + lid.position[0], rise + 0.18 + LID_Y + lid.position[1], z + lid.position[2]);
  };
  const rim = (radius: number, y: number) =>
    Array.from({ length: 41 }, (_, i) => at(radius, y, (i / 40) * Math.PI * 2));
  const toward = (direction: Vec3) => {
    const [x, y, z] = rotate(turn, direction);
    return { x, near: x * facing[0] + y * facing[1] + z * facing[2] };
  };

  const edge = outline([...rim(0.78, 0), ...rim(0.76, 0.38)]);
  pen.fill(edge, blend([0.91, 0.72, 0.4, 1], [0.86, 0.66, 0.36, 1], dusk));
  const top = rim(0.755, 0.38);
  const topShows = toward([0, 1, 0]).near > 0;
  if (topShows) pen.fill(top, blend([0.96, 0.82, 0.54, 1], [0.93, 0.76, 0.47, 1], dusk));

  // Grooves around the rim turn with the jar.
  const grooves = 46;
  for (let i = 0; i < grooves; i++) {
    const angle = (i / grooves) * Math.PI * 2;
    const { x, near } = toward([Math.sin(angle), 0, Math.cos(angle)]);
    if (near < 0.12) continue;
    const shaded = x > 0.35;
    pen.stroke([at(0.775, 0.31, angle), at(0.775, 0.09, angle)], {
      width: shaded ? 1.7 : 1,
      ink: [0.45, 0.29, 0.12, shaded ? 0.85 : 0.5],
      seed: 40 + i,
      stray: 0.5,
      step: 8,
    });
  }
  pen.stroke([...edge, edge[0], edge[1]], { width: 2.4, ink: blend(INK, NIGHT_INK, dusk), seed: 51 });
  if (topShows) {
    pen.stroke([...top, top[1]], { width: 1.6, ink: blend(INK, NIGHT_INK, dusk * 0.35), seed: 52 });
    const shine = Array.from({ length: 6 }, (_, i) => at(0.56, 0.38, -2.4 + i * 0.22));
    pen.stroke(shine, { width: 3, ink: [1, 0.97, 0.88, 0.95], seed: 53 });
  }
  pen.flush();
}

/** Small drawn sparks that drift up out of the jar when a note lands. */
export function drawSparks({ pen, project }: Drawing, age: number, unit: number) {
  for (let i = 0; i < 11; i++) {
    const own = Math.min(1, age * (0.8 + ((i * 37) % 10) / 20));
    const reach = 0.25 + ((i * 53) % 10) / 16;
    const [x, y] = project(Math.cos(i * 2.4) * reach, 2.6 + own * (0.5 + ((i * 29) % 10) / 9), 0);
    const size = unit * (0.05 + ((i * 17) % 5) * 0.008) * Math.sin(Math.PI * Math.min(1, own * 1.1));
    if (size < 0.5) continue;
    const ink: Ink = [1, 0.8, 0.42, 1 - own * own];
    pen.stroke(
      [
        [x - size, y],
        [x + size, y],
      ],
      { width: 1.9, ink, seed: 60 + i, stray: 0.2 },
    );
    pen.stroke(
      [
        [x, y - size],
        [x, y + size],
      ],
      { width: 1.9, ink, seed: 80 + i, stray: 0.2 },
    );
  }
  pen.flush();
}

/** Short strokes flying outward as a folded note springs open. */
export function drawBurst({ pen, project }: Drawing, at: Vec3, age: number) {
  const [x, y] = project(...at);
  const [edge] = project(at[0] + 0.25, at[1], at[2]);
  const reach = edge - x;
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.3;
    const from = reach * (1.05 + age * 0.55);
    const to = from + reach * 0.34 * Math.sin(age * Math.PI);
    const line: Point[] = [
      [x + Math.cos(angle) * from, y + Math.sin(angle) * from],
      [x + Math.cos(angle) * to, y + Math.sin(angle) * to],
    ];
    pen.stroke(line, { width: 2.6, ink: [1, 0.84, 0.5, 1 - age * age], seed: i + 5, stray: 0.3 });
  }
  pen.flush();
}
