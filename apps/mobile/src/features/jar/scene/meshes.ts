/** The jar's solid shapes. One unit is the radius of the glass; the jar stands on y = 0. */
import type { Mesh } from './fold';

/** From the table to the top of the closed lid. */
export const JAR_HEIGHT = 2.94;
export const LID_Y = 2.56;

type Point = [radius: number, y: number];

/** Rounds the corners of a profile so the lathe catches light in curves, not facets. */
function smooth(points: Point[], passes: number): Point[] {
  let line = points;
  for (let pass = 0; pass < passes; pass++) {
    const next: Point[] = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const [ar, ay] = line[i];
      const [br, by] = line[i + 1];
      next.push([ar * 0.75 + br * 0.25, ay * 0.75 + by * 0.25], [ar * 0.25 + br * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/** Spins a profile around the y axis. */
function lathe(profile: Point[], segments: number): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rows = profile.length;
  for (let s = 0; s <= segments; s++) {
    const angle = (s / segments) * Math.PI * 2;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    profile.forEach(([radius, y], i) => {
      const [r0, y0] = profile[Math.max(0, i - 1)];
      const [r1, y1] = profile[Math.min(rows - 1, i + 1)];
      const length = Math.hypot(r1 - r0, y1 - y0) || 1;
      const nr = (y1 - y0) / length;
      positions.push(radius * sin, y, radius * cos);
      normals.push(nr * sin, (r0 - r1) / length, nr * cos);
    });
  }
  for (let s = 0; s < segments; s++) {
    for (let i = 0; i < rows - 1; i++) {
      const a = s * rows + i;
      const b = a + rows;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

export const buildGlass = () =>
  lathe(
    smooth(
      [[0, 0.03], [0.7, 0.03], [0.8, 0], [0.99, 0], [1, 0.2], [1, 1.2], [1, 2.1], [0.98, 2.34], [0.7, 2.42], [0.685, 2.52], [0.685, 2.62], [0.73, 2.64], [0.73, 2.68], [0.685, 2.7], [0.685, 2.8]],
      3,
    ),
    96,
  );

/** The inner wall, which gives the glass its visible thickness, most of all at the base. */
export const buildInnerGlass = () =>
  lathe(
    smooth(
      [[0, 0.075], [0.84, 0.075], [0.945, 0.12], [0.95, 0.3], [0.95, 1.2], [0.95, 2.08], [0.92, 2.29], [0.64, 2.38], [0.635, 2.5], [0.635, 2.8]],
      3,
    ),
    96,
  );

/** Modelled with its lower edge at y = 0 so it can be moved on its own. */
export const buildLid = () =>
  lathe(
    smooth(
      [[0.7, 0.02], [0.7, 0], [0.775, 0], [0.785, 0.02], [0.785, 0.05], [0.76, 0.06], [0.76, 0.19], [0.76, 0.32], [0.755, 0.365], [0.72, 0.38], [0.66, 0.38], [0.645, 0.365], [0.5, 0.36], [0.2, 0.362], [0, 0.362]],
      2,
    ),
    96,
  );

/** Three turns of twine around the neck. */
export function buildTwine(): Mesh {
  const turns = 3;
  const along = 72 * turns;
  const around = 8;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    // Both ends sit behind the tag, as if that is where the knot is.
    const angle = 0.45 + t * turns * Math.PI * 2;
    const y = 2.455 + t * 0.1 + Math.sin(angle * 1.7) * 0.004;
    const radius = 0.715 + (1 - t) * 0.012;
    for (let j = 0; j <= around; j++) {
      const phi = (j / around) * Math.PI * 2;
      const nr = Math.cos(phi);
      positions.push((radius + nr * 0.02) * Math.sin(angle), y + Math.sin(phi) * 0.02, (radius + nr * 0.02) * Math.cos(angle));
      normals.push(nr * Math.sin(angle), Math.sin(phi), nr * Math.cos(angle));
    }
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j;
      indices.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

export const TAG = { width: 0.44, height: 0.5 };
