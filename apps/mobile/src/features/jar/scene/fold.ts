/**
 * How the page folds: in half, then into thirds, giving a small six-layer packet.
 *
 * Paper does not hinge like a door. It rolls over in a loose curve and only becomes a
 * crease when it is pressed flat, so every fold starts with a wide radius that tightens
 * as it closes. The same maths runs in the shader for the live page (FOLD_GLSL) and here
 * to build the packet that rests in the jar, so the two match exactly.
 */
import { clamp01, easeInOut, lerp } from './math';

export const SHEET = { width: 1.02, height: 0.54 };

const LOOSE_RADIUS = 0.12;
/** Each fold wraps around the layers already there, so its final radius is a little larger. */
const FOLDS = [
  { radius: 0.006, crease: 0 },
  { radius: 0.017, crease: -SHEET.width / 6 },
  { radius: 0.029, crease: SHEET.width / 6 },
] as const;
const PACKET_THICKNESS = 2 * FOLDS[2].radius;

/** Progress of the three folds, each from 0 (open) to 1 (pressed flat). */
export type FoldProgress = [number, number, number];

export function foldRadius(index: 0 | 1 | 2, progress: number): number {
  return lerp(LOOSE_RADIUS, FOLDS[index].radius, easeInOut(clamp01((progress - 0.35) / 0.65)));
}

/** Rolls the part of the sheet beyond a crease up and over by `angle`. */
function bend(s: number, z: number, crease: number, direction: 1 | -1, radius: number, angle: number) {
  const beyond = direction * (s - crease) + (radius * angle) / 2;
  if (beyond <= 0 || angle <= 0) return { s, z };
  const turn = Math.min(beyond / radius, angle);
  const rest = beyond - radius * turn;
  const along = (radius - z) * Math.sin(turn) + rest * Math.cos(turn) - (radius * angle) / 2;
  return {
    s: crease + direction * along,
    z: radius - (radius - z) * Math.cos(turn) + rest * Math.sin(turn),
  };
}

export function foldPoint(x: number, y: number, progress: FoldProgress): [number, number, number] {
  const half = bend(y, 0, FOLDS[0].crease, -1, foldRadius(0, progress[0]), progress[0] * Math.PI);
  const left = bend(x, half.z, FOLDS[1].crease, -1, foldRadius(1, progress[1]), progress[1] * Math.PI);
  const right = bend(left.s, left.z, FOLDS[2].crease, 1, foldRadius(2, progress[2]), progress[2] * Math.PI);
  // Keep the paper centred on its own origin as it gets smaller.
  return [
    right.s,
    half.s - (SHEET.height / 4) * easeInOut(progress[0]),
    right.z - (PACKET_THICKNESS / 2) * progress[2],
  ];
}

export const FOLD_GLSL = `
uniform vec3 uFold;
uniform vec3 uFoldRadius;
vec2 bend(float s, float z, float crease, float dir, float r, float angle) {
  float beyond = dir * (s - crease) + r * angle * 0.5;
  if (beyond <= 0.0 || angle <= 0.0) return vec2(s, z);
  float turn = min(beyond / r, angle);
  float rest = beyond - r * turn;
  float along = (r - z) * sin(turn) + rest * cos(turn) - r * angle * 0.5;
  return vec2(crease + dir * along, r - (r - z) * cos(turn) + rest * sin(turn));
}
vec3 foldPoint(vec2 p) {
  const float PI = 3.14159265;
  vec2 halved = bend(p.y, 0.0, ${FOLDS[0].crease.toFixed(5)}, -1.0, uFoldRadius.x, uFold.x * PI);
  vec2 left = bend(p.x, halved.y, ${FOLDS[1].crease.toFixed(5)}, -1.0, uFoldRadius.y, uFold.y * PI);
  vec2 right = bend(left.x, left.y, ${FOLDS[2].crease.toFixed(5)}, 1.0, uFoldRadius.z, uFold.z * PI);
  return vec3(
    right.x,
    halved.x - ${(SHEET.height / 4).toFixed(5)} * ramp(0.0, 1.0, uFold.x),
    right.y - ${(PACKET_THICKNESS / 2).toFixed(5)} * uFold.z
  );
}
`;

/** Grid lines bunched around the creases, where the paper actually bends. */
function gridLines(length: number, creases: readonly number[], tight: readonly number[]): number[] {
  const lines = new Set<number>([-length / 2, length / 2]);
  creases.forEach((crease, i) => {
    const reach = tight[i] * Math.PI * 0.5;
    for (let k = -3; k <= 3; k++) lines.add(crease + (reach * k) / 3);
  });
  return [...lines].sort((a, b) => a - b);
}

export interface Mesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint16Array;
}

function gridIndices(columns: number, rows: number): Uint16Array {
  const indices: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const a = j * columns + i;
      indices.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns);
    }
  }
  return new Uint16Array(indices);
}

/** A flat, evenly divided sheet for the live page. The shader folds it. */
export function buildSheet(columns = 73, rows = 41): { points: Float32Array; indices: Uint16Array } {
  const points = new Float32Array(columns * rows * 2);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      points[(j * columns + i) * 2] = (i / (columns - 1) - 0.5) * SHEET.width;
      points[(j * columns + i) * 2 + 1] = (j / (rows - 1) - 0.5) * SHEET.height;
    }
  }
  return { points, indices: gridIndices(columns, rows) };
}

/** The finished packet, light enough to draw once for every day of the year. */
export function buildPacket(): Mesh {
  const xs = gridLines(SHEET.width, [FOLDS[1].crease, FOLDS[2].crease], [FOLDS[1].radius, FOLDS[2].radius]);
  const ys = gridLines(SHEET.height, [FOLDS[0].crease], [FOLDS[0].radius]);
  const done: FoldProgress = [1, 1, 1];
  const positions: number[] = [];
  const normals: number[] = [];
  const e = 0.0008;
  for (const y of ys) {
    for (const x of xs) {
      const p = foldPoint(x, y, done);
      const [ax, ay, az] = foldPoint(x + e, y, done);
      const [bx, by, bz] = foldPoint(x - e, y, done);
      const [cx, cy, cz] = foldPoint(x, y + e, done);
      const [dx, dy, dz] = foldPoint(x, y - e, done);
      const u = [ax - bx, ay - by, az - bz];
      const v = [cx - dx, cy - dy, cz - dz];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const length = Math.hypot(n[0], n[1], n[2]) || 1;
      positions.push(...p);
      normals.push(n[0] / length, n[1] / length, n[2] / length);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: gridIndices(xs.length, ys.length),
  };
}
